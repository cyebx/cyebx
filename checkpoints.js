const sounds = ["Bell", "Chime", "Beep", "Piano", "Silent"];
function points() {
  let c = S.cfg;
  c.points.sort((a, b) => trigger(a) - trigger(b));
  panel(
    "Checkpoints",
    "<p>" +
      esc(titleOf(c)) +
      " · " +
      (c.mode ? fmt(c.limit) : "Open duration") +
      '</p><div class="wrap">' +
      btn("Add checkpoint", "editPoint()", "plus", "primary") +
      btn("Templates", "templates()", "layers") +
      "</div>" +
      '<section id="timeline">' +
      (c.points
        .map(
          (p, i) =>
            "<article><div><strong>" +
            esc(p.name) +
            "</strong><small>" +
            fmt(p.at) +
            " " +
            p.basis.toLowerCase() +
            (p.repeat ? " · every " + short(p.repeat) : "") +
            '</small><small class="cpstate"></small></div><div class="row">' +
            tool(
              p.enabled ? "Disable" : "Enable",
              "enablePoint(" + i + ")",
              p.enabled ? "toggle-right" : "toggle-left",
            ) +
            tool("Edit", "editPoint(" + i + ")", "pencil") +
            tool("Duplicate", "editPoint(" + i + ",true)", "copy") +
            tool(
              "Delete",
              "removeItem(S.cfg.points," + i + ",redrawPoints)",
              "trash-2",
            ) +
            "</div></article>",
        )
        .join("") || "<p>Add a reminder or load a study template.</p>") +
      "</section>" +
      check(
        "Show next checkpoint",
        "showNext",
        S.p.next,
        "S.p.next=this.checked;save();refresh()",
      ) +
      '<div class="wrap">' +
      check(
        "Milestone timeline",
        "timelineToggle",
        S.p.timeline,
        "S.p.timeline=this.checked;save();refresh()",
      ) +
      btn("Save template", "saveTemplate()", "bookmark") +
      (c.points.length
        ? btn(
            "Clear all",
            "if(confirm('Clear all checkpoints?')){S.cfg.points=[];redrawPoints()}",
          )
        : "") +
      btn("Alerts", "notifications()", "bell") +
      "</div>" +
      (!S.run
        ? btn(
            c.exam ? "Start mock exam" : "Start session",
            "startConfigured()",
            "play",
            "wide primary",
          ) + (c.exam ? btn("Edit exam setup", "exam()", "pencil", "wide") : "")
        : "") +
      (c.exam ? btn("Exit exam mode", "leaveExam()", "", "wide") : ""),
    "points",
  );
  updateTimeline();
}
function leaveExam() {
  switchTo(() => {
    S.cfg.exam = S.cfg.strict = false;
    dlg.close();
  });
}
function startConfigured() {
  dlg.close();
  if (pdfName()) showPDF();
  if (!S.run) play();
}
function updateTimeline() {
  let next = schedule()[0];
  all(".cpstate").forEach((el, i) => {
    let p = S.cfg.points[i];
    if (!p) return;
    let status = !p.enabled
      ? "Disabled"
      : p === next
        ? "Current · " + short(Math.ceil(due(p) - elapsed()))
        : schedule().includes(p)
          ? "Upcoming"
          : S.run?.events.some((e) => e.id === p.id && !e.skipped)
            ? "Completed"
            : "Skipped";
    if (status !== el.textContent) el.textContent = status;
  });
}
function redrawPoints() {
  save();
  refresh();
  points();
}
function enablePoint(i) {
  let p = S.cfg.points[i];
  if (!p.enabled && trigger(p) <= elapsed()) {
    editPoint(i);
    $("#enabled").checked = true;
    return;
  }
  p.enabled = !p.enabled;
  redrawPoints();
}
function editPoint(i, duplicate = false) {
  const c = S.cfg,
    p =
      c.points[i] ||
      point(
        "",
        Math.min(Math.ceil(elapsed()) + 900, c.mode ? c.limit : Infinity),
      );
  form(
    i === undefined || duplicate ? "Add checkpoint" : "Edit checkpoint",
    input("Title", "cpName", p.name, "text", "required maxlength=100") +
      (c.mode
        ? select("Trigger", "basis", ["Elapsed", "Remaining"], p.basis) +
          "<small>Elapsed counts from the start. Remaining counts back from the end.</small>"
        : "<small>Time since the stopwatch started</small>") +
      timeFields(p.at) +
      input("Message", "msg", p.msg) +
      input("Next task", "task", p.task) +
      input(
        "Repeat every (seconds, 0 for once)",
        "repeat",
        p.repeat,
        "number",
        "min=0 max=3600000",
      ) +
      '<div class="grid2">' +
      select(
        "Style",
        "style",
        ["Banner", "Silent", "Persistent", "Center", "Glow", "Browser"],
        p.style,
      ) +
      select("Sound", "sound", ["Default", ...sounds], p.sound) +
      "</div>" +
      input(
        "Display seconds (0 uses settings)",
        "seconds",
        p.seconds,
        "number",
        "min=0 max=600",
      ) +
      check("Pause at checkpoint", "pause", p.pause) +
      check("Keep until acknowledged", "ack", p.ack) +
      check("Enabled", "enabled", p.enabled),
    () => {
      const q = {
        id: duplicate ? uid() : p.id,
        name: val("cpName"),
        at: timeValue(),
        basis: c.mode ? val("basis") : "Elapsed",
        msg: val("msg"),
        task: val("task"),
        repeat: num("repeat"),
        style: val("style"),
        sound: val("sound"),
        seconds: num("seconds"),
        pause: yes("pause"),
        ack: yes("ack"),
        enabled: yes("enabled"),
      };
      if (!q.name || !q.at || trigger(q) === 0)
        return error("Enter a title and a trigger after the start.");
      if (c.mode && q.at > c.limit)
        return error("This checkpoint exceeds the timer duration.");
      if (S.run && q.enabled && trigger(q) <= elapsed()) {
        if (
          !confirm(
            "This time has passed. Mark it skipped? Cancel to reschedule.",
          )
        )
          return;
        S.run.events.push({
          id: q.id,
          name: q.name,
          at: q.repeat
            ? trigger(q) +
              Math.floor((elapsed() - trigger(q)) / q.repeat) * q.repeat
            : trigger(q),
          skipped: true,
          count: 0,
        });
      } else if (S.run && trigger(q) !== trigger(p)) q.id = uid();
      if (i === undefined || duplicate) c.points.push(q);
      else c.points[i] = q;
      redrawPoints();
    },
    "Save checkpoint",
  );
}
function templates() {
  panel(
    "Study templates",
    S.templates
      .map(
        (t, i) =>
          "<article><div><strong>" +
          esc(t.name) +
          "</strong><small>" +
          (t.mode ? fmt(t.limit) : "Stopwatch") +
          " · " +
          t.points.length +
          ' checkpoints</small></div><div class="row">' +
          btn("Load", "loadTemplate(" + i + ")") +
          tool(
            "Delete",
            "removeItem(S.templates," + i + ",templates)",
            "trash-2",
          ) +
          "</div></article>",
      )
      .join("") +
      btn("Save current setup", "saveTemplate()", "bookmark", "wide"),
  );
}
function loadTemplate(i) {
  switchTo(() => {
    S.cfg = clone(S.templates[i]);
    if (S.cfg.alerts) Object.assign(S.p, S.cfg.alerts);
    points();
  });
}
function saveTemplate() {
  form(
    "Save template",
    input("Name", "templateName", S.cfg.name, "text", "required"),
    () => {
      let name = val("templateName"),
        i = S.templates.findIndex((t) => t.name === name);
      if (!name) return error("Enter a name.");
      if (i >= 0 && !confirm("Replace this template?")) return;
      let alerts = Object.fromEntries(
        ["ping", "bell", "volume", "seconds", "visual", "mute"].map((k) => [
          k,
          S.p[k],
        ]),
      );
      S.templates[i < 0 ? S.templates.length : i] = {
        ...clone(S.cfg),
        name,
        alerts,
      };
      save();
      templates();
    },
  );
}
function notifyBatch(batch) {
  window.islandAlert?.(batch);
  const { p, at } = batch[0],
    n = batch.reduce((v, b) => v + b.count, 0);
  let title = n > 1 ? n + " checkpoints reached" : p.name,
    body =
      (n > 1
        ? batch.map((b) => b.p.name).join(" · ")
        : [p.msg, p.task].filter(Boolean).join(" · ")) +
      "\n" +
      fmt(at) +
      " elapsed" +
      (S.cfg.mode ? " · " + fmt(S.cfg.limit - at) + " left" : "");
  recordNotice(title, body);
  if (S.p.visual || p.ack || p.pause)
    toast(
      title,
      body,
      p.ack || p.style === "Persistent" ? 0 : p.seconds || S.p.seconds,
      p.style,
    );
  if (p.style !== "Silent") sound(p.sound === "Default" ? S.p.ping : p.sound);
  if (p.style === "Browser" || S.p.browser) desktop(title, body);
}
