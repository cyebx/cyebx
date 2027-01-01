const $ = (s) => document.querySelector(s),
  all = (s) => Array.from(document.querySelectorAll(s)),
  dlg = $("#panel");
const pad = (n) => String(n).padStart(2, "0"),
  parts = (n) =>
    [Math.floor(n / 3600), Math.floor(n / 60) % 60, Math.floor(n % 60)].map(
      pad,
    ),
  fmt = (n) => parts(Math.max(0, n)).join(":"),
  short = (n) => fmt(n).replace(/^00:/, "");
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const icon = (name) =>
  name
    ? '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">' +
      (glyphs[name] || "") +
      "</svg>"
    : "";
// Resolve only newly inserted placeholders. Existing SVGs keep their DOM nodes.
function icons() {
  for (let el of document.querySelectorAll("i[data-lucide]")) {
    const name = el.dataset.lucide;
    el.outerHTML =
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">' +
      (glyphs[name] || "") +
      "</svg>";
  }
}
function renderIfChanged(selector, html) {
  const el = $(selector);
  if (el.rendered === html) return;
  el.innerHTML = html;
  el.rendered = html;
}
function btn(label, action, symbol = "", cls = "", only = false) {
  return `<button type="button" title="${esc(label)}" aria-label="${esc(label)}" class="${cls} ${only ? "circle" : ""}" onclick="${action}">${icon(symbol)}${only ? "" : esc(label)}</button>`;
}
const tool = (l, a, s) => btn(l, a, s, "", true);
const input = (l, id, v = "", type = "text", attr = "") =>
  `<label>${l}<input type="${type}" id="${id}" value="${esc(v)}" ${attr}></label>`;
const check = (l, id, v, change = "") =>
  `<label class="check"><input type="checkbox" id="${id}" ${v ? "checked" : ""} onchange="${change}">${l}</label>`;
const select = (l, id, options, v, change = "") =>
  `<label>${l}<select id="${id}" onchange="${change}">${options.map((o) => `<option ${o === v ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>`;
const val = (id) => $("#" + id).value.trim(),
  num = (id) => Number(val(id)),
  yes = (id) => $("#" + id).checked;
function timeFields(n) {
  return (
    '<div class="grid3">' +
    parts(n)
      .map((v, i) =>
        input(
          ["Hours", "Minutes", "Seconds"][i],
          "time" + i,
          v,
          "number",
          "required min=0 max=" + (i ? 59 : 999),
        ),
      )
      .join("") +
    "</div>"
  );
}
const timeValue = () => num("time0") * 3600 + num("time1") * 60 + num("time2");
function fillTime(n) {
  parts(n).forEach((v, i) => ($("#time" + i).value = v));
  window.showTotal?.();
}
let panelKind = "";
function panel(title, body, kind = "") {
  const messages=$("#alerts");
  panelStart(kind);
  panelKind = kind;
  dlg.dataset.kind = kind;
  if (title) dlg.setAttribute("aria-label",title);
  dlg.innerHTML =
    '<div class="heading"><h2>' +
    esc(title) +
    "</h2>" +
    (kind === "setup" ? "" : tool("Close", "dismiss()", "x")) +
    "</div>" +
    body +
    '<div id="error" role="alert"></div>';
  dlg.append(messages);
  if (dlg.querySelector("i[data-lucide]")) icons();
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  if (!dlg.contains(document.activeElement))
    dlg.querySelector("button")?.focus({ preventScroll: true });
}
function form(title, body, callback, submit = "Save", kind = "") {
  panel(
    title,
    "<form>" +
      body +
      '<button class="primary wide">' +
      submit +
      "</button></form>",
    kind,
  );
  $("#panel form").onsubmit = (e) => {
    e.preventDefault();
    callback();
  };
}
function error(msg) {
  if (!$("#error")) return toast("KAIZEN ∞", msg);
  $("#error").textContent = msg;
  $("#error").scrollIntoView({ block: "nearest" });
}
dlg.addEventListener("close", () => {
  if (!dlg.open) {
    panelKind = "";
    document.body.append($("#alerts"));
    dlg.replaceChildren();
    dlg.removeAttribute("data-kind");
  }
});
function toast(title, text = "", seconds = 4, style = "") {
  let a = $("#alerts");
  (dlg.open ? dlg : document.body).append(a);
  const n = document.createElement("div");
  n.className = "toast " + style;
  n.innerHTML =
    tool("Dismiss", "this.parentNode.remove()", "x") +
    "<strong>" +
    esc(title) +
    "</strong><div>" +
    esc(text) +
    "</div>";
  a.append(n);
  icons();
  $("#live").textContent = title + " " + text;
  if (seconds)
    setTimeout(() => {
      n.classList.add("fade");
      setTimeout(() => n.remove(), 350);
    }, seconds * 1000);
}
function download(file, name) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function exportJSON(data, name) {
  download(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    name + ".json",
  );
}
function removeItem(list, i, after) {
  if (confirm("Remove this item?")) {
    list.splice(i, 1);
    save();
    after();
  }
}
let audio;
function unlock() {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume().catch(() => {});
  } catch {}
}
function sound(type) {
  if (quiet()) return;
  if (!audio || type === "Silent" || S.p.mute) return;
  try {
    let notes =
      {
        Chime: [523, 659, 784],
        Bell: [880, 1318],
        Beep: [700],
        Piano: [392, 494, 587],
      }[type] || [];
    notes.forEach((f, i) => {
      let o = audio.createOscillator(),
        g = audio.createGain(),
        t = audio.currentTime + (type === "Piano" ? 0 : i * 0.17);
      o.frequency.value = f;
      o.connect(g).connect(audio.destination);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.001 + S.p.volume * 0.0016, t + 0.015);
      g.gain.exponentialRampToValueAtTime(
        0.0001,
        t + (type === "Beep" ? 0.16 : 1.5),
      );
      o.start(t);
      o.stop(t + 1.6);
    });
  } catch {}
}
function desktop(title, body) {
  if (quiet()) return;
  try {
    if (S.p.browser && Notification.permission === "granted")
      new Notification(title, { body });
  } catch {}
}
