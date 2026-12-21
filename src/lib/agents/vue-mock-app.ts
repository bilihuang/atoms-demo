import { formatProjectFiles } from "./project-files";
import { MOCK_PROJECT_FILES } from "./mock-app";

const VUE_APP = `<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import TodoRow from "./components/TodoRow.vue";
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

const todos = ref<Todo[]>([]);
const filter = ref<TodoFilter>("all");
const draft = ref("");
const loading = ref(true);
const error = ref<string | null>(null);
let cancelled = false;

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

async function loadTodos() {
  try {
    const stored = await window.atoms.storage.get(STORAGE_KEY);
    if (cancelled) return;
    const valid = normalizeTodos(stored);
    if (valid === null) {
      todos.value = SEED_TODOS.map((todo) => ({ ...todo }));
      if (stored === null) await window.atoms.storage.set(STORAGE_KEY, todos.value);
    } else {
      todos.value = valid;
    }
  } catch {
    if (!cancelled) {
      todos.value = SEED_TODOS.map((todo) => ({ ...todo }));
      error.value = "读取待办失败，已载入示例内容。修改可能无法保存。";
    }
  } finally {
    if (!cancelled) loading.value = false;
  }
}

async function persist(next: Todo[]) {
  todos.value = next;
  try {
    await window.atoms.storage.set(STORAGE_KEY, next);
    error.value = null;
  } catch {
    error.value = "保存失败，请稍后再试。";
  }
}

function addTodo() {
  const text = draft.value.trim();
  if (!text) return;
  void persist([...todos.value, { id: newId(), text, done: false }]);
  draft.value = "";
}

function toggleTodo(id: string, done: boolean) {
  void persist(todos.value.map((todo) => (todo.id === id ? { ...todo, done } : todo)));
}

function deleteTodo(id: string) {
  void persist(todos.value.filter((todo) => todo.id !== id));
}

function clearDone() {
  void persist(todos.value.filter((todo) => !todo.done));
}

const visibleTodos = computed(() => {
  if (filter.value === "active") return todos.value.filter((todo) => !todo.done);
  if (filter.value === "done") return todos.value.filter((todo) => todo.done);
  return todos.value;
});

const remaining = computed(() => todos.value.filter((todo) => !todo.done).length);
const doneCount = computed(() => todos.value.length - remaining.value);
const emptyMessage = computed(() => {
  if (filter.value === "done") return "还没有已完成的事项。";
  if (filter.value === "active") return "没有进行中的事项，享受一下空白。";
  return "清单是空的，写下第一件想做的事吧。";
});

onMounted(() => {
  void loadTodos();
});

onBeforeUnmount(() => {
  cancelled = true;
});
</script>

<template>
  <main class="app">
    <section class="sheet" aria-labelledby="daylist-title">
      <header class="top">
        <div>
          <p class="eyebrow">
            <span class="eyebrow-dot" aria-hidden="true" />
            Daily focus
          </p>
          <h1 id="daylist-title">Daylist</h1>
          <p class="subtitle">把今天要做的事写下来，一件一件勾掉。</p>
        </div>
        <span class="remaining" aria-live="polite">剩余 {{ remaining }} 项</span>
      </header>

      <form class="add-form" @submit.prevent="addTodo">
        <label for="todo-input" class="sr-only">新增待办</label>
        <input
          id="todo-input"
          v-model="draft"
          placeholder="例如：整理本周会议纪要"
          maxlength="120"
          :disabled="loading"
          autocomplete="off"
        />
        <button type="submit" class="add-button" :disabled="loading || !draft.trim()">
          添加
        </button>
      </form>

      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <div class="filters" role="group" aria-label="筛选待办">
        <button
          v-for="item in FILTERS"
          :key="item.id"
          type="button"
          :class="filter === item.id ? 'filter filter--active' : 'filter'"
          :aria-pressed="filter === item.id"
          @click="filter = item.id"
        >
          {{ item.label }}
        </button>
      </div>

      <p v-if="loading" class="state" role="status">正在打开今天的清单…</p>
      <p v-else-if="visibleTodos.length === 0" class="state">{{ emptyMessage }}</p>
      <ul v-else class="todo-list">
        <TodoRow
          v-for="todo in visibleTodos"
          :key="todo.id"
          :todo="todo"
          @toggle="toggleTodo"
          @delete="deleteTodo"
        />
      </ul>

      <footer class="bottom">
        <span>已完成 {{ doneCount }} / {{ todos.length }} 项</span>
        <button type="button" class="clear-button" :disabled="doneCount === 0" @click="clearDone">
          清除已完成
        </button>
      </footer>
    </section>
  </main>
</template>
`;

const TODO_ROW = `<script setup lang="ts">
import type { Todo } from "../types";

const props = defineProps<{ todo: Todo }>();
const emit = defineEmits<{
  toggle: [id: string, done: boolean];
  delete: [id: string];
}>();

function onChange(event: Event) {
  const target = event.target;
  if (target instanceof HTMLInputElement) emit("toggle", props.todo.id, target.checked);
}
</script>

<template>
  <li :class="todo.done ? 'todo-row todo-row--done' : 'todo-row'">
    <label class="todo-check">
      <input
        type="checkbox"
        :checked="todo.done"
        :aria-label="todo.done ? '标记为未完成' : '标记为已完成'"
        @change="onChange"
      />
      <span class="todo-dot" aria-hidden="true" />
    </label>
    <span class="todo-text">{{ todo.text }}</span>
    <button
      type="button"
      class="todo-delete"
      :aria-label="'删除待办：' + todo.text"
      @click="emit('delete', todo.id)"
    >
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
        <path
          d="M5 5l10 10M15 5L5 15"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linecap="round"
        />
      </svg>
    </button>
  </li>
</template>
`;

/** Deterministic Vue SFC project used by the mock provider. */
export const VUE_MOCK_PROJECT_FILES = {
  "src/types.ts": MOCK_PROJECT_FILES["src/types.ts"],
  "src/components/TodoRow.vue": TODO_ROW,
  "src/App.vue": VUE_APP,
  "src/styles.css": MOCK_PROJECT_FILES["src/styles.css"].replace("#root", "#app"),
} satisfies Record<string, string>;

export const VUE_MOCK_PROJECT_SOURCE = formatProjectFiles(VUE_MOCK_PROJECT_FILES);
