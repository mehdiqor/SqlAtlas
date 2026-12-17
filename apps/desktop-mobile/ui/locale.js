let language = "fa";
try {
  if (atlasStore.getItem("atlas.language") === "en") language = "en";
} catch {}
const translations = new Map();
function localeText(key, persian) {
  translations.set(key, persian);
  const en = language === "en";
  const value = en ? english[key] : persian;
  const body = en
    ? esc(value)
    : esc(value).replace(
        /[a-zA-Z@_$][a-zA-Z0-9._@$]*(?: [a-zA-Z][a-zA-Z0-9._]*)*/g,
        (m) => '<bdi dir="ltr">' + m + "</bdi>",
      );
  return `<div class="localized ${en ? "english" : "fa"}" data-text="${esc(key)}" lang="${language}" dir="${en ? "ltr" : "rtl"}">${body}</div>`;
}
function setLanguage(next) {
  language = next === "en" ? "en" : "fa";
  try {
    atlasStore.setItem("atlas.language", language);
  } catch {}
  for (const button of document.querySelectorAll(".locale button"))
    button.setAttribute("aria-pressed", String(button.lang === language));
  for (const el of document.querySelectorAll("[data-text]")) {
    const key = el.dataset.text;
    el.outerHTML = localeText(key, translations.get(key));
  }
  refreshAtlasMessages();
  const note = document.getElementById("notes");
  if (note) note.placeholder = language === "en" ? english.notes : "یادداشت این درس…";
  const body = document.getElementById("dialogBody");
  if (body && document.getElementById("labDialog")?.open) body.scrollTop = 0;
}
setLanguage(language);