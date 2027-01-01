let compact = false,
  lastWake,
  hiddenTimer,
  totalCache = {},
  cacheLog;
const actions = () =>
  tool("Checkpoints", "points()", "flag") +
  tool("Themes", "themes()", "image") +
  tool("History", "historyPanel()", "history") +
  tool("Settings", "settings()", "settings-2") +
  tool("Fullscreen", "full()", "maximize");
function refresh() {
  if (dismissLaunch && !canReveal(S)) dismissLaunch();
  let c = S.cfg,
    r = S.run,
    p = S.p,
    strict = r && c.strict,
    playing = r?.since,
    action = playing ? "Pause" : r ? "Resume" : "Start",
    symbol = playing ? "pause" : "play";
  renderIfChanged(
    "#tools",
    tool("Session details", "details()", "notebook-pen") + actions(),
  );
  $("#watch").classList.toggle("active", !c.mode && !c.wallClock);
  $("#count").classList.toggle("active", !!c.mode);
  renderIfChanged(
    "#study",
    btn(pdfName() ? "Return to PDF" : "Open PDF", "openPDF()", "file-text") +
      (!r ? btn("Mock exam", "exam()", "graduation-cap") : "") +
      tool("Focus Island", "floatTimer()", "picture-in-picture-2"),
  );
  $("#music").hidden = !!strict;
  renderIfChanged(
    "#controls",
    (r && !c.mode ? tool("Record lap", "lap()", "flag") : "") +
      btn(action, "play()", symbol, "primary") +
      (r ? btn("Finish", "endPrompt()", "square-check-big") : "") +
      tool("Reset", "resetClock()", "rotate-ccw"),
  );
  renderIfChanged(
    "#meta",
    (r && !playing ? "<strong>Paused</strong>" : "") +
      (c.name ? btn(c.name, "details()", "notebook-pen") : "") +
      (c.mode && !strict
        ? btn(r ? "Adjust time" : "Set duration", "durationPanel()", "pencil")
        : "") +
      (r && !c.mode ? btn("Laps · " + r.laps.length, "laps()") : "") +
      "",
  );
  let mini = $("#mini");
  mini.hidden = !reading && !compact;
  $("#workspace").hidden = reading || compact;
  $("#reader").hidden = !reading;
  renderIfChanged(
    "#mini",
    '<div class="row"><button class="display" title="Expand clock" onclick="expandClock()"><strong></strong><small>' +
      (playing ? "Running" : r ? "Paused" : c.mode ? "Timer" : "Stopwatch") +
      "</small></button>" +
      tool(action, "play()", symbol) +
      tool("Expand timer", "expandClock()", "expand") +
      '</div><button id="miniNext" onclick="points()"></button>',
  );
  placeMini();
  document.body.classList.toggle("strict", !!strict);
  if (strict) {
    $("#player").hidden = true;
    if (window.hubLoaded) closeMusic();
    document.body.removeAttribute("data-player");
    document.body.classList.remove("sideOpen");
  }
  $("#bar").hidden = !c.mode || p.progress === "None";
  $("#face").classList.toggle(
    "ring",
    p.style === "Circular" || (p.progress === "Ring" && !!c.mode),
  );
  $("#bar").hidden ||= p.progress !== "Bar" || p.style === "Circular";
  renderMarkers();
  updateClock(Date.now());
  extraClock();
  armClock();
  wake();
}
function play() {
  if (remoteLock()) return;
  if (S.run && S.cfg.shared) {
    toast(
      "Shared timer",
      "The room advances together. Finish to leave this interval.",
    );
    return;
  }
  if (S.cfg.wallClock) {
    mode(0);
    return;
  }
  unlock();
  if (S.run?.since) {
    reconcile(Date.now());
    if (!S.run?.since) return;
  }
  toggle();
  refresh();
  $("#live").textContent = S.run.since ? "Session running" : "Session paused";
}
function switchTo(fn, restart = false) {
  if (remoteLock()) return;
  if (!S.run) {
    fn();
    save();
    refresh();
    return;
  }
  panel(
    restart ? "Restart session?" : "End current session?",
    "<p>Choose what happens to your current study time.</p>" +
      btn("Save and continue", "settle(true)", "check", "wide primary") +
      btn("Discard and continue", "settle(false)", "", "wide") +
      btn("Cancel", "dlg.close()", "", "wide"),
  );
  window.settle = (keep) => {
    if (keep) finish(false);
    else S.run = null;
    S.summary = null;
    dlg.close();
    fn();
    save();
    refresh();
  };
}
function mode(m) {
  if (S.cfg.wallClock || S.cfg.pomo || S.cfg.room || S.cfg.mode !== m)
    switchTo(() => {
      let previous = S.cfg;
      S.cfg =
        S.other?.mode === m &&
        !S.other.wallClock &&
        !S.other.pomo &&
        !S.other.room
          ? S.other
          : {
              ...blank(),
              mode: m,
              limit: previous.limit,
              name: previous.exam ? "" : previous.name,
              subject: previous.subject,
            };
      S.other = previous;
    });
}
function resetClock() {
  if (S.run) switchTo(() => {});
  else if (S.cfg.mode) durationPanel();
  else toast("Clock reset", "Ready to start.");
}
function endPrompt() {
  if (remoteLock()) return;
  if (S.cfg.rest && S.cfg.pomo) return nextInterval();
  if (!S.run) return;
  panel(
    "Finish session?",
    "<p>Save your active study time to history.</p>" +
      btn("Finish and save", "manualFinish()", "check", "wide primary") +
      btn("Keep studying", "dlg.close()", "", "wide"),
    "finish",
  );
}
function manualFinish() {
  if (remoteLock()) return;
  if (!S.run) return;
  reconcile(Date.now());
  if (!S.run) return;
  if (S.cfg.shared) window.followRoom?.(0);
  let r = finish(!S.cfg.mode);
  if (intervalDone(r)) return;
  refresh();
  if (!dlg.open || panelKind === "finish") summary(r, true);
  else toast("Session saved", fmt(duration(r) / 1000));
}
function onComplete(r) {
  if (intervalDone(r)) return;
  refresh();
  if (!dlg.open || panelKind === "finish") summary(r, true);
  else toast("Session saved", fmt(duration(r) / 1000));
  sound(S.p.bell);
  desktop("Time’s up", r.name || "Session saved");
  $("#live").textContent = "Timer completed. Session saved.";
}
function small() {
  compact = true;
  refresh();
}
function expandClock() {
  remember();
  compact = false;
  reading = false;
  refresh();
  matchWordmark();
}
function placeMini() {
  let m = $("#mini"),
    p = S.p;
  m.className = p.corner.toLowerCase();
  m.classList.toggle("timeOnly", p.timeOnly);
  m.style.setProperty("--mini", p.floating + "%");
  m.style.setProperty("--opacity", p.opacity + "%");
  $("#reader").classList.toggle("dock", p.dock);
}
async function full() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.fullscreenEnabled)
      await document.documentElement.requestFullscreen();
    else document.body.classList.toggle("zen");
  } catch {
    document.body.classList.toggle("zen");
  }
  reveal();
}
function focusView() {
  dlg.close();
  document.body.classList.toggle("zen");
  reveal();
}
function reveal() {
  if (
    !document.body.classList.contains("zen") &&
    !document.body.classList.contains("idle")
  )
    return;
  document.body.classList.remove("idle");
  clearTimeout(hiddenTimer);
  if (document.body.classList.contains("zen"))
    hiddenTimer = setTimeout(() => document.body.classList.add("idle"), 2800);
}
document.onfullscreenchange = () => {
  document.body.classList.toggle("zen", !!document.fullscreenElement);
  reveal();
};
document.addEventListener("pointermove", reveal);
document.addEventListener("pointerdown", reveal);
async function wake() {
  if (!S.p.wake || !S.run?.since || document.hidden) {
    lastWake?.release();
    lastWake = null;
    return;
  }
  if (!lastWake || lastWake.released)
    try {
      lastWake = await navigator.wakeLock.request("screen");
    } catch {
      toast("Screen lock unavailable", "Your device may dim the screen.");
    }
}
document.addEventListener("keydown", (e) => {
  reveal();
  if (!entered) return;
  if (e.key === "Escape" && !dlg.open) {
    if (!isle.hidden) {
      closeIsland();
      return;
    }
    if (!$("#player").hidden) minimize();
    else if (compact) expandClock();
    else document.body.classList.remove("zen");
    return;
  }
  if (
    !S.p.shortcuts ||
    dlg.open ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.target.closest("input,textarea,select,audio,[contenteditable=true]") ||
    e.repeat
  )
    return;
  if (
    e.key === " " &&
    e.target.closest("button,a") &&
    e.target.matches(":focus-visible")
  )
    return;
  const fn = {
    " ": play,
    f: full,
    r: resetClock,
    m: music,
    t: themes,
    c: points,
    p: pdfPanel,
    h: historyPanel,
    l: lap,
    ...(reading
      ? {
          arrowright: () => pageBy(1),
          arrowleft: () => pageBy(-1),
          "+": () => zoomBy(1),
          "=": () => zoomBy(1),
          "-": () => zoomBy(-1),
          0: () => scalePDF(1),
        }
      : {}),
  }[e.key.toLowerCase()];
  if (fn) {
    e.preventDefault();
    fn();
  }
});
function boot() {
  icons();
  rotationTimer();

  if (
    (S.hasLegacy || key === "stilltime.v2") && !S.walls.some((w) => w.id === "custom") &&
    (S.p.theme === "custom" || window.indexedDB)
  )
    storeFile("get", "custom")
      .then((f) => {
        if (f) {
          S.walls.push({ id: "custom", name: "My original wallpaper" });
          save();
        }
      })
      .catch(() => {});

  paint();
  refresh();
  if (S.run?.since > Date.now() + 1000) {
    S.run.since = 0;
    recoverTime();
  }
  if (S.summary) {
    let r = S.log.find((a) => a.id === S.summary);
    if (r && !S.run) summary(r, true);
  }
  save();
  tick();
}
window.addEventListener("storage", (e) => {
  if (entered && e.key === key && e.newValue) {
    S = upgradeState(JSON.parse(e.newValue));
    window.rememberRun?.();
    paint();
    refresh();
  }
});
document.onvisibilitychange = () => {
  if (!entered) return;
  tick();
  extraClock();
  armClock();
  wake();
  remember();
};
window.addEventListener("pagehide", () => remember());
launchApp();
// Drag the time itself, leaving pause and expand as separate keyboard controls.
let drag = null;
$("#mini").addEventListener("pointerdown", (e) => {
  if (!e.target.closest(".display") || (reading && S.p.dock)) return;
  drag = {
    x: e.clientX,
    y: e.clientY,
    active: false,
    rect: $("#mini").getBoundingClientRect(),
  };
  const bounds = $(reading ? "#reader" : "#workspace").getBoundingClientRect();
  Object.assign(drag, {
    minX: bounds.width ? bounds.left : 0,
    maxX: bounds.width ? bounds.right : innerWidth,
    minY: reading ? $("#toolbar").getBoundingClientRect().bottom : 0,
    maxY: bounds.height ? bounds.bottom : innerHeight,
  });
  e.target.setPointerCapture(e.pointerId);
});
$("#mini").addEventListener("pointermove", (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (Math.abs(dx) + Math.abs(dy) > 7) drag.active = true;
  if (drag.active) {
    let { left, right, top, bottom } = drag.rect;
    let x = Math.min(drag.maxX - right, Math.max(drag.minX - left, dx)),
      y = Math.min(drag.maxY - bottom, Math.max(drag.minY - top, dy));
    $("#mini").style.transform = "translate(" + x + "px," + y + "px)";
  }
});
$("#mini").addEventListener("pointerup", (e) => {
  if (drag?.active) {
    S.p.corner =
      (e.clientY < (drag.minY + drag.maxY) / 2 ? "Top" : "Bottom") +
      (e.clientX < (drag.minX + drag.maxX) / 2 ? " left" : " right");
    save();
    placeMini();
    $("#mini").addEventListener(
      "click",
      (event) => event.stopImmediatePropagation(),
      { capture: true, once: true },
    );
  }
  $("#mini").style.transform = "";
  drag = null;
});
$("#mini").onpointercancel = () => {
  drag = null;
  $("#mini").style.transform = "";
};
if ("serviceWorker" in navigator)
  window.addEventListener(
    "load",
    () => {
      navigator.serviceWorker.register("./assets-worker.js", {updateViaCache:"none"}).catch(() => {});
    },
    { once: true },
  );
