async function openAtlasSettings() {
  let dialog = document.getElementById("atlasSettingsDialog");
  if (dialog?.open) return;
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "atlasSettingsDialog";
    document.body.append(dialog);
  }
  const text = atlasText;
  dialog.innerHTML = `
    <div class="flex"><h2 class="spacer">${text("Connections & data", "اتصال‌ها و داده‌ها")}</h2><button id="closeSettings">${text("Close", "بستن")}</button></div>
    <p id="settingsStatus" role="status"></p>
    <form id="connectionsForm">
      ${atlasMobile ? `<p>${text("SQLite is available offline on this device.", "SQLite روی این دستگاه به‌صورت آفلاین در دسترس است.")}</p>` : `
      <label>${text("Saved profile", "پروفایل ذخیره‌شده")}<select id="connectionProfiles"><option value="">${text("New connection", "اتصال جدید")}</option></select></label>
      <label>${text("Name", "نام")}<input id="connectionName" maxlength="200"></label>
      <label>${text("SQL Server connection string", "رشتهٔ اتصال SQL Server")}
        <input id="connectionString" type="password" dir="ltr" spellcheck="false" autocomplete="off" maxlength="4096"
          placeholder="Server=localhost,1433;Database=SqlLearning;User Id=…;Password=…;Encrypt=True">
      </label>
      <label><span><input id="trainingConnection" type="checkbox"> ${text("Training databases", "دیتابیس‌های تمرینی")}</span></label>
      <label>${text("Connection timeout in seconds", "مهلت اتصال به ثانیه")}<input id="connectionTimeout" type="number" min="1" max="60" value="8"></label>
      <p>${text("SQL can change or delete data on the connected server. Use a disposable database for exercises.", "دستورهای SQL می‌توانند داده‌های سرور را تغییر دهند یا حذف کنند. تمرین‌ها را روی دیتابیس موقت اجرا کنید.")}</p>
      <div class="flex">
        <button type="button" id="testConnection">${text("Test", "آزمایش اتصال")}</button>
        <button type="button" id="saveConnection">${text("Save profile", "ذخیرهٔ پروفایل")}</button>
        <button type="button" id="deleteConnection">${text("Delete profile", "حذف پروفایل")}</button>
        <button type="submit" class="primary">${text("Connect", "اتصال")}</button>
        <button type="button" id="useOffline">${text("Use SQLite", "استفاده از SQLite")}</button>
      </div>
      <details><summary>${text("SQL Server Lab Setup", "راه‌اندازی محیط تمرینی SQL Server")}</summary>
        <p>${text("Export the Docker Compose files on an x86-64 Docker host. Copy .env.example to .env, accept the Developer Edition license, and set strong passwords.", "فایل‌های Compose را روی میزبان Docker با معماری x86-64 خروجی بگیرید. فایل ‎.env.example‎ را در ‎.env‎ کپی کنید، مجوز Developer Edition را بپذیرید و گذرواژه‌های قوی تعیین کنید.")}</p>
        <pre dir="ltr">docker compose up -d --build
