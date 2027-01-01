const kind = (r) =>
  r.exam
    ? "Mock exam"
    : r.pdf
      ? "PDF study"
      : r.name
        ? "Custom"
        : r.mode
          ? "Timer"
          : "Stopwatch";
const titleOf = (r) => r.name || kind(r);
const fields = (r) =>
  input(
    "Session name",
    "sessionName",
    r.name,
    "text",
    'maxlength=100 placeholder="Self study"',
  ) +
  input(
    "Subject",
    "subject",
    r.subject,
    "text",
    "maxlength=100 list=subjects",
  ) +
  subjectList() +
  '<label>Notes<textarea id="notes">' +
  esc(r.notes) +
  "</textarea></label>";
const readFields = () => ({
  name: val("sessionName"),
  subject: val("subject"),
  notes: val("notes"),
});
function details(r = S.cfg) {
  form("Session details", fields(r), () => {
    Object.assign(r, readFields());
    save();
    refresh();
    if (r.id) summary(r);
    else dlg.close();
  });
}
function lap() {
  if (!S.run || S.cfg.mode) return;
  let laps = S.run.laps,
    t = elapsed();
  laps.push({ at: t, split: t - (laps.at(-1)?.at || 0), label: "" });
  save();
  refresh();
  toast("Lap " + laps.length, fmt(t));
}
function lapList(r, edit = false) {
  return r.laps
    .map(
      (l, i) =>
        "<article><div>Lap " +
        (i + 1) +
        " · " +
        fmt(l.at) +
        "<small>Split " +
        fmt(l.split) +
        "</small></div>" +
        (edit ? input("Label", "lap" + i, l.label) : esc(l.label)) +
        "</article>",
    )
    .join("");
}
function laps() {
  let r = S.run;
  form(
    "Laps",
    lapList(r, true) || "<p>Use the flag or press L while studying.</p>",
    () => {
      r.laps.forEach((l, i) => (l.label = val("lap" + i)));
      save();
      dlg.close();
    },
    "Save labels",
  );
}
function durationPanel(asExam = false) {
  const r = S.run,
    c = S.cfg;
  if (remoteLock() || (r && c.strict)) return;
  let n = asExam && !c.mode ? 10800 : c.limit - c.reading;
  const body =
    (asExam
      ? input("Exam name", "examName", c.name || "Mock exam") +
        btn(pdfName() || "Select paper", "pickExam()", "file-text", "wide") +
        btn("Use a template", "templates()", "layers", "wide")
      : "") +
    "<h3>" +
    (asExam || c.reading ? "Writing duration" : "Timer duration") +
    '</h3><div class="wrap">' +
    [5, 10, 15, 20, 25, 30, 45, 60, 90, 120, 180]
      .map((m) => btn(m + "m", "fillTime(" + m * 60 + ")"))
      .join("") +
    "</div>" +
    timeFields(n) +
    (!r
      ? input(
          "Extra reading time (minutes)",
          "readingMin",
          c.reading / 60,
          "number",
          "min=0 max=999",
        ) + '<p id="totalTime"></p>'
      : '<div class="wrap">' +
        [-5, -1, 1, 5, 10]
          .map((m) =>
            btn(
              (m > 0 ? "+" : "") + m + " min",
              "fillTime(Math.max(0,timeValue()+" + m * 60 + "))",
            ),
          )
          .join("") +
        "</div>" +
        btn("Restart", "switchTo(()=>play(),true)", "refresh-cw", "wide")) +
    (asExam
      ? check(
          "Strict exam · lock adjustments and hide music",
          "strictMode",
          c.strict,
        )
      : "") +
    "<details><summary>Personal presets</summary>" +
    S.presets
      .map(
        (p, i) =>
          "<article>" +
          btn(p.name + " · " + fmt(p.n), "fillTime(" + p.n + ")") +
          tool(
            "Delete preset",
            "removeItem(S.presets," + i + ",()=>durationPanel(" + asExam + "))",
            "trash-2",
          ) +
          "</article>",
      )
      .join("") +
    input("Save duration as a new preset (optional)", "preset") +
    "</details>";
  form(
    asExam ? "Mock exam" : r ? "Adjust time" : "Set duration",
    body,
    () => {
      if (c.wallClock || c.rest || (asExam && c.pomo)) {
        delete c.wallClock;
        delete c.pomo;
        delete c.rest;
        delete c.room;
      }
      let reading = r ? c.reading : num("readingMin") * 60,
        n = timeValue(),
        limit = n + reading;
      if (!n || limit <= elapsed())
        return error(
          "Choose a positive duration longer than your elapsed time.",
        );
      if (c.points.some((p) => !p.auto && p.at > limit))
        return error(
          "A checkpoint exceeds this duration. Edit it in Checkpoints first.",
        );
      if (val("preset")) S.presets.push({ name: val("preset"), n });
      if (!r && reading !== c.reading) {
        c.points = c.points.filter((p) => !p.auto);
        if (
          reading &&
          !c.points.some((p) => p.basis === "Elapsed" && p.at === reading)
        )
          c.points.push({
            ...point(
              "Reading complete",
              reading,
              "Start writing your answers.",
            ),
            auto: true,
          });
      }
      Object.assign(c, { mode: 1, limit, reading });
      if (asExam)
        Object.assign(c, {
          exam: true,
          name: val("examName") || "Mock exam",
          strict: yes("strictMode"),
        });
      save();
      dlg.close();
      refresh();
      tick();
      if (asExam) points();
    },
    asExam ? "Continue to checkpoints" : "Apply duration",
    "duration",
  );
  if (!r) {
    window.showTotal = () => {
      if ($("#totalTime"))
        $("#totalTime").textContent =
          "Total · " + fmt(timeValue() + num("readingMin") * 60);
    };
    $("#panel form").oninput = showTotal;
    showTotal();
  }
}
function exam() {
  if (S.run) return switchTo(() => durationPanel(true));
  durationPanel(true);
}
function pickExam() {
  const temp = {
    name: val("examName"),
    n: timeValue(),
    reading: num("readingMin"),
    strict: yes("strictMode"),
  };
  pickCallback = () => {
    durationPanel(true);
    $("#examName").value = temp.name;
    fillTime(temp.n);
    $("#readingMin").value = temp.reading;
    $("#strictMode").checked = temp.strict;
    showTotal();
  };
  $("#file").click();
}
function summary(r, recent = false) {
  const active = duration(r) / 1000,
    hit = r.events.reduce((a, e) => a + (e.skipped ? 0 : e.count), 0);
  let rows = {
    Source: r.manual
      ? "Manual · personal only"
      : r.server && !r.personalOnly
        ? "Connected timer"
        : "Personal timer",
    Status: r.complete ? "Completed" : "Ended early",
    Subject: r.subject,
    Document: r.pdf,
    Planned: r.mode ? fmt(r.limit) : "Open",
    "Active study": fmt(active),
    Reading: r.reading ? fmt(Math.min(active, r.reading)) : "",
    Paused: r.legacy ? "Unknown" : fmt((r.end - r.start) / 1000 - active),
    Checkpoints:
      hit +
      " reached · " +
      r.points.filter(
        (p) => p.enabled && !r.events.some((e) => e.id === p.id && !e.skipped),
      ).length +
      " skipped",
    Started: new Date(r.start).toLocaleString(),
    Ended: new Date(r.end).toLocaleString(),
  };
  panel(
    recent && r.complete ? "Session complete" : "Session summary",
    "<h3>" +
      esc(titleOf(r)) +
      "</h3>" +
      Object.entries(rows)
        .filter((x) => x[1])
        .map(
          ([l, v]) =>
            "<article><small>" + l + "</small>" + esc(v) + "</article>",
        )
        .join("") +
      "<p>" +
      esc(r.notes) +
      "</p>" +
      lapList(r) +
      r.events
        .map(
          (e) =>
            "<small>" +
            esc(e.name) +
            " · " +
            fmt(e.at) +
            (e.skipped ? " skipped" : " × " + e.count) +
            "</small>",
        )
        .join("") +
      (recent
        ? '<p>Saved to study history</p><div class="wrap">' +
          btn("New session", "dlg.close();play()", "play", "primary") +
          (r.mode && r.complete
            ? btn("Extend 5 min", "extend()", "plus")
            : "") +
          "</div>"
        : "") +
      '<div class="wrap">' +
      btn("Edit details", "editRecord()", "pencil") +
      btn("History", "historyPanel()", "history") +
      tool("Delete session", "deleteRecord()", "trash-2") +
      "</div>",
    "summary",
  );
  window.editRecord = () => details(r);
  window.deleteRecord = () =>
    removeItem(S.log, S.log.indexOf(r), () => {
      refresh();
      historyPanel();
    });
  window.extend = () => {
    if (user.id) {
      S.cfg = {
        ...blank(),
        mode: 1,
        name: r.name + " · extension",
        subject: r.subject,
        limit: 300,
      };
      S.summary = null;
      dlg.close();
      play();
      return;
    }
    S.cfg = { ...S.cfg, limit: r.limit + 300 };
    S.run = {
      id: r.id,
      start: r.start,
      since: 0,
      spans: r.spans,
      events: r.events,
      laps: r.laps,
      pdf: r.pdf,
    };
    S.log = S.log.filter((x) => x.id !== r.id);
    S.summary = null;
    dlg.close();
    play();
  };
}
dlg.addEventListener("close", () => {
  if (S.summary && !dlg.open) {
    S.summary = null;
    save();
  }
});
function historyPanel() {
  panel(
    "Study history",
    '<div class="grid2">' +
      input("Date", "day", "", "date") +
      select(
        "Type",
        "typeFilter",
        ["All", "Stopwatch", "Timer", "PDF study", "Custom", "Mock exam"],
        "All",
      ) +
      input("Subject", "subFilter") +
      select(
        "Status",
        "statusFilter",
        ["All", "Completed", "Incomplete"],
        "All",
      ) +
      '</div><div class="wrap">' +
      btn("Dashboard", "feature('stats','dashboard')", "chart-column") +
      btn("Today", "filterDay(0)") +
      btn("Yesterday", "filterDay(1)") +
      btn("All dates", "filterDay(-1)") +
      btn("JSON", "exportJSON(S.log,'study-history')", "download") +
      '</div><section id="results"></section>' +
      btn("Clear history", "clearHistory()", "trash-2", "wide"),
    "history",
  );
  all("#panel input,#panel select").forEach((e) => (e.oninput = filterHistory));
  filterHistory();
}
function filterDay(n) {
  let d = new Date();
  d.setDate(d.getDate() - n);
  $("#day").value = n < 0 ? "" : dayKey(d);
  filterHistory();
}
function filterHistory() {
  let days = {},
    type = val("typeFilter"),
    status = val("statusFilter");
  S.log.forEach((r, i) => {
    if (
      (type !== "All" &&
        type !== kind(r) &&
        type !== (r.mode ? "Timer" : "Stopwatch")) ||
      (status !== "All" && r.complete !== (status === "Completed")) ||
      !r.subject.toLowerCase().includes(val("subFilter").toLowerCase())
    )
      return;
    for (let [date, ms] of Object.entries(perDay(r))) {
      if (val("day") && val("day") !== date) continue;
      let a = (days[date] ??= { total: 0, html: "" });
      a.total += ms;
      a.html +=
        "<article><div>" +
        btn(titleOf(r), "summary(S.log[" + i + "])") +
        "<small>" +
        kind(r) +
        " · " +
        (r.complete ? "Completed" : "Incomplete") +
        "</small></div>" +
        fmt(ms / 1000) +
        "</article>";
    }
  });
  $("#results").innerHTML =
    Object.keys(days)
      .sort()
      .reverse()
      .map(
        (k) =>
          "<h3>" +
          k +
          " · " +
          fmt(days[k].total / 1000) +
          "</h3>" +
          days[k].html,
      )
      .join("") || "<p>No saved sessions here yet.</p>";
}
function clearHistory() {
  if (confirm("Erase all saved study sessions? If sync is on, this also removes them from your other synced devices.")) {
    S.log = [];
    S.summary = null;
    save();
    refresh();
    historyPanel();
  }
}
