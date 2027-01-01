const clockSpans = all("#clock span");
let lastLarge = "",
  clockHandle;
// One wake-up per displayed second. While stopped, only refresh the date at midnight.
function armClock() {
  clearTimeout(clockHandle);
  let now = Date.now(),
    midnight = new Date(now).setHours(24, 0, 0, 0);
  const delay = S.cfg.wallClock
    ? 1003 - (now % 1000)
    : S.run?.since
      ? 1000 - (Math.round(elapsed(now) * 1000) % 1000) + 3
      : midnight - now + 5;
  clockHandle = setTimeout(() => {
    tick();
    armClock();
  }, delay);
}
function renderMarkers() {
  const bar = $("#bar"),
    c = S.cfg,
    points = c.points.filter((p) => p.enabled);
  const enabled = S.p.timeline && points.length > 0;
  if (enabled) bar.hidden = false;
  const next = schedule()[0],
    end = c.mode ? c.limit : Math.max(...points.map((p) => trigger(p)), 1);
  renderIfChanged(
    "#bar",
    enabled
      ? points
          .map((p) => {
            let done = S.run?.events.some((e) => e.id === p.id && !e.skipped);
            const at = Number.isFinite(due(p)) ? due(p) : trigger(p);
            return (
              '<button class="marker ' +
              (p === next ? "upcoming" : done ? "passed" : "") +
              '" style="left:' +
              Math.min(100, (at / end) * 100) +
              '%" onclick="points()" title="' +
              esc(p.name) +
              " · " +
              fmt(at) +
              '" aria-label="' +
              esc(p.name) +
              " · " +
              fmt(at) +
              '"></button>'
            );
          })
          .join("")
      : "",
  );
}
function updateClock(now) {
  const c = S.cfg,
    p = S.p,
    e = elapsed(now),
    n = c.mode ? Math.max(0, Math.ceil(c.limit - e)) : Math.floor(e),
    text = c.wallClock ? new Date(now).toTimeString().slice(0, 8) : fmt(n);
  const title = S.run
    ? (S.run.since ? text : "Paused") + " | KAIZEN ∞"
    : "KAIZEN ∞ — Study Workspace";
  if (document.title !== title) document.title = title;
  // Refresh only changing digits, keeping both layouts on the same session.
  if (
    $("#mini strong").textContent !== text ||
    (!reading && !compact && lastLarge !== text)
  ) {
    const digits = text.split(":");
    if (!reading && !compact)
      clockSpans.forEach((el, i) => {
        let value = digits[i];
        if (el.textContent !== value) {
          el.textContent = value;
          if (
            p.motion &&
            !p.low &&
            p.style === "Flip" &&
            !matchMedia("(prefers-reduced-motion:reduce)").matches
          )
            el.animate(
              [{ transform: "rotateX(-60deg)" }, { transform: "none" }],
              { duration: 210 },
            );
        }
      });
    if (!reading && !compact) lastLarge = text;
    $("#mini strong").textContent = text;
    if (!reading && !compact)
      $("#face").style.setProperty(
        "--progress",
        (c.mode
          ? Math.min(1, e / c.limit)
          : p.timeline && c.points.length
            ? Math.min(1, e / Math.max(...c.points.map((p) => trigger(p)), 1))
            : (e % 60) / 60) *
          100 +
          "%",
      );
    $("#clock").classList.toggle("long", n >= 360000);
  }
  let d = dayKey(now);
  if (
    cacheLog !== S.log ||
    totalCache.count !== S.log.length ||
    totalCache.day !== d
  ) {
    cacheLog = S.log;
    totalCache = {
      day: d,
      count: S.log.length,
      ms: S.log.reduce((sum, r) => sum + (perDay(r, now)[d] || 0), 0),
    };
  }
  let v = Math.floor(
    (totalCache.ms + (S.run && !c.rest ? perDay(S.run, now)[d] || 0 : 0)) /
      1000,
  );
  let today =
    v < 60 && v ? v + "s" : Math.floor(v / 3600) + "h " + parts(v)[1] + "m";
  if ($("#today strong").textContent !== today)
    $("#today strong").textContent = today;
  let next = schedule()[0],
    line =
      p.next && next
        ? "Next · " + next.name + " in " + short(Math.ceil(due(next) - e))
        : "";
  if (c.reading && p.next) {
    const left = Math.ceil(c.reading - e);
    if (left > 0 && (!next || due(next) === c.reading))
      line = "Reading · " + short(left) + " until writing";
    else if (left <= 0) line = "Writing" + (line ? " · " + line : "");
  }
  for (let el of [$("#next"), $("#miniNext")]) {
    el.hidden = !line;
    if (el.textContent !== line) el.textContent = line;
  }
  islandTick(text, line, e);
  if (dlg.open && panelKind === "points") updateTimeline();
}
