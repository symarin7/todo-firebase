import { initializeApp } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-app.js";
import {
  getDatabase,
  onValue,
  ref,
  push,
  set,
  update,
  remove,
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-database.js";

// Firebase 초기화
const firebaseConfig = {
  apiKey: "AIzaSyAlmPn_EWZo1tHMmgT9iMB32Cco3dhlSQs",
  authDomain: "uki-todo-backend.firebaseapp.com",
  projectId: "uki-todo-backend",
  storageBucket: "uki-todo-backend.firebasestorage.app",
  messagingSenderId: "849595780291",
  appId: "1:849595780291:web:e73b6b06759896f3de2676",
  databaseURL: "https://uki-todo-backend-default-rtdb.firebaseio.com/",
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

/** @type {{id: string, text: string, done: boolean, createdAt: number, updatedAt: number}[]} */
let todos = [];

const TODOS_PATH = "todos";
const todosRef = ref(db, TODOS_PATH);

const elInput = document.getElementById("todoInput");
const elAddBtn = document.getElementById("addBtn");
const elHint = document.getElementById("hint");
const elTodoList = document.getElementById("todoList");
const elEmptyState = document.getElementById("emptyState");
const elClearAllBtn = document.getElementById("clearAllBtn");

function now() {
  return Date.now();
}

function setHint(message) {
  elHint.textContent = message;
}

function formatDate(ts) {
  const d = new Date(ts);
  // Keep it short for UI.
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function toggleEmptyState() {
  const isEmpty = todos.length === 0;
  elEmptyState.hidden = !isEmpty;
  elTodoList.style.display = isEmpty ? "none" : "grid";
}

function createTodoItem(todo) {
  const li = document.createElement("li");
  li.className = "todoItem";
  li.dataset.id = todo.id;

  const left = document.createElement("div");
  left.className = "todoText";

  const main = document.createElement("div");
  main.className = "todoText__main";
  main.textContent = todo.text;
  if (todo.done) main.classList.add("is-done");

  const meta = document.createElement("div");
  meta.className = "todoText__meta";
  meta.textContent = `추가: ${formatDate(todo.createdAt)} · 수정: ${formatDate(todo.updatedAt)}`;

  left.appendChild(main);
  left.appendChild(meta);

  const actions = document.createElement("div");
  actions.className = "todoActions";

  const doneBtn = document.createElement("button");
  doneBtn.type = "button";
  doneBtn.className = "todoBtn primary";
  doneBtn.textContent = todo.done ? "되돌리기" : "완료";
  doneBtn.addEventListener("click", async () => {
    try {
      await update(ref(db, `${TODOS_PATH}/${todo.id}`), {
        done: !todo.done,
        updatedAt: now(),
      });
      setHint(todo.done ? "되돌렸어요." : "완료했어요.");
      setTimeout(() => setHint(""), 1200);
    } catch (e) {
      setHint("업데이트에 실패했어요.");
      setTimeout(() => setHint(""), 1500);
      console.error(e);
    }
  });

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "todoBtn";
  editBtn.textContent = "수정";

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "todoBtn danger";
  deleteBtn.textContent = "삭제";

  deleteBtn.addEventListener("click", async () => {
    try {
      const ok = window.confirm("정말 삭제할까요?");
      if (!ok) return;
      await remove(ref(db, `${TODOS_PATH}/${todo.id}`));
      setHint("삭제했어요.");
      setTimeout(() => setHint(""), 1400);
    } catch (e) {
      setHint("삭제에 실패했어요.");
      setTimeout(() => setHint(""), 1500);
      console.error(e);
    }
  });

  editBtn.addEventListener("click", () => startEditing(li, todo.id));

  actions.appendChild(doneBtn);
  actions.appendChild(editBtn);
  actions.appendChild(deleteBtn);

  li.appendChild(left);
  li.appendChild(actions);

  return li;
}

function startEditing(li, id) {
  // Prevent re-entrance: if already editing, do nothing.
  if (li.dataset.editing === "1") return;
  li.dataset.editing = "1";

  const todo = todos.find((t) => t.id === id);
  if (!todo) return;

  const mainEl = li.querySelector(".todoText__main");
  const metaEl = li.querySelector(".todoText__meta");
  const actionsEl = li.querySelector(".todoActions");

  if (!mainEl || !metaEl || !actionsEl) return;

  const editRow = document.createElement("div");
  editRow.className = "editRow";

  const input = document.createElement("input");
  input.className = "editInput";
  input.type = "text";
  input.value = todo.text;
  input.maxLength = 120;

  const saveBtn = document.createElement("button");
  saveBtn.type = "button";
  saveBtn.className = "todoBtn primary";
  saveBtn.textContent = "저장";

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "todoBtn";
  cancelBtn.textContent = "취소";

  editRow.appendChild(input);
  editRow.appendChild(saveBtn);
  editRow.appendChild(cancelBtn);

  // Replace main text and meta with editing UI.
  const parentLeft = li.querySelector(".todoText");
  if (!parentLeft) return;
  parentLeft.innerHTML = "";
  parentLeft.appendChild(editRow);

  // Swap actions to keep UI clean.
  actionsEl.style.display = "none";

  input.focus();
  input.setSelectionRange(0, input.value.length);

  function finish() {
    li.dataset.editing = "0";
  }

  function cancel() {
    // Cancel without writing: redraw from current todos state.
    render();
    finish();
  }

  async function commit() {
    const nextText = input.value.trim();
    if (nextText.length === 0) {
      setHint("빈 값은 저장할 수 없어요.");
      setTimeout(() => setHint(""), 1500);
      input.focus();
      return;
    }

    try {
      await update(ref(db, `${TODOS_PATH}/${id}`), {
        text: nextText,
        updatedAt: now(),
      });
      finish();
      setHint("수정했어요.");
      setTimeout(() => setHint(""), 1200);
    } catch (e) {
      setHint("수정에 실패했어요.");
      setTimeout(() => setHint(""), 1500);
      console.error(e);
    }
  }

  saveBtn.addEventListener("click", commit);
  cancelBtn.addEventListener("click", cancel);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") commit();
    if (e.key === "Escape") cancel();
  });
}

function render() {
  toggleEmptyState();
  elTodoList.innerHTML = "";
  const sorted = [...todos].sort((a, b) => b.createdAt - a.createdAt);
  for (const t of sorted) {
    elTodoList.appendChild(createTodoItem(t));
  }
}

async function addTodoFromInput() {
  const text = elInput.value.trim();
  if (text.length === 0) {
    setHint("할일 내용을 입력하세요.");
    setTimeout(() => setHint(""), 1400);
    elInput.focus();
    return;
  }
  if (text.length > 120) {
    setHint("너무 길어요. 120자 이내로 입력하세요.");
    setTimeout(() => setHint(""), 1400);
    return;
  }

  try {
    await push(todosRef).then(async (newRef) => { /* then callback */
      await set(newRef, {
        text,
        done: false,
        createdAt: now(),
        updatedAt: now(),
      });
    });

    elInput.value = "";
    setHint("추가했어요.");
    setTimeout(() => setHint(""), 1000);
    elInput.focus();
  } catch (e) {
    setHint("추가에 실패했어요.");
    setTimeout(() => setHint(""), 1500);
    console.error(e);
  }
}

elAddBtn.addEventListener("click", addTodoFromInput);
elInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") addTodoFromInput();
});

elClearAllBtn.addEventListener("click", async () => {
  if (todos.length === 0) return;
  const ok = window.confirm("정말 전체를 삭제할까요?");
  if (!ok) return;
  try {
    await remove(todosRef);
    setHint("전체 삭제했어요.");
    setTimeout(() => setHint(""), 1200);
    elInput.focus();
  } catch (e) {
    setHint("전체 삭제에 실패했어요.");
    setTimeout(() => setHint(""), 1500);
    console.error(e);
  }
});

// Firebase에서 데이터 받아서 화면 렌더링
onValue(todosRef, (snapshot) => {
  const data = snapshot.val() ?? {};
  if (typeof data !== "object" || data === null) {
    todos = [];
  } else {
    todos = Object.entries(data)
      .map(([id, t]) => {
        const obj = t ?? {};
        return {
          id,
          text: String(obj.text ?? ""),
          done: Boolean(obj.done),
          createdAt: Number(obj.createdAt ?? now()),
          updatedAt: Number(obj.updatedAt ?? now()),
        };
      })
      .filter((t) => t.text.trim().length > 0);
  }
  render();
});

