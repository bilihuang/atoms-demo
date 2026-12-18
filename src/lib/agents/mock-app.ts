import { formatProjectFiles } from "./project-files";

/** Deterministic multi-file React project used by the mock provider. */
export const MOCK_PROJECT_FILES = {
  "src/types.ts": `export type Todo = {
  id: string;
  text: string;
  done: boolean;
};

export type TodoFilter = "all" | "active" | "done";
`,
  "src/components/TodoRow.tsx": `import type { Todo } from "../types";

export default function TodoRow({
  todo,
  onToggle,
  onDelete,
}: {
  todo: Todo;
  onToggle: (id: string, done: boolean) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <li className={todo.done ? "todo-row todo-row--done" : "todo-row"}>
      <label className="todo-check">
        <input
          type="checkbox"
          checked={todo.done}
          onChange={(event) => onToggle(todo.id, event.target.checked)}
          aria-label={todo.done ? "标记为未完成" : "标记为已完成"}
        />
        <span className="todo-dot" aria-hidden="true" />
      </label>
      <span className="todo-text">{todo.text}</span>
      <button
        type="button"
        className="todo-delete"
        onClick={() => onDelete(todo.id)}
        aria-label={"删除待办：" + todo.text}
      >
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
          <path
            d="M5 5l10 10M15 5L5 15"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </li>
  );
}
`,
  "src/App.tsx": `import { useEffect, useMemo, useState } from "react";
import TodoRow from "./components/TodoRow";
import type { Todo, TodoFilter } from "./types";

const STORAGE_KEY = "todos";

const SEED_TODOS: Todo[] = [
  { id: "seed-1", text: "给窗边的绿植浇水", done: false },
  { id: "seed-2", text: "整理今天的会议记录", done: true },
  { id: "seed-3", text: "留二十分钟散步", done: false },
];

const FILTERS: { id: TodoFilter; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "active", label: "进行中" },
  { id: "done", label: "已完成" },
];

function isTodo(value: unknown): value is Todo {
  if (typeof value !== "object" || value === null) return false;
  return (
    "id" in value &&
    typeof value.id === "string" &&
    "text" in value &&
    typeof value.text === "string" &&
    "done" in value &&
    typeof value.done === "boolean"
  );
}

function normalizeTodos(value: unknown): Todo[] | null {
  if (!Array.isArray(value) || !value.every(isTodo)) return null;
  return value.map((todo) => ({ id: todo.id, text: todo.text, done: todo.done }));
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

export default function App() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [filter, setFilter] = useState<TodoFilter>("all");
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const stored = await window.atoms.storage.get(STORAGE_KEY);
        if (cancelled) return;
        const valid = normalizeTodos(stored);
        if (valid === null) {
          setTodos(SEED_TODOS);
          if (stored === null) await window.atoms.storage.set(STORAGE_KEY, SEED_TODOS);
        } else {
          setTodos(valid);
        }
      } catch {
        if (!cancelled) {
          setTodos(SEED_TODOS);
          setError("读取待办失败，已载入示例内容。修改可能无法保存。");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function persist(next: Todo[]) {
    setTodos(next);
    try {
      await window.atoms.storage.set(STORAGE_KEY, next);
      setError(null);
    } catch {
      setError("保存失败，请稍后再试。");
    }
  }

  function addTodo() {
    const text = draft.trim();
    if (!text) return;
    void persist([...todos, { id: newId(), text, done: false }]);
    setDraft("");
  }

  function toggleTodo(id: string, done: boolean) {
    void persist(todos.map((todo) => (todo.id === id ? { ...todo, done } : todo)));
  }

  function deleteTodo(id: string) {
    void persist(todos.filter((todo) => todo.id !== id));
  }

  function clearDone() {
    void persist(todos.filter((todo) => !todo.done));
  }

  const visibleTodos = useMemo(() => {
    if (filter === "active") return todos.filter((todo) => !todo.done);
    if (filter === "done") return todos.filter((todo) => todo.done);
    return todos;
  }, [filter, todos]);

  const remaining = todos.filter((todo) => !todo.done).length;
  const doneCount = todos.length - remaining;

  return (
    <main className="app">
      <section className="sheet" aria-labelledby="daylist-title">
        <header className="top">
          <div>
            <p className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              Daily focus
            </p>
            <h1 id="daylist-title">Daylist</h1>
            <p className="subtitle">把今天要做的事写下来，一件一件勾掉。</p>
          </div>
          <span className="remaining" aria-live="polite">
            剩余 {remaining} 项
          </span>
        </header>

        <form
          className="add-form"
          onSubmit={(event) => {
            event.preventDefault();
            addTodo();
          }}
        >
          <label htmlFor="todo-input" className="sr-only">
            新增待办
          </label>
          <input
            id="todo-input"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="例如：整理本周会议纪要"
            maxLength={120}
            disabled={loading}
            autoComplete="off"
          />
          <button type="submit" className="add-button" disabled={loading || !draft.trim()}>
            添加
          </button>
        </form>

        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="filters" role="group" aria-label="筛选待办">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={filter === item.id ? "filter filter--active" : "filter"}
              onClick={() => setFilter(item.id)}
              aria-pressed={filter === item.id}
            >
              {item.label}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="state" role="status">
            正在打开今天的清单…
          </p>
        ) : visibleTodos.length === 0 ? (
          <p className="state">
            {filter === "done"
              ? "还没有已完成的事项。"
              : filter === "active"
                ? "没有进行中的事项，享受一下空白。"
                : "清单是空的，写下第一件想做的事吧。"}
          </p>
        ) : (
          <ul className="todo-list">
            {visibleTodos.map((todo) => (
              <TodoRow key={todo.id} todo={todo} onToggle={toggleTodo} onDelete={deleteTodo} />
            ))}
          </ul>
        )}

        <footer className="bottom">
          <span>
            已完成 {doneCount} / {todos.length} 项
          </span>
          <button
            type="button"
            className="clear-button"
            onClick={clearDone}
            disabled={doneCount === 0}
          >
            清除已完成
          </button>
        </footer>
      </section>
    </main>
  );
}
`,
  "src/styles.css": `:root {
  --paper: #f4eee4;
  --sheet: #fffdf8;
  --ink: #211d18;
  --muted: #756a5d;
  --line: #e4dacd;
  --accent: #c9563b;
  --accent-ink: #fff8f2;
  --shadow: 0 24px 70px rgba(67, 48, 28, 0.14);
}

* {
  box-sizing: border-box;
}

html,
body,
#root {
  min-height: 100%;
}

body {
  margin: 0;
  background:
    radial-gradient(120% 90% at 10% 0%, #fbf5e9 0%, transparent 55%),
    radial-gradient(80% 80% at 100% 100%, #ead9c5 0%, transparent 60%),
    var(--paper);
  color: var(--ink);
  font-family: "Inter", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
}

.app {
  min-height: 100vh;
  padding: clamp(16px, 4vw, 48px);
}

.sheet {
  width: min(100%, 760px);
  margin: 0 auto;
  background: var(--sheet);
  border: 1px solid rgba(228, 218, 205, 0.8);
  border-radius: 26px;
  box-shadow: var(--shadow);
  padding: clamp(20px, 4vw, 40px);
}

.top {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  align-items: flex-start;
}

.eyebrow {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  color: var(--muted);
  font-size: 11px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}

.eyebrow-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--accent);
}

h1 {
  margin: 10px 0 8px;
  font-family: "Iowan Old Style", "Baskerville", "Songti SC", serif;
  font-size: clamp(2.2rem, 6vw, 3.4rem);
  line-height: 1;
  letter-spacing: -0.04em;
}

.subtitle {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.7;
}

.remaining {
  flex: none;
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 7px 12px;
  color: var(--muted);
  font-size: 11px;
  white-space: nowrap;
}

.add-form {
  display: flex;
  gap: 10px;
  margin-top: 26px;
  padding: 10px;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 18px;
}

.add-form input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  color: var(--ink);
  font: inherit;
  font-size: 14px;
  padding: 9px 10px;
  outline: none;
}

.add-form input::placeholder {
  color: #a39583;
}

.add-form input:disabled {
  opacity: 0.6;
}

.add-button {
  border: 0;
  border-radius: 12px;
  background: var(--accent);
  color: var(--accent-ink);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  padding: 0 18px;
  cursor: pointer;
}

.add-button:disabled {
  opacity: 0.45;
  cursor: default;
}

.filters {
  display: flex;
  gap: 6px;
  margin: 20px 0 12px;
}

.filter {
  border: 1px solid transparent;
  border-radius: 999px;
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: 12px;
  padding: 6px 12px;
  cursor: pointer;
}

.filter--active {
  background: var(--paper);
  border-color: var(--line);
  color: var(--ink);
}

.todo-list {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.todo-row {
  display: flex;
  align-items: center;
  gap: 12px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: #fff;
  padding: 12px 14px;
}

.todo-check {
  position: relative;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  flex: none;
  cursor: pointer;
}

.todo-check input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}

.todo-dot {
  width: 20px;
  height: 20px;
  border: 1.5px solid #cfc2b1;
  border-radius: 6px;
  transition: background 160ms ease, border-color 160ms ease;
}

.todo-check input:checked + .todo-dot {
  border-color: var(--accent);
  background: var(--accent);
  box-shadow: inset 0 0 0 4px #fff;
}

.todo-check input:focus-visible + .todo-dot {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}

.todo-text {
  min-width: 0;
  flex: 1;
  font-size: 13px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.todo-row--done .todo-text {
  color: #a69a8b;
  text-decoration: line-through;
}

.todo-delete {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  flex: none;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: #b2a392;
  cursor: pointer;
}

.todo-delete:hover {
  background: #f4ede3;
  color: var(--accent);
}

.state {
  margin: 18px 0;
  padding: 28px 16px;
  border: 1px dashed var(--line);
  border-radius: 14px;
  color: var(--muted);
  font-size: 13px;
  text-align: center;
}

.error {
  margin: 12px 0 0;
  border: 1px solid #f1c4b8;
  border-radius: 10px;
  background: #fff2ee;
  color: #a23e2d;
  font-size: 12px;
  line-height: 1.6;
  padding: 9px 12px;
}

.bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 22px;
  color: var(--muted);
  font-size: 12px;
}

.clear-button {
  border: 0;
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.clear-button:disabled {
  opacity: 0.4;
  cursor: default;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

button,
input {
  font-family: inherit;
}

button:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}

@media (max-width: 520px) {
  .top {
    display: block;
  }

  .remaining {
    display: inline-block;
    margin-top: 16px;
  }

  .add-form {
    flex-direction: column;
  }

  .add-button {
    min-height: 40px;
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    scroll-behavior: auto !important;
    transition: none !important;
  }
}
`,
} satisfies Record<string, string>;

export const MOCK_PROJECT_SOURCE = formatProjectFiles(MOCK_PROJECT_FILES);
