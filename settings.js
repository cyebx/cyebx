const themesList = {
  kaizen: "KAIZEN ∞",
  dusk: "Moonlit valley",
  black: "AMOLED black",
  blue: "Midnight blue",
  japan: "Japanese minimalism",
  rain: "Rainy night",
  cozy: "Cozy study room",
  night: "Mountains",
  forest: "Forest",
  sea: "Sunset",
  city: "Night city",
  books: "Dark academia",
  space: "Space",
  white: "Clean white",
  country: "Japanese countryside",
  snow: "Snowfall",
  lake: "Alpine lake",
  peaks: "Golden hills",
};
const solid = {
  kaizen: "#0B0B0D url(brand/flow.svg) center bottom/100% 42% no-repeat",
  black: "#000",
  blue: "#091830",
  white: "#fafafa",
  japan:
    "radial-gradient(circle at 23% 35%,#cc8068 0 7%,transparent 7.1%),linear-gradient(165deg,#eee6d7 70%,#b7b8a8 70%)",
};
function paint() {
  const p = S.p,
    b = document.body;
  b.dataset.performance = p.performance;
  displayWall();
  window.liveLayer?.();
  b.dataset.separator = p.separator;
  b.style.setProperty("--surface", p.surface);
  b.style.setProperty("--secondary", p.supporting);
  let light = ["white", "japan"].includes(p.theme);
  let channels = p.accent
    .match(/[a-f0-9]{2}/gi)
    ?.map((n) => parseInt(n, 16)) || [255, 255, 255];
  let vars = {
    ink: p.color,
    clockopacity: p.clockOpacity / 100,
    buttons: (light ? "25 30 46" : "255 255 255") + " / " + p.buttonAlpha + "%",
    accent: p.accent,
    contrast:
      channels[0] * 0.299 + channels[1] * 0.587 + channels[2] * 0.114 > 155
        ? "#0B0B0D"
        : "white",
    glass: (light ? "25 30 46" : "255 255 255") + " / " + p.alpha + "%",
    radius: p.shape === "Pill" ? "60px" : "12px",
    size: p.size / 100,
    weight: p.weight,
    clockfont: p.font,
    shift: p.position + "vh",
    shade: p.shade + "%",
  };
  for (let [k, v] of Object.entries(vars)) b.style.setProperty("--" + k, v);
  b.classList.toggle("low", p.low || !p.motion);
  b.classList.toggle("lightUI", light);
  b.classList.toggle("noSeconds", !p.digits);
  $("#clock").className = p.style;
  $("#snow").hidden = p.theme !== "snow" || p.low || !p.motion;
  b.classList.toggle("signature", p.theme === "kaizen");

  placeMini();
}
function pref(k, label, options) {
  let p = S.p,
    change = "setPref('" + k + "',this)";
  if (!options) return check(label, "opt" + k, p[k], change);
  if (options === "color")
    return input(label, "opt" + k, p[k], "color", 'oninput="' + change + '"');
  if (typeof options[0] === "number")
    return input(
      label,
      "opt" + k,
      p[k],
      "range",
      "min=" +
        options[0] +
        " max=" +
        options[1] +
        " step=" +
        (options[2] || 1) +
        ' oninput="' +
        change +
        '"',
    );
  return select(label, "opt" + k, options, p[k], change);
}
function setPref(k, el) {
  S.p[k] =
    el.type === "checkbox"
      ? el.checked
      : el.type === "range"
        ? +el.value
        : el.value;
  if (k.startsWith("island")) {
    if (!isle.hidden) {
      expandIsland();
      positionIsland();
    }
    if (k === "islandRemember" && !el.checked) delete S.islandSpot;
  }
  if (k === "opacity" || k === "floating") {
    if (!isle.hidden) isle.style.setProperty("--visibility", S.p.opacity / 100);
    placeMini();
    clearTimeout(prefDelay);
    prefDelay = setTimeout(flushPrefs, 200);
    return;
  }
  if (k === "browser" && el.checked) {
    if (!window.Notification) {
      S.p.browser = el.checked = false;
      error("Browser notifications unavailable.");
    } else
      Notification.requestPermission().then((x) => {
        if (x !== "granted") {
          S.p.browser = el.checked = false;
          save();
          toast("Browser permission unavailable", "In-app alerts still work.");
        }
      });
  }
  if (k === "motionScene" || k === "videoSpeed") window.liveLayer?.();
  if (k === "performance") {
    S.p.low = S.p.performance === "Performance";
    tunePDF();
  }
  if (k === "rotation") rotationTimer();
  if (k === "playerSide" && window.hubLoaded) positionPlayer();
  if (el.type === "range" || el.type === "color") {
    previewChange();
    return;
  }
  flushPrefs();
  paint();
  editPreview();
  refresh();
}
function resetTheme() {
  if (confirm("Restore the default clock and background?")) {
    for (let k of Object.keys(defaults)) {
      if (k === "low") break;
      S.p[k] = defaults[k];
    }
    choose(defaults.theme);
  }
}
function customize() {
  panel(
    "Appearance",
    pref("style", "Clock style", [
      "Minimal",
      "Flip",
      "Thin",
      "Bold",
      "Circular",
      "Monospace",
    ]) +
      pref("font", "Font", ["Manrope", "Arial", "Georgia", "monospace"]) +
      '<div class="grid2">' +
      pref("color", "Clock color", "color") +
      pref("accent", "Accent", "color") +
      "</div>" +
      pref("timeline", "Milestone timeline") +
      pref("size", "Clock size", [50, 125]) +
      pref("weight", "Weight", [200, 800, 50]) +
      pref("position", "Vertical position", [-10, 10]) +
      pref("digits", "Show seconds") +
      pref("progress", "Countdown progress", ["Bar", "Ring", "None"]) +
      pref("shape", "Buttons", ["Pill", "Rounded"]) +
      pref("alpha", "Interface opacity", [0, 85]) +
      '<div id="crop" title="Drag to position the image"><div></div></div><small>Drag to position the wallpaper</small>' +
      pref("fit", "Display", ["Cover", "Contain", "Fill", "Center", "Custom"]) +
      pref("zoom", "Zoom", [100, 300]) +
      pref("posX", "Horizontal position", [0, 100]) +
      pref("posY", "Vertical position", [0, 100]) +
      pref("clockOpacity", "Clock opacity", [10, 100]) +
      pref("buttonAlpha", "Button opacity", [0, 85]) +
      pref("contrast", "Contrast", [50, 150]) +
      pref("brightness", "Brightness", [0, 150]) +
      pref("shade", "Dark overlay", [0, 90]) +
      pref("blur", "Blur", [0, 30]) +
      pref("saturation", "Saturation", [0, 200]) +
      pref("separator", "Time separator", ["Dots", "Space", "Line"]) +
      pref("surface", "Panel color", "color") +
      pref("supporting", "Supporting text", "color") +
      pref("motion", "Animations") +
      btn("Reset Adjustments", "resetWall()", "rotate-ccw", "wide"),
    "custom",
  );
  dragImage($("#crop"));
  editPreview();
}
function floatOptions() {
  return (
    pref("corner", "Position", [
      "Top right",
      "Top left",
      "Bottom right",
      "Bottom left",
    ]) +
    pref("floating", "Size · small / medium / large", [80, 120, 20]) +
    pref("opacity", "Opacity", [55, 100]) +
    pref("timeOnly", "Time only") +
    pref("dock", "Reserve space above PDF")
  );
}
function notifications() {
  panel(
    "Notifications",
    btn("Notification center", "feature('account','inbox')", "bell", "wide") +
      pref("bell", "Timer completion", sounds) +
      pref("ping", "Checkpoints", sounds) +
      pref("volume", "Volume", [0, 100]) +
      pref("seconds", "Banner duration · 1–30 seconds", [1, 30]) +
      pref("visual", "Visual checkpoint alerts") +
      pref("browser", "Browser notifications") +
      pref("mute", "Silent mode") +
      '<div class="wrap">' +
      btn("Test sound", "unlock();sound(S.p.bell)", "volume-2") +
      btn(
        "Preview notification",
        "unlock();notifyBatch([{p:point('Reading complete',0,'Start writing.'),at:0,count:1}])",
      ) +
      "</div>",
  );
}
function settings() {
  panel(
    "Settings",
    brandAbout() +
      versionLinks() +
      getAppLinks() +
      accountOptions() +
      '<div class="wrap">' +
      btn("Notifications", "notifications()", "bell") +
      btn("Appearance", "customize()", "palette") +
      btn("Focus Island", "islandOptions()", "picture-in-picture-2") +
      btn("My device", "account()", "user-round") +
      btn("Data", "dataPanel()", "database") +
      btn("Toggle zen mode", "focusView()", "moon") +
      "</div>" +
      pref("performance", "Performance mode", [
        "Quality",
        "Balanced",
        "Performance",
      ]) +
      "<small>Balanced is recommended. Select Performance for older laptops or Quality for full effects and higher image resolution.</small>" +
      btn("Startup, sleep & keyboard", "deviceSettings()", "keyboard", "wide"),
    "settings"
  );
}
function deviceSettings(){
 panel("Device preferences",pref("startup", "Startup animation") +
      pref("wake", "Keep screen awake while studying") +
      pref("shortcuts", "Keyboard shortcuts") +
      "<small>Space · play/pause, F · fullscreen, R · reset, M · music, T · themes, C · checkpoints, H · history, P · PDF, L · lap. In PDF use ← → and + − 0.</small>" +
      pref("sleep", "When device sleep is detected", ["Count", "Pause"]) +
      btn(
        "PDF compact timer",
        "panel('PDF compact timer',floatOptions())",
        "timer",
        "wide",
      ) +
      "<small>Sleep detection varies by browser. Timers recover when reopened, but alarms need a running browser.</small>",
  );
}
function dataPanel() {
  panel(
    "Your data",
    (window.analyticsChoice?.(true)||"")+(window.studyControls?.() || "") + "<p>A JSON backup includes study sessions, templates, settings and music links. PDFs and uploaded wallpaper stay on this device.</p>" +
      btn("Export backup", "backup()", "download", "wide") +
      btn("Import backup", "$('#importFile').click()", "upload", "wide") +
      '<input type="file" id="importFile" accept=".json" hidden onchange="restore(this.files[0])">' +
      btn("Clear history", "clearHistory()", "trash-2", "wide") +
      btn("Remove local PDFs", "removePDFs()", "file-x", "wide") +
      btn("Reset preferences", "resetPrefs()", "rotate-ccw", "wide") +
      btn("Reset application", "erase()", "trash-2", "wide"),
  );
}
function backup() {
  exportJSON({ ...S, walls: [], recent: [] }, "kaizen-backup");
}
function validStudyRecord(r){return validate(null,r)}
function validate(data,recordToCheck) {
  const string = (x) => typeof x === "string",
    number = (x) =>
      Number.isFinite(x) && x >= 0 && x <= Number.MAX_SAFE_INTEGER,
    flag = (x) => typeof x === "boolean",
    list = (v, fn) => Array.isArray(v) && v.every(fn);
  const validPref = (k, v) =>
    Object.hasOwn(defaults, k) &&
    typeof v === typeof defaults[k] &&
    (typeof v !== "number" || Number.isFinite(v));
  const validConfig = (c) =>
    [0, 1].includes(c.mode) &&
    number(c.limit) &&
    (!c.mode || c.limit > 0) &&
    number(c.reading) &&
    string(c.name) &&
    string(c.subject) &&
    string(c.notes) &&
    flag(c.exam) &&
    flag(c.strict) &&
    (!c.alerts ||
      Object.entries(c.alerts).every(([k, v]) => validPref(k, v))) &&
    list(
      c.points,
      (p) =>
        number(p.at) &&
        number(p.repeat) &&
        string(p.name) &&
        string(p.id) &&
        flag(p.enabled) &&
        number(p.seconds) &&
        ["Elapsed", "Remaining"].includes(p.basis),
    );
  const validRun = (r) =>
    string(r.id) &&
    number(r.start) &&
    number(r.since ?? 0) &&
    list(
      r.spans,
      (a) =>
        Array.isArray(a) &&
        number(a[0]) &&
        number(a[1]) &&
        a[1] >= a[0] &&
        a[1] - a[0] < 3.16e11,
    ) &&
    list(r.laps, (l) => number(l.at) && number(l.split)) &&
    list(r.events, (e) => number(e.at) && number(e.count) && string(e.name));
  if(recordToCheck)return validConfig(recordToCheck)&&validRun(recordToCheck)&&number(recordToCheck.end)&&!recordToCheck.since;
  return (
    data.version === 2 &&
    validConfig(data.cfg) &&
    (!data.other || validConfig(data.other)) &&
    Object.keys(defaults).every((k) => validPref(k, data.p[k])) &&
    (Object.hasOwn(themesList, data.p.theme) ||
      data.p.theme === "custom" ||
      !!wallItem(data.p.theme)) &&
    list(
      data.log,
      (r) => validConfig(r) && validRun(r) && number(r.end) && !r.since,
    ) &&
    (!data.run || validRun(data.run)) &&
    list(data.templates, validConfig) &&
    list(data.presets, (p) => number(p.n) && string(p.name)) &&
    list(data.favorites, string) &&
    list(data.songs, (s) => string(s.name) && string(s.url) && source(s.url))
  );
}
async function restore(file) {
  if (!file) return;
  try {
    const d = JSON.parse(await file.text(), (k, v) =>
      ["__proto__", "constructor", "prototype"].includes(k) ? undefined : v,
    );
    if (d?.p) upgradeState(d);
    if (d.p.theme.startsWith("wall-") && !wallItem(d.p.theme))
      d.p.theme = "kaizen";
    d.walls = S.walls;
    if (
      !Array.isArray(d.recentMusic) ||
      !d.recentMusic.every((x) => typeof x.name === "string" && source(x.url))
    )
      throw Error();
    if (!validate(d)) throw Error();
    if (
      !confirm(
        "Replace current sessions, preferences and history with this backup?",
      )
    )
      return;
    d.recent = S.recent;
    d.configured = true;
    if (d.run) d.run.personalOnly = true;
    localStorage.setItem(key, JSON.stringify(d));
    localStorage.removeItem(key+".studyPending");
    location.reload();
  } catch {
    error(
      "Cannot import. Choose a valid KAIZEN ∞ backup and check free storage.",
    );
  }
}
async function removePDFs() {
  if (!confirm("Remove every local PDF and saved reading position?")) return;
  if (doc) await closePDF();
  try {
    for (let f of S.recent) await storeFile("delete", f.id);
    S.recent = [];
    save();
    toast("PDFs removed");
  } catch {
    error("Storage unavailable.");
  }
}
function resetPrefs() {
  if (confirm("Restore default preferences?")) {
    S.p = { ...defaults };
    rotationTimer();
    tunePDF();
    save();
    paint();
    refresh();
    dlg.close();
  }
}
async function erase() {
  if (
    !confirm(
      "Reset this browser copy and remove its local PDFs? Export your backup first.",
    )
  )
    return;
  try {
    if (doc) await closePDF();
    for (let f of S.recent) await storeFile("delete", f.id);
    localStorage.removeItem(key);
    localStorage.removeItem(key + ".versions");
    localStorage.removeItem(key + ".draft");
    if (key === "stilltime.v2") localStorage.removeItem("still");
    location.reload();
  } catch {
    error("Could not clear browser storage.");
  }
}