docker compose logs -f initialize
docker compose down</pre>
        <button id="exportLab" type="button">${text("Export lab files", "خروجی فایل‌های محیط تمرینی")}</button>
      </details>`}
      <label>${text("Query timeout in seconds", "مهلت اجرا به ثانیه")}<input id="queryTimeout" type="number" min="1" max="300" value="${atlasPreferences.queryTimeout}"></label>
      <label>${text("Result rows per grid", "تعداد ردیف هر جدول")}<input id="rowLimit" type="number" min="1" max="2000" value="${atlasPreferences.rowLimit}"></label>
      <label>${text("Queries kept in history", "تعداد پرس‌وجوهای ذخیره‌شده در تاریخچه")}<input id="historyLimit" type="number" min="0" max="100" value="${atlasPreferences.historyLimit}"></label>
      <div class="flex">
        ${atlasCapabilities.signedUpdates ? `<button type="button" id="checkUpdate">${text("Check for updates", "بررسی به‌روزرسانی")}</button>` : ""}
        <button type="button" id="exportLearning">${text("Export learning data", "خروجی داده‌های آموزشی")}</button>
        <label>${text("Import learning data", "ورود داده‌های آموزشی")}<input type="file" id="importLearning" accept="application/json,.json"></label>
        <button type="button" id="clearHistory">${text("Clear history", "پاک‌کردن تاریخچه")}</button>
        <button type="button" id="resetLearning">${text("Reset learning data", "بازنشانی داده‌های آموزشی")}</button>
      </div>
    </form>`;
  const field = (id) => document.getElementById(id);
  const on = (id, handler) => field(id)?.addEventListener("click", handler);
  const status = (message) => { field("settingsStatus").textContent = message; };
  let busy = false;
  async function perform(action) {
    if (busy) return;
    busy = true;
    try {
      await action();
    } catch (error) {
      status(error.message);
    } finally {
      busy = false;
    }
  }
  on("closeSettings", () => { if (!busy) dialog.close(); });
  dialog.addEventListener("cancel", (event) => { if (busy) event.preventDefault(); }, { once: true });
  for (const key of Object.keys(atlasPreferences)) {
    field(key).onchange = (event) => {
      if (!event.target.reportValidity()) return;
      atlasPreferences[key] = event.target.valueAsNumber;
      if (key === "historyLimit") {
        recent = recent.slice(0, atlasPreferences.historyLimit);
        persist();
      }
      atlasStore.setItem("atlas.preferences", JSON.stringify(atlasPreferences));
    };
  }
  on("checkUpdate", () => perform(async () => {
    const version = await invokeAtlas("check_for_updates", { install: false });
    if (!version) {
      status(text("SQL Atlas is up to date.", "SQL Atlas به‌روز است."));
      return;
    }
    if (confirm(text("Install SQL Atlas " + version + "?", "SQL Atlas " + version + " نصب شود؟"))) {
      await flushStore();
      await invokeAtlas("check_for_updates", { install: true });
      status(text("Update installed. Restart SQL Atlas.", "به‌روزرسانی نصب شد. برنامه را دوباره اجرا کنید."));
    }
  }));
  on("clearHistory", () => {
    recent = [];
    persist();
    perform(async () => { await flushStore(); status(text("History cleared.", "تاریخچه پاک شد.")); });
  });
  on("resetLearning", () => perform(() => replaceSnapshot({})));
  field("importLearning").onchange = (event) => perform(async () => {
    const file = event.target.files[0];
    if (!file || file.size > 20 * 1024 * 1024) return;
    const values = JSON.parse(await file.text());
    if (!values || Array.isArray(values) || typeof values !== "object") throw new Error(text("Choose a learning data export.", "فایل خروجی داده‌های آموزشی را انتخاب کنید."));
    await replaceSnapshot(values);
  });
  async function replaceSnapshot(values) {
    if (!confirm(text("Replace the current learning data?", "داده‌های آموزشی فعلی جایگزین شوند؟"))) return;
    await flushStore();
    await Promise.all(tabs.map((tab) => invokeAtlas("close_session", { session: tab.session })));
    await invokeAtlas("replace_learning_data", { values });
    location.reload();
  }
  on("exportLearning", () => perform(async () => {
    await flushStore();
    if (!atlasMobile) {
      if (await invokeAtlas("export_learning_data")) status(text("Learning data exported.", "داده‌های آموزشی خروجی گرفته شدند."));
      return;
    }
    const snapshot = await invokeAtlas("load_learning_data");
    const link = document.createElement("a");
    link.download = "sql-atlas-learning.json";
    link.href = URL.createObjectURL(new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }));
  dialog.showModal();
  status(sqliteMode() ? text("SQLite offline", "SQLite آفلاین") : text("SQL Server connected", "SQL Server متصل است"));
  if (atlasMobile) return;

  let profiles = [];
  const picker = field("connectionProfiles");
  async function refreshProfiles(selected = "") {
    profiles = await invokeAtlas("list_connections");
    picker.replaceChildren(new Option(text("New connection", "اتصال جدید"), ""), ...profiles.map((profile) => new Option(profile.name, profile.id)));
    picker.value = selected;
  }
  picker.onchange = () => {
    const profile = profiles.find((item) => item.id === picker.value);
    field("connectionName").value = profile?.name || "";
    field("connectionString").value = "";
    field("connectionTimeout").value = profile?.timeoutSeconds || 8;
    field("trainingConnection").checked = profile?.training || false;
  };
  function connectionArgs() {
    return { connection: field("connectionString").value, timeoutSeconds: field("connectionTimeout").valueAsNumber };
  }
  function finish(mode) {
    field("connectionString").value = "";
    dialog.close();
    updateMode(mode);
  }
  field("connectionsForm").onsubmit = (event) => {
    event.preventDefault();
    perform(async () => {
      if (!confirm(text("Switch databases? Open sessions will close and uncommitted changes will roll back.", "دیتابیس تغییر کند؟ نشست‌های باز بسته می‌شوند و تغییرات ثبت‌نشده برمی‌گردند."))) return;
      const args = connectionArgs();
      const mode = picker.value && !args.connection
        ? await invokeAtlas("select_connection", { id: picker.value })
        : await invokeAtlas("connect_sql_server", { ...args, training: field("trainingConnection").checked });
      finish(mode);
    });
  };
  on("testConnection", () => perform(async () => {
    const version = await invokeAtlas("test_connection", connectionArgs());
    status("SQL Server " + version);
  }));
  on("useOffline", () => perform(async () => {
    if (!sqliteMode() && confirm(text("Close SQL Server sessions and return to SQLite?", "نشست‌های SQL Server بسته شوند و برنامه به SQLite برگردد؟"))) finish(await invokeAtlas("use_offline_mode"));
  }));
  on("saveConnection", () => perform(async () => {
    const args = connectionArgs();
    const profile = {
      id: picker.value || crypto.randomUUID(),
      name: field("connectionName").value,
      timeoutSeconds: args.timeoutSeconds,
      training: field("trainingConnection").checked,
    };
    await invokeAtlas("save_connection", { profile, connection: args.connection });
    field("connectionString").value = "";
    await refreshProfiles(profile.id);
    status(text("Profile saved.", "پروفایل ذخیره شد."));
  }));
  on("deleteConnection", () => perform(async () => {
    if (!picker.value || !confirm(text("Delete this connection profile?", "این پروفایل اتصال حذف شود؟"))) return;
    await invokeAtlas("delete_connection", { id: picker.value });
    await refreshProfiles();
    picker.onchange();
  }));
  on("exportLab", () => perform(async () => {
    const path = await invokeAtlas("export_lab_environment");
    if (path) status(path);
  }));
  await perform(refreshProfiles);
}