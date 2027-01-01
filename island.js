// A second view on updateClock. Browser chrome owns the external window.
let floating = null,
  isle = $("#island"),
  idleIsland,
  gesture,
  spot,
  noticeEnd,
  collapseAt = 0;
const islandCSS = `
#island{position:fixed;z-index:18;box-sizing:border-box;background:#141418f7;color:#f5f5f7;border:1px solid #d4bc9254;border-radius:24px;padding:12px 14px 15px;box-shadow:0 6px 26px #0003;overflow:hidden;max-width:calc(100vw - 8px);user-select:none;opacity:var(--visibility,1);transition:opacity .17s,transform .17s;font:600 var(--digit,30px) Manrope,Arial,sans-serif;width:min(268px,calc(100vw - 8px));text-align:center}
#island[hidden]{display:none}
#island .readout{cursor:grab;touch-action:none;padding:0 2px 5px;letter-spacing:.02em;font-variant-numeric:tabular-nums}
#island .readout:active{cursor:grabbing}
#island .status,#island .upcoming{font-size:12px;color:#d4bc92;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#island .status{display:flex;gap:6px;align-items:center;justify-content:center;margin-bottom:4px}
#island .status:before{content:'';border-radius:50%;background:currentColor;width:6px;height:6px}
#island .isbuttons{display:flex;gap:5px;margin-top:9px;justify-content:center}
#island button{background:#ffffff10;border-radius:20px;border:none;color:inherit;width:38px;height:36px;min-height:36px;padding:0;display:grid;place-content:center;cursor:pointer}
#island button:hover,#island button:first-child{background:#d4bc92;color:#111}
#island svg{width:17px;height:17px;stroke-width:1.8}
#island .track{position:absolute;bottom:0;left:0;height:3px;background:#d4bc92;width:100%;transform-origin:0 50%;transform:scaleX(var(--done))}
#island.compact .isbuttons,#island.compact .status,#island.compact:not(.checkpoint) .upcoming,#island.edge>*{display:none}
#island.compact{width:6.2em;background:#101014de;padding:6px 12px;border-radius:32px}
#island.compact .readout{padding:0}
#island.edge{width:72px;height:19px;padding:0;cursor:pointer;display:grid;place-content:center;touch-action:none}
#island.edge.vertical{width:19px;height:72px}
#island.edge:before{content:'';width:38px;height:3px;border-radius:5px;background:#d4bc92}
#island.edge.vertical:before{width:3px;height:38px}
#island.dragging{transition:none}
`;
document.head.insertAdjacentHTML(
  "beforeend",
  "<style>" + islandCSS + "</style>",
);
function islandOptions() {
  panel(
    "Focus Island",
    caption(
      "Use the browser’s floating window when available. Drag the time inside KAIZEN to dock. On touch, hold first.",
    ) +
      pills(
        btn("Float here", "dlg.close();floatTimer(true)", "panel-top") +
          btn(
            "Minimize",
            "dlg.close();floatTimer()",
            "picture-in-picture-2",
            "primary",
          ),
      ) +
      pref("islandExternal", "Prefer desktop Picture-in-Picture") +
      grid(
        pref("islandDelay", "Auto-hide", [
          "1 second",
          "1.5 seconds",
          "2 seconds",
          "3 seconds",
          "5 seconds",
          "Never",
        ]) +
          pref("islandSize", "Size", [
            "Extra small",
            "Small",
            "Medium",
            "Large",
          ]),
      ) +
      pref("opacity", "Opacity · 30–100%", [30, 100]) +
      pref("islandMode", "Display", [
        "Time only",
        "Time and progress",
        "Time and checkpoint",
        "Full controls",
        "Always expanded",
      ]) +
      pref("islandAuto", "Auto-collapse") +
      pref("islandDock", "Edge docking") +
      pref("islandHover", "Expand on hover") +
      pref("islandTouch", "Expand on tap") +
      pref("islandRemember", "Remember position") +
      pref("islandLock", "Lock position") +
      pref("islandAlerts", "Checkpoint alerts") +
      pref("islandProgress", "Show progress") +
      btn(
        "Restore default position",
        "spot=S.islandSpot=null;save();positionIsland()",
        "rotate-ccw",
        "wide",
      ),
  );
}
function positionIsland() {
  if (floating || isle.hidden) return;
  let v = spot || { x: 1, y: 0 },
    pad = 8,
    top = reading ? $("#toolbar").offsetHeight + 5 : pad;
  let maxX = innerWidth - isle.offsetWidth - pad,
    maxY = innerHeight - isle.offsetHeight - (innerWidth <= 730 ? 82 : 12);
  let edge = isle.classList.contains("edge");
  let x = Math.min(maxX, Math.max(pad, v.x * maxX)),
    y = Math.min(maxY, Math.max(top, v.y * maxY));
  if (edge) {
    if (v.edge === "left") x = 0;
    if (v.edge === "right") x = maxX + pad;
    if (v.edge === "top") y = reading ? top : 0;
    if (v.edge === "bottom")
      y = innerHeight - isle.offsetHeight - (innerWidth <= 730 ? 70 : 4);
  }
  isle.style.left = Math.max(0, x) + "px";
  isle.style.top = Math.max(0, y) + "px";
}
function collapseIsland(force = false) {
  let p = S.p;
  if (
    gesture ||
    !p.islandAuto ||
    ["Always expanded", "Full controls"].includes(p.islandMode) ||
    (!force && p.islandDelay === "Never")
  )
    return;
  if (isle.querySelector("[data-armed]")) {
    isle.dataset.spec = "";
    updateClock(Date.now());
  }
  isle.classList.add("compact");
  if (!floating && p.islandDock && spot?.edge) {
    isle.classList.add("edge");
    isle.classList.toggle("vertical", ["left", "right"].includes(spot.edge));
  }
  positionIsland();
}
function expandIsland() {
  if (isle.hidden) return;
  const collapsed = isle.classList.contains("compact");
  isle.classList.remove("compact", "edge", "vertical");
  if (collapsed) positionIsland();
  clearTimeout(idleIsland);
  if (S.p.islandDelay !== "Never")
    idleIsland = setTimeout(collapseIsland, parseFloat(S.p.islandDelay) * 1000);
}
function closeIsland(restore = false) {
  if (floating) {
    floating.close();
    floating = null;
  }
  clearTimeout(idleIsland);
  isle = $("#island");
  isle.hidden = true;
  if (restore) {
    window.focus();
    if (reading || compact) expandClock();
  }
  if (reading || compact) $("#mini").hidden = false;
}
async function floatTimer(inPage = false) {
  if (floating || !isle.hidden) closeIsland();
  if (
    !inPage &&
    S.p.islandExternal &&
    window.documentPictureInPicture &&
    window.top === window
  ) {
    try {
      floating = await documentPictureInPicture.requestWindow({
        width: 285,
        height: 175,
      });
      let d = floating.document;
      d.head.innerHTML =
        "<title>Focus Island</title><style>body{margin:0;background:#0b0b0d;display:grid;place-content:center;height:100vh}" +
        islandCSS +
        "#island{position:relative;max-height:100vh;overflow:auto}.readout{cursor:default!important}</style>";
      isle = d.createElement("div");
      isle.id = "island";
      d.body.append(isle);
      const w = floating;
      w.addEventListener(
        "pagehide",
        () => {
          if (w === floating) {
            floating = null;
            closeIsland();
          }
        },
        { once: true },
      );
    } catch {
      floating = null;
      isle = $("#island");
      toast(
        "Floating inside KAIZEN",
        "Desktop Picture-in-Picture was unavailable.",
      );
    }
  } else if (!inPage && S.p.islandExternal)
    toast(
      "Floating inside KAIZEN",
      "This browser or frame does not offer desktop Picture-in-Picture.",
    );
  spot = S.p.islandRemember ? S.islandSpot : null;
  isle.hidden = false;
  isle.innerHTML =
    '<div class="status"></div><div class="readout" tabindex="0"></div><div class="upcoming"></div><div class="isbuttons"></div><div class="track"></div>';
  isle.onpointerleave = () => {
    if (!gesture && !isle.classList.contains("compact")) expandIsland();
  };
  isle.onpointerenter = (e) => {
    if (e.pointerType === "mouse" && S.p.islandHover) expandIsland();
  };
  isle.onpointermove = (e) => {
    if (gesture && gesture.ready) {
      let a = gesture,
        x = e.clientX - a.dx,
        y = e.clientY - a.dy;
      if (Math.abs(x - a.left) + Math.abs(y - a.top) > 4) a.moved = true;
      if (a.moved) {
        isle.classList.add("dragging");
        isle.style.transform =
          "translate(" +
          Math.max(
            -a.left,
            Math.min(innerWidth - a.width - a.left, x - a.left),
          ) +
          "px," +
          Math.max(
            -a.top,
            Math.min(innerHeight - a.height - a.top, y - a.top),
          ) +
          "px)";
      }
    } else if (e.pointerType === "mouse" && S.p.islandHover) expandIsland();
  };
  isle.onfocusin = expandIsland;
  isle.onkeydown = (e) => {
    if (e.key === "Escape") closeIsland();
    if (e.key === "Enter" && e.target.classList.contains("readout"))
      expandIsland();
  };
  isle.onpointerdown = (e) => {
    if (e.pointerType === "touch" && !S.p.islandTouch) return;
    expandIsland();
    if (floating || S.p.islandLock || !e.target.closest(".readout")) return;
    let r = isle.getBoundingClientRect();
    gesture = {
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
      dx: e.clientX - r.left,
      dy: e.clientY - r.top,
      ready: e.pointerType === "mouse",
    };
    const g = gesture;
    setTimeout(() => {
      if (gesture === g) g.ready = true;
    }, 360);
    isle.setPointerCapture(e.pointerId);
  };
  isle.onpointerup = (e) => {
    let g = gesture;
    gesture = null;
    if (g?.moved) {
      let x = e.clientX - g.dx,
        y = e.clientY - g.dy,
        w = innerWidth - g.width,
        h = innerHeight - g.height;
      let dist = [x, w - x, y, h - y],
        near = Math.min(...dist);
      spot = {
        x: x < 28 ? 0 : w - x < 28 ? 1 : x / w,
        y: y < 28 ? 0 : h - y < 28 ? 1 : y / h,
        edge:
          near < 28
            ? ["left", "right", "top", "bottom"][dist.indexOf(near)]
            : null,
      };
      if (S.p.islandRemember) {
        S.islandSpot = spot;
        save(true);
      }
    }
    isle.classList.remove("dragging");
    isle.style.transform = "";
    positionIsland();
    expandIsland();
  };
  isle.onpointercancel = () => {
    gesture = null;
    isle.style.transform = "";
    isle.classList.remove("dragging");
    positionIsland();
  };
  isle.onclick = (e) => {
    const action = e.target.closest("button")?.dataset.action;
    if (!action) {
      expandIsland();
      return;
    }
    if (action === "play") play();
    if (action === "finish") {
      if (floating) {
        if (!e.target.closest("button").dataset.armed) {
          e.target.closest("button").dataset.armed = 1;
          e.target.closest("button").textContent = "Save?";
          return;
        }
        manualFinish();
      } else endPrompt();
    }
    if (action === "audio") musicCommand("toggle");
    if (action === "restore") closeIsland(true);
    if (action === "close") closeIsland();
  };
  updateClock(Date.now());
  expandIsland();
  positionIsland();
}
function islandTick(text, line, e) {
  if (isle.hidden) return;
  let p = S.p,
    c = S.cfg;
  if (reading || compact) $("#mini").hidden = true;
  let state = S.run?.since ? "Running" : S.run ? "Paused" : "Ready",
    musicAllowed =
      window.hubLoaded &&
      $('#transport button[title="Play or pause"]') &&
      !c.strict;
  let spec = [
    state,
    !!musicAllowed,
    p.islandMode,
    p.islandSize,
    p.opacity,
    p.islandProgress,
    c.wallClock,
  ].join();
  if (isle.dataset.spec !== spec || !isle.querySelector("button")) {
    isle.dataset.spec = spec;
    isle.style.setProperty("--visibility", p.opacity / 100);
    isle.style.setProperty(
      "--digit",
      { "Extra small": 21, Small: 26, Medium: 32, Large: 38 }[p.islandSize] +
        "px",
    );
    isle.classList.toggle("checkpoint", p.islandMode === "Time and checkpoint");
    isle.querySelector(".track").hidden =
      !p.islandProgress || p.islandMode === "Time only";
    isle.querySelector(".status").textContent = state;
    let actions = [
      ...(!c.wallClock && !c.shared && !remote
        ? [
            [
              "play",
              S.run?.since ? "Pause" : S.run ? "Resume" : "Start",
              S.run?.since ? "pause" : "play",
            ],
          ]
        : []),
      ...(S.run && !remote ? [["finish", "Finish", "square-check-big"]] : []),
      ...(musicAllowed ? [["audio", "Play or pause music", "music-2"]] : []),
      ["restore", "Expand application", "expand"],
      ["close", "Close Focus Island", "x"],
    ];
    isle.querySelector(".isbuttons").innerHTML = actions
      .map(
        ([a, l, i]) =>
          '<button data-action="' +
          a +
          '" title="' +
          l +
          '" aria-label="' +
          l +
          '"><svg fill="none" stroke="currentColor" viewBox="0 0 24 24">' +
          glyphs[i] +
          "</svg></button>",
      )
      .join("");
  }
  if (isle.querySelector(".readout").textContent !== text)
    isle.querySelector(".readout").textContent = text;
  if (Date.now() > noticeEnd || !noticeEnd)
    isle.querySelector(".upcoming").textContent = line;
  isle.style.setProperty(
    "--done",
    c.mode ? Math.min(1, e / c.limit) : (e % 60) / 60,
  );
}
function islandAlert(batch) {
  if (!isle.hidden && S.p.islandAlerts) {
    expandIsland();
    noticeEnd = Date.now() + 4000;
    isle.querySelector(".upcoming").textContent = batch[0].p.name;
  }
}
addEventListener("resize", positionIsland);
addEventListener("pointerdown", (e) => {
  if (
    e.pointerType === "touch" &&
    !floating &&
    !isle.hidden &&
    !isle.contains(e.target)
  )
    collapseIsland(true);
});
