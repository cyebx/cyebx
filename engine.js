// Durations for the clock and checkpoints are in seconds. Intervals are epoch milliseconds.
// Keep the original storage identifiers to retain local sessions and PDFs.
const uid = () => crypto.randomUUID(),
  clone = structuredClone;
let key = "stilltime.v2";
const defaults = {
  theme: "kaizen",
  islandDelay: "1.5 seconds",
  islandSize: "Medium",
  islandMode: "Time and progress",
  islandDock: true,
  islandHover: true,
  islandTouch: true,
  islandRemember: true,
  islandLock: false,
  islandAlerts: true,
  islandProgress: true,
  islandAuto: true,
  islandExternal: true,
  quietStart: "",
  quietEnd: "",
  motionScene: "Off",
  videoSpeed: "1",
  separator: "Dots",
  supporting: "#a1a1aa",
  surface: "#151519",
  brightness: 100,
  shade: 0,
  blur: 0,
  saturation: 100,
  color: "#f5f5f7",
  accent: "#d4bc92",
  alpha: 12,
  shape: "Pill",
  size: 100,
  font: "Manrope",
  weight: 500,
  position: 0,
  style: "Minimal",
  progress: "Bar",
  digits: true,
  motion: true,
  low: false,
  corner: "Top right",
  floating: 100,
  opacity: 92,
  dock: false,
  next: true,
  shortcuts: true,
  wake: false,
  sleep: "Count",
  bell: "Chime",
  ping: "Bell",
  volume: 45,
  seconds: 5,
  visual: true,
  mute: false,
  browser: false,
  startup: true,
  performance: "Balanced",
  timeline: false,
  timeOnly: false,
  rotation: "Off",
  playerSide: "Left",
  playerView: "Compact",
  contrast: 100,
  fit: "Cover",
  posX: 50,
  posY: 50,
  zoom: 100,
  clockOpacity: 100,
  buttonAlpha: 12,
};
const blank = () => ({
  mode: 0,
  limit: 1500,
  reading: 0,
  name: "",
  subject: "",
  notes: "",
  points: [],
  exam: false,
  strict: false,
});
const point = (name, at, msg = "", basis = "Elapsed") => ({
  id: uid(),
  name,
  at,
  msg,
  basis,
  task: "",
  repeat: 0,
  enabled: true,
  sound: "Default",
  style: "Banner",
  pause: false,
  ack: false,
  seconds: 0,
});
function examples() {
  const paper = [
    point("Reading complete", 900, "Start writing your answers."),
    point("Section A complete", 2700, "Move to Section B."),
    point("Halfway", 5400, "Check your progress."),
    point("Final section", 8100, "Complete your long answers."),
    point("Revision time", 900, "Review your answers.", "Remaining"),
    point("Final check", 300, "Check for unanswered questions.", "Remaining"),
  ];
  return [
    "Three-Hour Sample Paper",
    "15 min reading + 3 h writing",
    "One-Hour Question Practice",
    "Ninety-Minute Deep Study",
    "Two-Hour Revision",
    "Custom Session",
  ].map((name, i) => ({
    ...blank(),
    name,
    mode: 1,
    exam: i < 2,
    limit: [10800, 11700, 3600, 5400, 7200, 1500][i],
    reading: i === 1 ? 900 : 0,
    points:
      i === 0
        ? paper
        : i === 1
          ? paper.map((p, j) => ({ ...p, at: j && j < 4 ? p.at + 900 : p.at }))
          : i === 5
            ? []
            : [
                point("Halfway", [0, 0, 1800, 2700, 3600][i]),
                point("Review", 300, "Check your work.", "Remaining"),
              ],
  }));
}
function fresh() {
  return {
    version: 2,
    p: { ...defaults },
    cfg: blank(),
    run: null,
    log: [],
    presets: [],
    templates: examples(),
    favorites: [],
    songs: [],
    walls: [],
    recentMusic: [],
    recent: [],
    summary: null,
  };
}
function upgradeState(state) {
  state.p = {
    ...defaults,
    performance: state.p.low ? "Performance" : "Balanced",
    buttonAlpha: state.p.alpha,
    ...state.p,
  };
  state.walls ??= [];
  state.recentMusic ??= [];
  return state;
}
function init() {
  let s = fresh();
  try {
    let data = localStorage.getItem(key);
    if (data) {
      const state = JSON.parse(data);
      upgradeState(state);
      return state;
    }
    let old = JSON.parse(localStorage.still || "null");
    if (old) {
      s.p.theme = old.theme;
      s.p.shade = 35;
      s.cfg.mode = old.mode;
      s.cfg.limit = old.limit;
      s.log = old.log.map(({ n, time, mode }) => ({
        ...blank(),
        id: uid(),
        limit: mode ? n : 0,
        mode,
        start: time - n * 1000,
        end: time,
        spans: [[time - n * 1000, time]],
        laps: [],
        events: [],
        complete: true,
        legacy: true,
      }));
      if (old.start || old.elapsed) {
        const t = old.start || Date.now();
        s.run = {
          id: uid(),
          start: t - old.elapsed,
          since: old.start,
          spans: [[t - old.elapsed, t]],
          events: [],
          laps: [],
          pdf: "",
        };
      }
    }
  } catch {
    storageError();
  }
  return s;
}
function storageError() {
  document.querySelector("#warning").hidden = false;
}
let S = init();
function save(localOnly = false) {
  planned = null;
  try {
    localStorage.setItem(key, JSON.stringify(S));
    if (!localOnly) {window.changed?.();window.studyChanged?.()}
  } catch {
    storageError();
  }
}
function storeFile(action, id, data) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("stilltime", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("files");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      let db = req.result,
        t = db.transaction(
          "files",
          action === "get" ? "readonly" : "readwrite",
        ),
        s = t.objectStore("files"),
        q =
          action === "put"
            ? s.put(data, id)
            : action === "clear"
              ? s.clear()
              : s[action](id);
      t.oncomplete = () => {
        db.close();
        resolve(q.result);
      };
      t.onabort = () => {
        db.close();
        reject(t.error);
      };
    };
  });
}
function duration(r) {
  return r.spans.reduce((v, [a, b]) => v + b - a, 0);
}
function elapsed(t = Date.now()) {
  let r = S.run;
  return r
    ? (duration(r) + (r.since ? Math.max(0, t - r.since) : 0)) / 1000
    : 0;
}
function closeSpan(t) {
  let r = S.run;
  if (r?.since) {
    r.spans.push([r.since, Math.max(r.since, t)]);
    r.since = 0;
  }
}
function toggle(t = Date.now()) {
  if (!S.run && S.p.rotation === "New session") rotateWallpaper();
  if (!S.run?.since) {
    wall = Date.now();
    mono = performance.now();
    lastReliable = wall;
  }
  if (!S.run) {
    if(!S.cfg.rest)window.studyEvent?.("study_start",S.cfg.mode);
    S.summary = null;
    S.run = {
      id: uid(),
      start: t,
      since: t,
      spans: [],
      events: [],
      laps: [],
      pdf: pdfName(),
    };
  } else if (S.run.since) closeSpan(t);
  else S.run.since = t;
  save();
}
function dayKey(t) {
  let d = new Date(t);
  return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
}
function perDay(r, now) {
  const days = {};
  for (let [a, b] of [...r.spans, ...(r.since ? [[r.since, now]] : [])]) {
    while (a < b) {
      let d = new Date(a),
        k = dayKey(a),
        z = Math.min(b, d.setHours(24, 0, 0, 0));
      days[k] = (days[k] || 0) + z - a;
      a = z;
    }
  }
  return days;
}
function trigger(p, c = S.cfg) {
  return p.basis === "Remaining" ? c.limit - p.at : p.at;
}
function due(p) {
  let list = S.run?.events || [],
    last = list.findLast((e) => e.id === p.id);
  return last ? (p.repeat ? last.at + p.repeat : Infinity) : trigger(p);
}
let planned = null;
function schedule() {
  if (
    planned &&
    planned.points === S.cfg.points &&
    planned.run === S.run &&
    planned.limit === S.cfg.limit &&
    planned.events === S.run?.events.length
  )
    return planned.sorted;
  const sorted = orderSchedule();
  planned = {
    points: S.cfg.points,
    run: S.run,
    limit: S.cfg.limit,
    events: S.run?.events.length,
    sorted,
  };
  return sorted;
}
function orderSchedule() {
  return S.cfg.points
    .filter(
      (p) =>
        p.enabled &&
        Number.isFinite(due(p)) &&
        (!S.cfg.mode || due(p) <= S.cfg.limit),
    )
    .sort((a, b) => due(a) - due(b));
}
function finish(complete, t = Date.now()) {
  closeSpan(t);
  let r = { ...clone(S.cfg), ...S.run, end: t, complete };
  if (!r.rest) {S.log.unshift(r);window.studyEvent?.(complete?"study_complete":"study_saved",r.mode);}
  else (S.rests ??= []).unshift(r);
  S.run = null;
  S.summary = r.rest ? null : r.id;
  save();
  return r;
}
// Reconcile all due events in one pass. A requested pause stops at the first pause boundary.
function reconcile(now) {
  let r = S.run,
    c = S.cfg;
  if (!r?.since || remote) return;
  const available = elapsed(now),
    target = Math.min(available, c.mode ? c.limit : Infinity);
  let pending = schedule().filter((p) => due(p) <= target);
  const stop = pending.find((p) => p.pause),
    end = stop ? Math.max(duration(r) / 1000, due(stop)) : target;
  let batch = [];
  for (const p of pending) {
    let at = due(p);
    if (at > end) continue;
    let count = p.repeat ? 1 + Math.floor((end - at) / p.repeat) : 1;
    r.events.push({
      id: p.id,
      name: p.name,
      at: at + (count - 1) * p.repeat,
      count,
    });
    batch.push({ p, count, at });
  }
  let time = Math.max(r.since, Math.round(now - (available - end) * 1000));
  if (c.mode && end >= c.limit) {
    let record = finish(true, time);
    onComplete(record);
    return;
  }
  if (stop) closeSpan(time);
  if (batch.length) {
    save();
    notifyBatch(batch);
    refresh();
  }
}
function recoverTime() {
  save();
  refresh();
  panel(
    "Check session time",
    "<p>The device clock moved backwards. KAIZEN ∞ paused at the last reliable time of " +
      fmt(elapsed()) +
      ".</p>" +
      btn("Resume from here", "dlg.close();play()", "play", "wide primary") +
      btn("Keep paused", "dlg.close()", "", "wide"),
  );
}
let wall = Date.now(),
  mono = performance.now(),
  lastReliable = wall;
function tick() {
  const n = Date.now(),
    m = performance.now(),
    delta = n - wall - (m - mono);
  let now = wall + (m - mono);
  if (Math.abs(delta) > 1500) {
    let last = Math.max(S.run?.since || 0, lastReliable);
    wall = n;
    mono = m;
    now = n;
    if (S.run?.since && (delta < 0 || S.p.sleep === "Pause")) {
      if (delta < 0) {
        closeSpan(last);
        recoverTime();
      } else {
        closeSpan(Math.max(last, S.run.since));
        save();
        refresh();
        toast("Sleep detected", "Session paused. Resume when ready.", 0);
      }
    }
  }
  lastReliable = Math.round(now);
  reconcile(Math.round(now));
  updateClock(Math.round(now));
}
