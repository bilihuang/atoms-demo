/**
 * Injected into generated HTML before any application script.
 * It is intentionally written as ordinary JavaScript (not executable host code)
 * so it can be injected inline even where the preview has no same-origin access.
 */
export const PREVIEW_RUNTIME_SOURCE = String.raw`
(function () {
  if (window.__atomsDemoRuntime) return;
  window.__atomsDemoRuntime = true;

  var pending = new Map();
  var nextId = 0;

  function post(type, payload) {
    if (!window.parent || window.parent === window) return;
    var message = { source: "atoms-runtime", type: type };
    if (payload) {
      for (var key in payload) {
        if (Object.prototype.hasOwnProperty.call(payload, key)) message[key] = payload[key];
      }
    }
    try {
      window.parent.postMessage(message, "*");
    } catch (error) {
      /* the host may be gone; storage requests will time out with a useful error */
    }
  }

  function describe(value) {
    if (value instanceof Error) return value.stack ? value.message + "\n" + value.stack : value.message;
    if (typeof value === "string") return value;
    try {
      var json = JSON.stringify(value);
      return json === undefined ? String(value) : json;
    } catch (error) {
      return String(value);
    }
  }

  function describeArgs(args) {
    var parts = [];
    for (var i = 0; i < args.length && i < 8; i++) parts.push(describe(args[i]));
    var text = parts.join(" ");
    return text.length > 4000 ? text.slice(0, 4000) + "…" : text;
  }

  function reportConsole(level, args) {
    post("console", { level: level, message: describeArgs(args) });
  }

  var originalError = console.error.bind(console);
  var originalWarn = console.warn.bind(console);
  console.error = function () {
    reportConsole("error", arguments);
    return originalError.apply(console, arguments);
  };
  console.warn = function () {
    reportConsole("warn", arguments);
    return originalWarn.apply(console, arguments);
  };

  window.addEventListener("error", function (event) {
    var text = event && event.message ? event.message : "脚本资源加载失败";
    if (event && (event.filename || event.lineno)) {
      text += " (" + (event.filename || "inline") + ":" + (event.lineno || 0) + ")";
    }
    post("console", { level: "error", message: String(text).slice(0, 4000) });
  }, true);

  window.addEventListener("unhandledrejection", function (event) {
    post("console", {
      level: "error",
      message: "Unhandled rejection: " + describeArgs([event ? event.reason : "unknown"]).slice(0, 3800)
    });
  });

  window.addEventListener("message", function (event) {
    if (event.source !== window.parent) return;
    var data = event.data;
    if (!data || data.source !== "atoms-host" || data.type !== "storage:response") return;
    var entry = pending.get(data.id);
    if (!entry) return;
    pending.delete(data.id);
    clearTimeout(entry.timer);
    if (data.ok) entry.resolve(data.result);
    else entry.reject(new Error(typeof data.error === "string" ? data.error : "Storage request failed"));
  });

  function request(op, payload) {
    return new Promise(function (resolve, reject) {
      var id = "r" + (++nextId);
      var timer = setTimeout(function () {
        if (!pending.has(id)) return;
        pending.delete(id);
        reject(new Error("Storage request timed out"));
      }, 15000);
      pending.set(id, { resolve: resolve, reject: reject, timer: timer });
      var message = { source: "atoms-runtime", type: "storage:request", id: id, op: op };
      if (payload) {
        for (var key in payload) {
          if (Object.prototype.hasOwnProperty.call(payload, key)) message[key] = payload[key];
        }
      }
      try {
        if (!window.parent || window.parent === window) throw new Error("No host window");
        window.parent.postMessage(message, "*");
      } catch (error) {
        pending.delete(id);
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  // Vue refs/reactive objects are Proxy instances, which structured clone
  // cannot postMessage. The storage contract is JSON round-trip, so pass a
  // JSON snapshot instead; plain React values are unchanged by this step.
  function snapshotValue(value) {
    try {
      var json = JSON.stringify(value);
      if (json === undefined) return value;
      return JSON.parse(json);
    } catch (error) {
      return value;
    }
  }

  var storage = {
    get: function (key) { return request("get", { key: String(key) }); },
    set: function (key, value) {
      return request("set", { key: String(key), value: snapshotValue(value) });
    },
    remove: function (key) { return request("remove", { key: String(key) }); },
    keys: function () { return request("keys", {}); }
  };

  Object.defineProperty(window, "atoms", {
    value: Object.freeze({ storage: Object.freeze(storage) }),
    writable: false,
    configurable: false
  });

  post("ready", {});
})();
`;
