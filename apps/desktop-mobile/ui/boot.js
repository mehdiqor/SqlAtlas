const errors = {
  invalid_request: ["Check the connection settings or SQL query.", "تنظیمات اتصال یا دستور SQL را بررسی کنید."],
  session_busy: ["This session is busy. Close unused tabs or wait for the current query.", "نشست مشغول است. تب‌های بلااستفاده را ببندید یا منتظر پایان اجرا بمانید."],
  connection_failed: ["Could not connect. Check the address, credentials and TLS certificate.", "اتصال برقرار نشد. آدرس، اطلاعات ورود و گواهی TLS را بررسی کنید."],
  unsupported_connection_option: ["Use a SQL login and a server address with an explicit port. Check the connection string options.", "از حساب SQL و آدرس سرور همراه با پورت استفاده کنید. گزینه‌های رشتهٔ اتصال را بررسی کنید."],
  query_cancelled: ["Execution stopped and the session closed.", "اجرا متوقف شد و نشست بسته شد."],
  query_timeout: ["Execution timed out and the session closed.", "زمان اجرای دستور به پایان رسید و نشست بسته شد."],
  storage_failed: ["Could not save or load local data. Check the application directory or system credential store.", "خواندن یا ذخیرهٔ دادهٔ محلی ممکن نبود. پوشهٔ برنامه یا مخزن امن اطلاعات ورود را بررسی کنید."],
  database_failed: ["Could not read the database. Check permissions and connection settings.", "خواندن دیتابیس ممکن نبود. مجوزها و تنظیمات اتصال را بررسی کنید."],
};
function atlasText(en, fa) {
  return typeof language !== "undefined" && language === "fa" ? fa : en;
}
class AtlasError extends Error {
  constructor(key) {
    const translations = Object.hasOwn(errors, key)
      ? errors[key]
      : ["SQL Atlas could not complete the operation.", "انجام عملیات ممکن نبود."];
    super(atlasText(...translations));
    this.translations = translations;
  }
}

const liveMessages = new WeakMap();

function setAtlasMessage(element, message) {
  if (!element) return;
  const translations = message instanceof AtlasError ? message.translations : Array.isArray(message) ? message : null;
  if (translations) liveMessages.set(element, translations);
  else liveMessages.delete(element);
  element.toggleAttribute("data-atlas-message", Boolean(translations));
  element.textContent = translations ? atlasText(...translations) : message instanceof Error ? message.message : message;
}

function refreshAtlasMessages() {
  for (const element of document.querySelectorAll("[data-atlas-message]")) {
    const translations = liveMessages.get(element);
    if (translations) element.textContent = atlasText(...translations);
  }
}

async function invokeAtlas(command, args) {
  try {
    return await window.__TAURI__.core.invoke(command, args);
  } catch (error) {
    throw new AtlasError(error?.key);
  }
}

let appMode = {
  engine: "sqlite", training: false, databases: ["NovaRetail", "SqlLearning"],
  capabilities: { actualPlan: false, statistics: false, activity: false, reset: true },
};
const atlasMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
let atlasCapabilities = { signedUpdates: false };
const atlasPreferences = { queryTimeout: 30, rowLimit: 500, historyLimit: 40 };
function loadPreferences() {
  const values = atlasValues["atlas.preferences"];
  const ranges = { queryTimeout: [1, 300], rowLimit: [1, 2000], historyLimit: [0, 100] };
  for (const [key, [min, max]] of Object.entries(ranges)) {
    const value = values?.[key];
    if (Number.isInteger(value) && value >= min && value <= max) atlasPreferences[key] = value;
  }
}
let atlasValues = {};
let pendingValues = {};
let saveTimer;
let writes = Promise.resolve();
function flushStore() {
  clearTimeout(saveTimer);
  writes = writes.catch(() => {}).then(async () => {
    const values = pendingValues;
    pendingValues = {};
    if (!Object.keys(values).length) return;
    try {
      await invokeAtlas("save_learning_data", { values });
    } catch (error) {
      pendingValues = { ...values, ...pendingValues };
      document.getElementById("progressLabel").title = error.message;
      throw error;
    }
  });
  return writes;
}
const atlasStore = {
  getItem(key) {
    if (!Object.hasOwn(atlasValues, key)) return null;
    return key === "atlas.language" ? atlasValues[key] : JSON.stringify(atlasValues[key]);
  },
  setItem(key, text) {
    const value = key === "atlas.language" ? text : JSON.parse(text);
    atlasValues[key] = pendingValues[key] = value;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => flushStore().catch(() => {}), 250);
  },
};

function loadScript(path) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "/" + path;
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
}

async function startAtlas() {
  try {
    [atlasValues, appMode] = await Promise.all([
      invokeAtlas("load_learning_data"),
      invokeAtlas("get_mode"),
    ]);
  } catch (error) {
    document.getElementById("progressLabel").title = error.message;
  }
  loadPreferences();
  atlasCapabilities.signedUpdates = await invokeAtlas("signed_updates_available").catch(() => false);
  for (const script of ["english.js", "locale.js", "curriculum.js", "offline.js", "vendor/studio.js", "studio.js", "course.js", "settings.js", "actions.js"]) {
    await loadScript(script);
  }
  document.getElementById("atlasSettings").addEventListener("click", openAtlasSettings);
  document.body.inert = false;
}

window.addEventListener("pagehide", () => { flushStore().catch(() => {}); });
startAtlas().catch(() => {
  document.getElementById("content").textContent = "Unable to load SQL Atlas.";
  document.body.inert = false;
});