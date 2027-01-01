// All screens use the same native modal, including the navigation drawer.
let entered = false,
  user = {},
  dirty = false,
  openerControl,
  dismissTimer,
  pointerStart,
  closing = false,
  promptInstall,
  remote = false;
const modules = new Map();
async function feature(file, method, ...args) {
  if (file === "social" && !user.id) return account();
  try {
    if (!modules.has(file)) modules.set(file, lazyScript(file + ".js"));
    await modules.get(file);
    if (method) return await window[method](...args);
  } catch (e) {
    modules.delete(file);
    failUI(e);
  }
}
function failUI(e) {
  if (dlg.open && $("#error")) error(e.message);
  else toast("KAIZEN ∞", e.message);
}
function panelStart(kind) {
  if (typeof quizTimeout !== "undefined" && kind !== "quiz")
    clearTimeout(quizTimeout);
  if (!dlg.open) openerControl = document.activeElement;
  dirty = false;
  closing = false;
  clearTimeout(dismissTimer);
  dlg.classList.remove("leaving");
}
function dismiss() {
  if (!entered || panelKind === "setup" || closing) return;
  if (dirty && !confirm("Discard unsaved edits?")) return;
  closing = true;
  dlg.classList.add("leaving");
  dismissTimer = setTimeout(
    () => {
      dlg.close();
      dlg.classList.remove("leaving");
      closing = false;
      openerControl?.focus?.({ preventScroll: true });
    },
    S.p.low || matchMedia("(prefers-reduced-motion:reduce)").matches ? 0 : 165,
  );
}
dlg.addEventListener("cancel", (e) => {
  e.preventDefault();
  if(dlg.querySelector(".loginBox") && !entered){if(!authWorking)workspaceWelcome();return;}
  dismiss();
});
dlg.addEventListener("input", (e) => {
  if (
    (!e.target.closest(".loginBox")) && (e.target.closest("form") ||
      e.target.matches("#postBody,#memberGoal,#memberShare,#memberMuted")) &&
    !e.target.matches("[data-autosave]")
  )
    dirty = true;
});
function outside(el, e) {
  let b = el.getBoundingClientRect();
  return (
    e.clientX < b.left ||
    e.clientX > b.right ||
    e.clientY < b.top ||
    e.clientY > b.bottom
  );
}
document.addEventListener(
  "pointerdown",
  (e) => {
    pointerStart = null;
    if (e.button !== 0 || !e.isPrimary) return;
    let target = dlg.open
      ? dlg
      : window.hubLoaded && !player.hidden && musicView === "Expanded"
        ? player
        : null;
    if (target && outside(target, e))
      pointerStart = { target, x: e.clientX, y: e.clientY, id: e.pointerId };
  },
  true,
);
document.addEventListener(
  "pointermove",
  (e) => {
    let p = pointerStart;
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 7)
      pointerStart = null;
  },
  { passive: true, capture: true },
);
document.addEventListener("pointercancel", () => (pointerStart = null), true);
document.addEventListener(
  "click",
  (e) => {
    let p = pointerStart;
    pointerStart = null;
    if (
      !p ||
      !e.detail ||
      !outside(p.target, e) ||
      Math.hypot(e.clientX - p.x, e.clientY - p.y) > 7
    )
      return;
    e.stopImmediatePropagation();
    e.preventDefault();
    if (p.target === dlg) dismiss();
    else if (!dlg.open) {
      minimize();
      $("#music").focus();
    }
  },
  true,
);
const pills = (html) => '<div class="wrap">' + html + "</div>",
  grid = (html) => '<div class="grid2">' + html + "</div>",
  caption = (str) => "<small>" + esc(str) + "</small>",
  section = (str) => "<h3>" + esc(str) + "</h3>",
  memo = (label, id, v = "") =>
    "<label>" +
    esc(label) +
    '<textarea id="' +
    id +
    '">' +
    esc(v) +
    "</textarea></label>",
  csv = (s) => [
    ...new Set(
      s
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  ],
  subjectList = () =>
    '<datalist id="subjects">' +
    (S.subjects || [])
      .filter((x) => !x.archive)
      .map((x) => "<option>" + esc(x.name) + "</option>")
      .join("") +
    "</datalist>",
  subjectField = (v) =>
    input("Subject", "subj", v || "", "text", "list=subjects") + subjectList();
function net(label = "") {
  let el = $("#net");
  el.hidden = !label;
  el.textContent = label;
}
function quiet() {
  let p = S.p,
    t = new Date().toTimeString().slice(0, 5);
  return (
    p.quietStart &&
    p.quietEnd &&
    (p.quietStart > p.quietEnd
      ? t >= p.quietStart || t < p.quietEnd
      : t >= p.quietStart && t < p.quietEnd)
  );
}
function recordNotice(title, body) {
  (S.inbox ??= []).unshift({ title, body, t: Date.now() });
  S.inbox.length = Math.min(60, S.inbox.length);
  save();
}
function remoteLock() {
  if (remote)
    toast(
      "Another device controls this timer",
      "Transfer control in Profile & devices.",
    );
  return remote;
}
const localStudyKey = "kaizen.3.guest";
function currentStudy(){
  try { return JSON.parse(localStorage.getItem(localStudyKey)||"null"); }
  catch { return null; }
}
function prepareWorkspace(storageKey) {
  key = storageKey;
  const saved = localStorage.getItem(key);
  S = upgradeState(saved ? JSON.parse(saved) : fresh());
  for (const name of [
    "subjects",
    "tasks",
    "goals",
    "habits",
    "cards",
    "quizzes",
    "notes3",
    "chapters",
    "exams",
    "results",
    "measures",
    "inbox",
    "rests",
    "looks",
    "mixes",
  ])
    S[name] ??= [];
  return !!saved;
}
function startGuest(suggest=true) {
  if (entered) return;
  localStorage.removeItem(loginHint);
  user = { guest: true, profile: { name: "Guest" } };
  if (!prepareWorkspace(localStudyKey)) S.p.theme = "dusk";
  S.daily ??= 60;
  S.configured = true;
  net();
  dlg.removeAttribute("aria-label");
  enter();
  if (suggest) installSuggestion();
}
function startApp() {
  const url = new URL(location.href);
  const entry = url.searchParams.get("entry");
  if (entry) {
    url.searchParams.delete("entry");
    history.replaceState(null, "", url);
  }
  if (entry!=="menu" && hasConfig() && localStorage.getItem(loginHint)==="1") return restoreAccount();
  const study=currentStudy();
  if (study?.run || study?.summary) return startGuest(false);

  if (entry!=="menu" && entry!=="out" && (installedHere() || url.searchParams.has("code"))) return startGuest(false);
  paint();
  workspaceWelcome();
}
function enter() {
  entered = true;
  // The header first becomes visible here after choosing an entry option.
  if (dlg.open && canReveal(S) && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.body.classList.add("enteringWorkspace");
    const credit = wordmark.querySelector(".creator");
    credit?.addEventListener("animationend", () => {
      document.body.classList.remove("enteringWorkspace");
    }, {once: true});
  }
  dlg.close();
  document.body.classList.remove("gated");
  $("#bottom").innerHTML = [
    ["Home", "explore()", "house"],
    ["Planner", "feature('learn','planner')", "calendar-days"],
    ["Study", "studyMenu()", "timer"],
    ["Progress", "feature('stats','dashboard')", "chart-no-axes-combined"],
    ["Device", "account()", "monitor"],
  ]
    .map((a) => btn(...a))
    .join("");
  boot();
  if (S.p.motionScene !== "Off") feature("studio", "liveLayer");
  if (S.tasks.length || S.habits.length || S.exams.length)
    feature("learn", "planReminders");
}
function account() {
  feature("account", "profileView");
}
function explore() {
  const groups = [
    [
      "Workspace",
      "timer",
      ["Study modes", "studyMenu()"],
      ["PDF library", "pdfPanel()"],
      ["Mock exam", "exam()"],
      ["Focus Island", "islandOptions()"],
    ],
    [
      "Progress",
      "chart-no-axes-combined",
      ["Dashboard", "stats.dashboard"],
      ["History", "historyPanel()"],
      ["Analytics & insights", "stats.insights"],
      ["Study streak", "stats.heatmap"],
      ["Goals & habits", "learn.goals"],
      ["Kaizen Garden", "stats.garden"],
    ],
    [
      "Planning",
      "calendar-days",
      ["Today & calendar", "learn.planner"],
      ["Subjects & backlog", "learn.syllabus"],
      ["Exam countdown", "learn.exams"],
    ],
    [
      "Learning",
      "book-open",
      ["Notes & revision", "study.notesUI"],
      ["Flashcards", "study.decks"],
      ["Quizzes", "study.quizUI"],
    ],
    [
      "Personalization",
      "palette",
      ["Studio", "studio.studio"],
      ["Wallpapers", "themes()"],
      ["Music Hub", "dlg.close();music()"],
      ["Ambient mixer", "studio.ambient"],
      ["Notion widget", "studio.widget"],
    ],
    [
      "My device",
      "circle-user-round",
      ["Storage & downloads", "account()"],
      ["Notifications", "account.inbox"],
      ["Settings", "settings()"],
      ["Data", "dataPanel()"],
      ["Help & install", "helpUI()"],
    ],
  ];
  panel(
    "Explore",
    groups
      .map(
        ([title, s, ...list]) =>
          "<details " +
          (title === "Workspace" ? "open" : "") +
          "><summary>" +
          icon(s) +
          title +
          "</summary>" +
          list
            .map(([l, v]) =>
              btn(
                l,
                v.includes(".") && !v.includes("(")
                  ? "feature('" + v.split(".").join("','") + "')"
                  : v,
              ),
            )
            .join("") +
          "</details>",
      )
      .join(""),
    "drawer",
  );
}
function studyMenu() {
  panel(
    "Study modes",
    grid(
      [
        ["Stopwatch", "dlg.close();mode(0)", "timer"],
        ["Timer", "dlg.close();mode(1)", "hourglass"],
        ["Pomodoro", "feature('learn','pomodoro')", "coffee"],
        ["Mock exam", "exam()", "graduation-cap"],
        ["Clock", "timeView(false)", "clock"],
        ["Flip clock", "timeView(true)", "panels-top-left"],
        ["Reading", "presetStudy('Reading',0)", "book-open"],
        ["Deep focus", "presetStudy('Deep focus',5400)", "moon"],
        ["PDF study", "openPDF();if(reading)dlg.close()", "file-text"],
        ["Focus Island", "dlg.close();floatTimer()", "picture-in-picture-2"],
        ["Checkpoints", "points()", "flag"],
      ]
        .map((x) => btn(...x))
        .join(""),
    ),
  );
}
function timeView(flip) {
  dlg.close();
  switchTo(() => {
    S.cfg = { ...blank(), wallClock: true, flip };
    paint();
  });
}
function presetStudy(name, limit, subject = "", task = "") {
  dlg.close();
  switchTo(() => {
    S.cfg = {
      ...blank(),
      mode: limit ? 1 : 0,
      name,
      limit: limit || 1500,
      subject,
      task,
    };
    toggle();
  });
}
function editDigits(e) {
  if (!S.run && !S.cfg.wallClock && S.cfg.mode && e.target.closest("#clock"))
    durationPanel();
}
function extraClock() {
  window.liveLayer?.();
  if (remote) {
    renderIfChanged(
      "#controls",
      btn(
        "Transfer control here",
        "takeControl()",
        "monitor-smartphone",
        "primary",
      ),
    );
    icons();
  }
  let c = S.cfg,
    wall = c.wallClock,
    el = $("#sessionLine");
  $("#clock").className = wall ? (c.flip ? "Flip" : "Minimal") : S.p.style;
  $("#clock").style.cursor = !S.run && c.mode ? "pointer" : "";
  if (wall) {
    renderIfChanged("#controls", btn("Study modes", "studyMenu()", "timer"));
    icons();
  }
  let exam = S.exams?.find((x) => x.pin);
  let line = c.pomo
    ? (c.rest ? "Break" : "Focus") +
      "  ·  " +
      c.pomo.index +
      " / " +
      c.pomo.cycles +
      "  ·  " +
      short(c.pomo.total) +
      " focused"
    : c.room
      ? "Shared session"
      : exam
        ? exam.name +
          " · " +
          Math.max(
            0,
            Math.ceil((new Date(exam.when) - Date.now()) / 86400000),
          ) +
          " days left"
        : "";
  el.textContent = line;
  el.hidden = !line;
  if (c.shared && S.run && !remote) {
    renderIfChanged(
      "#controls",
      btn(
        "Room · " + (c.rest ? "Break" : "Focus"),
        "feature('social','openSpace',S.cfg.room)",
        "users",
      ) + btn("Finish", "endPrompt()", "square-check-big"),
    );
    icons();
  } else if (c.rest) {
    renderIfChanged(
      "#controls",
      btn(S.run?.since ? "Pause" : "Resume", "play()") +
        btn("Skip break", "nextInterval()", "skip-forward", "primary") +
        btn("+1 min", "S.cfg.limit+=60;save();refresh()"),
    );
    icons();
  }
}
function intervalDone(r) {
  if (!r.rest && r.end)
    recordNotice(
      r.complete ? "Session complete" : "Session saved",
      r.name + " · " + fmt(duration(r) / 1000),
    );
  if (window.onStudyEnd) onStudyEnd(r);
  if (r.shared && r.rest) {
    S.cfg = blank();
    save();
    refresh();
    return true;
  }
  if (r.shared) {
    S.cfg = blank();
    S.summary = null;
    save();
    refresh();
    toast("Room focus saved", fmt(duration(r) / 1000));
    return true;
  }
  if (!r.pomo || (!r.complete && !r.rest)) return false;
  const p = r.pomo;
  if (!r.rest) {
    p.total += duration(r) / 1000;
    if (p.index >= p.cycles) {
      S.cfg = { ...blank(), subject: r.subject };
      save();
      return false;
    }
  } else p.index++;
  const rest = !r.rest;
  S.cfg = {
    ...blank(),
    pomo: p,
    mode: 1,
    rest,
    name: rest ? "Rest" : "Pomodoro",
    subject: r.subject,
    task: r.task,
    points: rest ? [] : p.points,
    limit: rest ? (p.index % p.every ? p.short : p.long) : p.focus,
  };
  S.summary = null;
  save();
  if (p.sound) sound(S.p.bell);
  if (p.visual)
    toast(rest ? "Take a break" : "Focus · " + p.index, fmt(S.cfg.limit));
  if (rest ? p.autoBreak : p.autoFocus) toggle(r.end);
  refresh();
  if (S.run?.since && elapsed() >= S.cfg.limit) setTimeout(tick, 0);
  return true;
}
function nextInterval() {
  if (!S.run) toggle();
  intervalDone(finish(false));
}
function helpUI() {
  panel(
    "Help & install",
    brandAbout() +
      "<p>Use Explore to plan and review your work. Press Space to start or pause. Open a PDF with P. Choose the small window icon for Focus Island.</p><p>Chrome or Brave desktop and Android · choose Install app in the browser menu. On iOS use Safari → Share → Add to Home Screen. Keep the same site and browser to retain local files.</p>" +
      getAppLinks() +
      btn("Settings", "settings()", "settings-2", "wide"),
  );
}
addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  promptInstall = e;
});
addEventListener("offline", () => net("Offline · local only"));
addEventListener("online", () => {
  net();
  window.syncNow?.();
});
