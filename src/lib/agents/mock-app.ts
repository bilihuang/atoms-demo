/** A deterministic, self-contained demo app used by the mock provider. */
export const MOCK_APP_HTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Daylist · 今日待办</title>
  <style>
    :root {
      --paper: #f4eee4;
      --sheet: #fffdf8;
      --ink: #211d18;
      --muted: #756a5d;
      --line: #e3d9cb;
      --accent: #c9563b;
      --accent-ink: #fff8f2;
      --green: #3d6b4f;
      --shadow: 0 24px 70px rgba(67, 48, 28, 0.14);
    }
    * { box-sizing: border-box; }
    html, body { min-height: 100%; }
    body {
      margin: 0;
      background:
        radial-gradient(120% 90% at 10% 0%, #fbf5e9 0%, transparent 55%),
        radial-gradient(80% 80% at 100% 100%, #ead9c5 0%, transparent 60%),
        var(--paper);
      color: var(--ink);
      font-family: "Inter", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif;
      -webkit-font-smoothing: antialiased;
      padding: clamp(16px, 4vw, 48px);
    }
    .shell { width: min(100%, 760px); margin: 0 auto; }
    .eyebrow {
      display: flex; align-items: center; justify-content: space-between; gap: 16px;
      font-size: 11px; letter-spacing: 0.18em; text-transform: uppercase;
      color: var(--muted); padding: 0 4px 14px;
    }
    .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--accent); display: inline-block; margin-right: 7px; }
    .sheet {
      background: var(--sheet);
      border: 1px solid rgba(255,255,255,0.7);
      border-radius: 30px;
      box-shadow: var(--shadow);
      overflow: hidden;
    }
    .top { padding: clamp(24px, 5vw, 44px) clamp(22px, 5vw, 46px) 26px; }
    .top h1 {
      margin: 0;
      font-family: "Iowan Old Style", "Palatino Linotype", Georgia, serif;
      font-weight: 500;
      font-size: clamp(34px, 6vw, 54px);
      line-height: 0.98;
      letter-spacing: -0.03em;
    }
    .top h1 em { color: var(--accent); font-style: italic; }
    .top p { margin: 14px 0 0; color: var(--muted); font-size: 14px; line-height: 1.7; max-width: 44ch; }
    .progress-row { display: flex; align-items: center; gap: 14px; margin-top: 26px; }
    .progress-track { flex: 1; height: 6px; border-radius: 99px; background: #ede4d7; overflow: hidden; }
    .progress-bar { height: 100%; width: 0%; border-radius: 99px; background: var(--accent); transition: width 420ms cubic-bezier(.2,.8,.2,1); }
    .progress-label { color: var(--muted); font-size: 12px; white-space: nowrap; }
    .form { display: flex; gap: 10px; padding: 0 clamp(22px, 5vw, 46px) 18px; }
    .input-wrap { flex: 1; display: flex; align-items: center; gap: 10px; background: var(--paper); border: 1px solid var(--line); border-radius: 14px; padding: 0 14px; transition: border-color 160ms ease, box-shadow 160ms ease; }
    .input-wrap:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px rgba(201, 86, 59, 0.13); }
    .input-wrap span { color: var(--muted); font-size: 18px; line-height: 1; }
    input[type="text"] { width: 100%; height: 50px; border: 0; background: transparent; color: var(--ink); font: inherit; font-size: 15px; outline: none; }
    input[type="text"]::placeholder { color: #9b8e7e; }
    button { font: inherit; cursor: pointer; }
    .add {
      border: 0; border-radius: 14px; background: var(--ink); color: var(--accent-ink);
      padding: 0 20px; height: 52px; font-size: 14px; font-weight: 600; letter-spacing: 0.01em;
      display: inline-flex; align-items: center; gap: 8px; transition: transform 160ms ease, background 160ms ease;
    }
    .add:hover { background: #352e26; transform: translateY(-1px); }
    .add:active { transform: translateY(0); }
    .filters { display: flex; gap: 6px; padding: 0 clamp(22px, 5vw, 46px) 12px; }
    .filter {
      border: 0; border-radius: 999px; background: transparent; color: var(--muted);
      font-size: 12px; padding: 7px 12px; transition: background 160ms ease, color 160ms ease;
    }
    .filter[aria-pressed="true"] { background: var(--paper); color: var(--ink); font-weight: 600; }
    .error {
      margin: 0 clamp(22px, 5vw, 46px) 12px; padding: 11px 14px; border-radius: 12px;
      background: #fbe6df; color: #8c2f1d; font-size: 13px; line-height: 1.5;
      display: none;
    }
    .error.visible { display: block; }
    .list-wrap { padding: 0 clamp(16px, 4vw, 34px) 10px; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
    .todo {
      display: flex; align-items: flex-start; gap: 12px; padding: 15px 12px;
      border-radius: 16px; transition: background 160ms ease;
    }
    .todo:hover { background: #faf6ee; }
    .toggle {
      flex: 0 0 auto; width: 23px; height: 23px; margin-top: 1px; border-radius: 8px;
      border: 1.5px solid #c4b6a5; background: transparent; padding: 0;
      display: inline-grid; place-items: center; color: transparent; font-size: 13px;
      transition: background 160ms ease, border-color 160ms ease, color 160ms ease;
    }
    .todo.done .toggle { background: var(--green); border-color: var(--green); color: #f6fff8; }
    .todo-text { flex: 1; min-width: 0; font-size: 15px; line-height: 1.45; overflow-wrap: anywhere; }
    .todo.done .todo-text { color: #9a8f81; text-decoration: line-through; text-decoration-thickness: 1px; }
    .todo-meta { display: block; margin-top: 3px; color: #a39889; font-size: 11px; }
    .todo.done .todo-meta { text-decoration: none; color: #b1a696; }
    .delete {
      flex: 0 0 auto; border: 0; background: transparent; color: #b7aa9a; width: 32px; height: 32px;
      border-radius: 10px; font-size: 18px; line-height: 1; opacity: 0; transition: opacity 160ms ease, background 160ms ease, color 160ms ease;
    }
    .todo:hover .delete, .todo:focus-within .delete { opacity: 1; }
    .delete:hover { background: #f5e4de; color: var(--accent); }
    .empty { padding: 26px 20px 34px; text-align: center; color: var(--muted); }
    .empty .mark { font-size: 28px; display: block; margin-bottom: 8px; }
    .empty p { margin: 0; font-size: 13px; line-height: 1.7; }
    .footer {
      display: flex; justify-content: space-between; gap: 12px; align-items: center;
      padding: 14px clamp(22px, 5vw, 46px) 18px; border-top: 1px solid var(--line);
      color: var(--muted); font-size: 11px; line-height: 1.5;
    }
    .saved { display: inline-flex; align-items: center; gap: 6px; }
    .saved i { width: 6px; height: 6px; border-radius: 50%; background: #7ca58b; display: inline-block; }
    .loading { padding: 18px 20px 30px; text-align: center; color: var(--muted); font-size: 13px; }
    .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }
    .toast {
      position: fixed; left: 50%; bottom: 24px; transform: translate(-50%, 14px);
      background: var(--ink); color: var(--accent-ink); padding: 10px 15px; border-radius: 999px;
      font-size: 12px; opacity: 0; pointer-events: none; transition: opacity 180ms ease, transform 180ms ease; z-index: 5;
    }
    .toast.visible { opacity: 1; transform: translate(-50%, 0); }
    @media (max-width: 560px) {
      .form { flex-direction: column; }
      .add { height: 48px; justify-content: center; }
      .delete { opacity: 1; }
      .top h1 { font-size: 40px; }
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { transition-duration: 0.001ms !important; animation-duration: 0.001ms !important; }
    }
  </style>
</head>
<body>
  <main class="shell">
    <div class="eyebrow">
      <span><span class="dot"></span>Daylist · Atoms Demo</span>
      <span>Mock engine</span>
    </div>
    <section class="sheet" aria-labelledby="page-title">
      <div class="top">
        <h1 id="page-title">把今天，<em>一件件</em>放下。</h1>
        <p>一个安静的小清单。你写下的每一件事都会保存到云端，刷新页面也不会消失。</p>
        <div class="progress-row">
          <div class="progress-track" role="progressbar" aria-label="今日完成进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="progress-track">
            <div class="progress-bar" id="progress-bar"></div>
          </div>
          <span class="progress-label" id="progress-label">0 / 0 完成</span>
        </div>
      </div>

      <form class="form" id="todo-form">
        <label class="input-wrap" for="todo-input">
          <span aria-hidden="true">＋</span>
          <input id="todo-input" name="todo" type="text" maxlength="120" autocomplete="off" placeholder="今天想完成什么？" aria-label="新的待办">
        </label>
        <button class="add" type="submit">加入清单 <span aria-hidden="true">↗</span></button>
      </form>

      <div class="filters" role="group" aria-label="筛选待办">
        <button class="filter" type="button" data-filter="all" aria-pressed="true">全部</button>
        <button class="filter" type="button" data-filter="active" aria-pressed="false">进行中</button>
        <button class="filter" type="button" data-filter="done" aria-pressed="false">已完成</button>
      </div>

      <p class="error" id="error" role="alert"></p>

      <div class="loading" id="loading">正在读取你的清单…</div>
      <div class="list-wrap" id="list-wrap" hidden>
        <ul id="list" aria-label="待办列表"></ul>
        <div class="empty" id="empty" hidden>
          <span class="mark" aria-hidden="true">☁</span>
          <p>这里暂时很安静。<br>写下今天的第一件小事吧。</p>
        </div>
      </div>

      <div class="footer">
        <span class="saved"><i aria-hidden="true"></i>数据已保存在 Atoms Demo</span>
        <span>专注当下 · 慢慢来</span>
      </div>
    </section>
  </main>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>

  <script>
    (function () {
      var STORAGE_KEY = "todos";
      var state = { todos: [], filter: "all", loading: true, error: "" };
      var form = document.getElementById("todo-form");
      var input = document.getElementById("todo-input");
      var list = document.getElementById("list");
      var listWrap = document.getElementById("list-wrap");
      var loading = document.getElementById("loading");
      var empty = document.getElementById("empty");
      var errorEl = document.getElementById("error");
      var bar = document.getElementById("progress-bar");
      var track = document.getElementById("progress-track");
      var label = document.getElementById("progress-label");
      var toast = document.getElementById("toast");
      var toastTimer = null;

      var seed = [
        { id: "seed-1", text: "把今天最重要的一件事写下来", done: false, createdAt: Date.now() - 1000 * 60 * 60 * 3 },
        { id: "seed-2", text: "留二十分钟给没有通知的时间", done: true, createdAt: Date.now() - 1000 * 60 * 60 * 26 },
        { id: "seed-3", text: "下班前整理一次桌面", done: false, createdAt: Date.now() - 1000 * 60 * 60 * 53 }
      ];

      function normalize(items) {
        var result = [];
        for (var i = 0; i < items.length; i++) {
          var item = items[i];
          if (!item || typeof item.text !== "string" || !item.text.trim()) continue;
          result.push({
            id: typeof item.id === "string" && item.id ? item.id : "task-" + Date.now() + "-" + i,
            text: item.text.slice(0, 140),
            done: item.done === true,
            createdAt: typeof item.createdAt === "number" ? item.createdAt : Date.now()
          });
        }
        return result;
      }

      function formatTime(createdAt) {
        var date = new Date(createdAt);
        var now = new Date();
        var day = date.toDateString() === now.toDateString() ? "今天" : (date.getMonth() + 1) + "月" + date.getDate() + "日";
        var hours = date.getHours();
        var minutes = date.getMinutes();
        return day + " " + (hours < 10 ? "0" : "") + hours + ":" + (minutes < 10 ? "0" : "") + minutes;
      }

      function showToast(message) {
        toast.textContent = message;
        toast.classList.add("visible");
        if (toastTimer) window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(function () { toast.classList.remove("visible"); }, 1800);
      }

      function persist() {
        return window.atoms.storage.set(STORAGE_KEY, state.todos).catch(function (error) {
          console.error("保存待办失败", error);
          state.error = "保存失败，本次修改可能不会保留。";
          render();
        });
      }

      function setError(message) {
        state.error = message;
        render();
      }

      function updateProgress() {
        var total = state.todos.length;
        var done = state.todos.filter(function (item) { return item.done; }).length;
        var percent = total === 0 ? 0 : Math.round((done / total) * 100);
        bar.style.width = percent + "%";
        track.setAttribute("aria-valuenow", String(percent));
        label.textContent = done + " / " + total + " 完成";
      }

      function render() {
        loading.hidden = !state.loading;
        listWrap.hidden = state.loading;
        errorEl.textContent = state.error;
        errorEl.classList.toggle("visible", Boolean(state.error));

        if (state.loading) return;

        var visible = state.todos.filter(function (item) {
          if (state.filter === "active") return !item.done;
          if (state.filter === "done") return item.done;
          return true;
        });

        list.replaceChildren();
        visible.forEach(function (item) {
          var li = document.createElement("li");
          li.className = "todo" + (item.done ? " done" : "");

          var toggle = document.createElement("button");
          toggle.type = "button";
          toggle.className = "toggle";
          toggle.setAttribute("aria-label", item.done ? "标记为未完成：" + item.text : "标记为已完成：" + item.text);
          toggle.setAttribute("aria-pressed", item.done ? "true" : "false");
          toggle.textContent = "✓";
          toggle.addEventListener("click", function () {
            item.done = !item.done;
            render();
            persist();
          });

          var text = document.createElement("div");
          text.className = "todo-text";
          text.textContent = item.text;
          var meta = document.createElement("span");
          meta.className = "todo-meta";
          meta.textContent = formatTime(item.createdAt);
          text.appendChild(meta);

          var remove = document.createElement("button");
          remove.type = "button";
          remove.className = "delete";
          remove.setAttribute("aria-label", "删除待办：" + item.text);
          remove.textContent = "×";
          remove.addEventListener("click", function () {
            state.todos = state.todos.filter(function (entry) { return entry.id !== item.id; });
            render();
            persist();
            showToast("已从清单移除");
          });

          li.appendChild(toggle);
          li.appendChild(text);
          li.appendChild(remove);
          list.appendChild(li);
        });

        empty.hidden = visible.length !== 0;
        updateProgress();
      }

      async function load() {
        try {
          var stored = await window.atoms.storage.get(STORAGE_KEY);
          if (Array.isArray(stored)) {
            state.todos = normalize(stored);
          } else if (stored === null) {
            state.todos = seed;
            await window.atoms.storage.set(STORAGE_KEY, state.todos);
          } else {
            throw new Error("Unexpected stored value");
          }
        } catch (error) {
          console.error("读取待办失败", error);
          state.error = "暂时无法读取你的待办，请稍后重试。";
        } finally {
          state.loading = false;
          render();
        }
      }

      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var text = input.value.trim();
        if (!text) {
          input.focus();
          return;
        }
        state.todos.unshift({
          id: "task-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
          text: text.slice(0, 140),
          done: false,
          createdAt: Date.now()
        });
        input.value = "";
        state.error = "";
        render();
        persist();
        input.focus();
      });

      document.querySelectorAll("[data-filter]").forEach(function (button) {
        button.addEventListener("click", function () {
          state.filter = button.getAttribute("data-filter") || "all";
          document.querySelectorAll("[data-filter]").forEach(function (other) {
            other.setAttribute("aria-pressed", other === button ? "true" : "false");
          });
          render();
        });
      });

      list.addEventListener("keydown", function (event) {
        if (event.key === "Backspace" && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          if (state.todos.length > 0) {
            state.todos.shift();
            render();
            persist();
            showToast("已移除最早的一项");
          }
        }
      });

      render();
      load();
    })();
  </script>
</body>
</html>`;
