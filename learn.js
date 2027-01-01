let dateFocus = dayKey(Date.now()),
  plannerMode = "Today",
  subjectFilter = "",
  reminderAlarm;
const plusDay = (date, n) => {
  let d = new Date(date + "T12:00");
  d.setDate(d.getDate() + n);
  return dayKey(d);
};
const taskKinds = [
  "Study block",
  "Task",
  "Assignment",
  "Homework",
  "Revision",
  "Online lecture",
  "Mock exam",
  "School",
  "Personal",
];
const chapterStates = [
  "Not started",
  "Lecture pending",
  "In progress",
  "Theory completed",
  "Practice pending",
  "Revision pending",
  "Completed",
];
const newRow = (list, i, fields) => {
  if (i < 0) list.unshift({ id: uid(), ...fields });
  else Object.assign(list[i], fields);
  save();
  planReminders();
};
const item = (title, desc, buttons = "") =>
  "<article><div><strong>" +
  esc(title) +
  "</strong>" +
  caption(desc) +
  "</div>" +
  pills(buttons) +
  "</article>";
const meter = (v, max) =>
  '<progress value="' +
  Math.max(0, Number(v) || 0) +
  '" max="' +
  Math.max(1, Number(max) || 1) +
  '"></progress>';
function pomodoro() {
  let p = S.pomoPrefs || {
    focus: 1500,
    short: 300,
    long: 900,
    every: 4,
    cycles: 4,
    autoBreak: true,
    autoFocus: false,
    sound: true,
    visual: true,
  };
  let field = (l, id, v, max = 1440) =>
    input(l, id, v, "number", "required min=1 max=" + max);
  form(
    "Pomodoro",
    caption(
      "Focus time counts toward your goals. Breaks are saved separately.",
    ) +
      pills(
        [
          [25, 5],
          [45, 10],
          [50, 10],
          [60, 10],
          [90, 15],
        ]
          .map(([f, b]) =>
            btn(
              f + " / " + b,
              "$('#pomFocus').value=" + f + ";$('#pomShort').value=" + b,
            ),
          )
          .join(""),
      ) +
      grid(
        field("Focus · min", "pomFocus", p.focus / 60) +
          field("Short break · min", "pomShort", p.short / 60) +
          field("Long break · min", "pomLong", p.long / 60) +
          field("Long break after", "pomEvery", p.every, 50) +
          field("Cycles", "pomCycles", p.cycles, 50) +
          field("Daily target · min", "daily", S.daily || 60),
      ) +
      subjectField(S.cfg.subject) +
      select("Linked task", "linked", [
        "None",
        ...S.tasks.map((x, i) => i + 1 + " · " + x.title),
      ]) +
      check("Auto-start breaks", "ab", p.autoBreak) +
      check("Auto-start focus", "af", p.autoFocus) +
      check("Completion sound", "ps", p.sound) +
      check("Visual reminders", "pv", p.visual) +
      caption("Current checkpoints are used during each focus interval."),
    () => {
      let pref = {
        focus: num("pomFocus") * 60,
        short: num("pomShort") * 60,
        long: num("pomLong") * 60,
        every: num("pomEvery"),
        cycles: num("pomCycles"),
        autoBreak: yes("ab"),
        autoFocus: yes("af"),
        sound: yes("ps"),
        visual: yes("pv"),
      };
      S.daily = num("daily");
      S.pomoPrefs = pref;
      let cfg = {
        ...blank(),
        mode: 1,
        name: "Pomodoro",
        subject: val("subj"),
        task: S.tasks[$("#linked").selectedIndex - 1]?.id,
        limit: pref.focus,
        pomo: { ...pref, index: 1, total: 0, points: clone(S.cfg.points) },
        points: clone(S.cfg.points),
      };
      dlg.close();
      switchTo(() => {
        S.cfg = cfg;
        toggle();
      });
    },
    "Start focus",
  );
}
function planner(mode = plannerMode, date = dateFocus) {
  if (mode === "Today") date = dayKey(Date.now());
  plannerMode = mode;
  dateFocus = date;
  let day = new Date(date + "T12:00"),
    start =
      mode === "Week"
        ? plusDay(date, -((day.getDay() + 6) % 7))
        : mode === "Month"
          ? date.slice(0, 7) + "-01"
          : date;
  let days =
    mode === "Month"
      ? new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate()
      : mode === "Week"
        ? 7
        : 1;
  let filter = (x) => !subjectFilter || x.subject === subjectFilter;
  let list = S.tasks
    .map((x, i) => [x, i])
    .filter(
      ([x]) =>
        filter(x) &&
        (mode === "Completed"
          ? x.done
          : mode === "Agenda"
            ? true
            : mode === "Backlog"
              ? !x.done && x.date < dayKey(Date.now())
              : mode === "Assignments"
                ? x.type === "Assignment"
                : mode === "Revision"
                  ? x.type === "Revision"
                  : x.date >= start && x.date < plusDay(start, days)),
    )
    .sort(([x], [y]) => (x.date + x.time).localeCompare(y.date + y.time));
  let html =
    '<div class="pillRow">' +
    [
      "Today",
      "Day",
      "Week",
      "Month",
      "Agenda",
      "Assignments",
      "Revision",
      "Backlog",
      "Completed",
    ]
      .map((n) =>
        btn(n, "planner('" + n + "')", "", mode === n ? "primary" : ""),
      )
      .join("") +
    "</div>" +
    pills(
      btn("New task", "taskForm()", "plus", "primary") +
        btn("Syllabus", "syllabus()", "list-checks") +
        btn("Exams", "exams()", "graduation-cap") +
        tool("Earlier", "plannerStep(-1)", "chevron-left") +
        input(
          "Date",
          "planDate",
          date,
          "date",
          "onchange=\"if(this.value)planner(plannerMode==='Today'?'Day':plannerMode,this.value)\"",
        ) +
        tool("Later", "plannerStep(1)", "chevron-right") +
        select(
          "Subject",
          "filterPlan",
          ["All", ...new Set(S.tasks.map((x) => x.subject).filter(Boolean))],
          subjectFilter || "All",
          "subjectFilter=this.selectedIndex?this.value:'';planner()",
        ),
    );
  if (days > 1) {
    html +=
      '<div class="calendar">' +
      ["M", "T", "W", "T", "F", "S", "S"].map((x) => caption(x)).join("") +
      "<div></div>".repeat((new Date(start + "T12:00").getDay() + 6) % 7);
    for (let j = 0; j < days; j++) {
      let d = plusDay(start, j),
        n = list.filter(([x]) => x.date === d).length;
      html +=
        '<button class="' +
        (d === date ? "selected" : "") +
        '" ondragover="event.preventDefault()" ondrop="dropTask(event,\'' +
        d +
        "')\" onclick=\"planner('Day','" +
        d +
        "')\">" +
        Number(d.slice(-2)) +
        (n ? caption(n + " •") : "") +
        "</button>";
    }
    html +=
      "</div>" +
      caption("Drag a task onto a date, or use Edit to reschedule it.");
  }
  let actual = (x) =>
    S.log.filter((r) => r.task === x.id).reduce((s, r) => s + duration(r), 0) /
    1000;
  html += section(
    list.filter(([x]) => x.done).length +
      " / " +
      list.length +
      " done · " +
      list.reduce((n, [x]) => n + x.minutes, 0) +
      "m planned · " +
      fmt(list.reduce((n, [x]) => n + actual(x), 0)) +
      " studied",
  );
  html +=
    list
      .map(
        ([x, i]) =>
          "<div draggable=\"true\" ondragstart=\"event.dataTransfer.setData('text/kaizen','" +
          i +
          "')\">" +
          item(
            (x.done ? "✓ " : "") + x.title,
            [
              x.type,
              x.subject,
              x.date,
              x.time,
              x.priority,
              fmt(actual(x)) + " / " + x.minutes + "m",
            ]
              .filter(Boolean)
              .join(" · "),
            tool(
              x.done ? "Reopen" : "Complete",
              "toggleTask(" + i + ")",
              x.done ? "undo" : "check",
            ) +
              btn("Study", "startTask(" + i + ")", "play") +
              tool("Edit", "taskForm(" + i + ")", "pencil") +
              tool(
                "Calendar export",
                "exportEvent(" + i + ")",
                "calendar-plus",
              ) +
              (x.link && /^https:\/\//.test(x.link)
                ? '<a target="_blank" rel="noopener" href="' +
                  esc(x.link) +
                  '">Link</a>'
                : ""),
          ) +
          "</div>",
      )
      .join("") ||
    "<p>No study blocks here yet. Add a task to reserve time.</p>";
  panel("Study planner", html, "wide");
}
function plannerStep(n) {
  let d = new Date(dateFocus + "T12:00");
  if (plannerMode === "Month") {
    d.setDate(1);
    d.setMonth(d.getMonth() + n);
    planner("Month", dayKey(d));
  } else
    planner(
      plannerMode === "Today" ? "Day" : plannerMode,
      plusDay(dateFocus, n * (plannerMode === "Week" ? 7 : 1)),
    );
}
function dropTask(e, d) {
  e.preventDefault();
  let i = e.dataTransfer.getData("text/kaizen");
  if (i !== "" && S.tasks[i]) {
    S.tasks[i].date = d;
    save();
    planReminders();
    planner();
  }
}
function toggleTask(i) {
  let x = S.tasks[i];
  x.done = !x.done;
  x.completed = x.done ? dayKey(Date.now()) : "";
  save();
  planner();
}
function startTask(i) {
  let x = S.tasks[i],
    idx = S.recent.findIndex((f) => f.id === S.localLinks?.[x.id]);
  presetStudy(x.title, x.minutes * 60, x.subject, x.id);
  if (idx >= 0 && S.run && S.cfg.task === x.id) reopen(idx);
}
function taskForm(i = -1) {
  let x = S.tasks[i] || {},
    pdfs = ["None", ...S.recent.map((f) => f.name)];
  form(
    i < 0 ? "New study block" : "Edit task",
    input("Title", "taskName", x.title, "text", "required") +
      grid(
        select("Type", "taskType", taskKinds, x.type) +
          subjectField(x.subject) +
          input("Date", "date3", x.date || dateFocus, "date", "required") +
          input("Start", "start3", x.time || "17:00", "time", "required") +
          input("End · optional", "end3", x.end || "", "time") +
          input(
            "Estimate · minutes",
            "estimate",
            x.minutes || 30,
            "number",
            "required min=1 max=1440",
          ) +
          select(
            "Priority",
            "priority",
            ["Normal", "High", "Low"],
            x.priority,
          ) +
          select("Repeat", "repeat3", ["Once", "Daily × 7", "Weekly × 4"]) +
          select(
            "Reminder",
            "remind",
            ["Off", "At start", "10 min before", "30 min before"],
            x.remind,
          ) +
          select(
            "Local PDF",
            "linkedPDF",
            pdfs,
            S.recent.find((f) => f.id === S.localLinks?.[x.id])?.name,
          ),
      ) +
      memo("Description", "description", x.description) +
      input(
        "Reference · HTTPS",
        "reference",
        x.link,
        "url",
        'pattern="https://.*"',
      ) +
      (i >= 0
        ? btn("Delete", "removeItem(S.tasks," + i + ",planner)", "trash-2")
        : ""),
    () => {
      let times = $("#repeat3").selectedIndex,
        idx = $("#linkedPDF").selectedIndex - 1,
        base = val("date3");
      for (let j = 0; j < [1, 7, 4][times]; j++) {
        let id = j === 0 && x.id ? x.id : uid();
        (S.localLinks ??= {})[id] = S.recent[idx]?.id || "";
        newRow(S.tasks, j === 0 && x.id ? S.tasks.indexOf(x) : -1, {
          id,
          title: val("taskName"),
          subject: val("subj"),
          type: val("taskType"),
          priority: val("priority"),
          date: plusDay(base, j * (times === 2 ? 7 : 1)),
          time: val("start3"),
          end: val("end3"),
          minutes: num("estimate"),
          remind: val("remind"),
          description: val("description"),
          link: val("reference"),
        });
      }
      planner("Day", base);
    },
  );
}
function exportEvent(i) {
  let x = S.tasks[i],
    start = Date.parse(x.date + "T" + x.time),
    end = x.end ? Date.parse(x.date + "T" + x.end) : start + x.minutes * 60000,
    stamp = (t) =>
      new Date(t).toISOString().replace(/[-:]/g, "").replace(".000", "");
  let data = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//KAIZEN//Study//EN",
    "BEGIN:VEVENT",
    "UID:" + x.id + "@kaizen",
    "DTSTAMP:" + stamp(Date.now()),
    "DTSTART:" + stamp(start),
    "DTEND:" + stamp(end),
    "SUMMARY:" + x.title.replace(/[\r\n]/g, " "),
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  download(new Blob([data], { type: "text/calendar" }), "KAIZEN.ics");
}
function planReminders() {
  clearTimeout(reminderAlarm);
  let now = Date.now();
  let events = [
    ...S.tasks
      .filter((x) => x.remind && x.remind !== "Off" && !x.done)
      .map((x) => [
        Date.parse(x.date + "T" + x.time) - (parseInt(x.remind) || 0) * 60000,
        x.title,
      ]),
    ...S.exams.map((x) => [
      Date.parse(x.when) - 86400000,
      x.name + " · tomorrow",
    ]),
    ...S.habits
      .filter((x) => x.time && !x.archive)
      .map((x) => {
        let at = Date.parse(dayKey(now) + "T" + x.time);
        return [at > now ? at : at + 86400000, x.name];
      }),
  ]
    .filter((x) => x[0] > now)
    .sort((a, b) => a[0] - b[0]);
  if (!events.length) return;
  let delay = events[0][0] - now;
  reminderAlarm = setTimeout(
    () => {
      if (delay < 2e9)
        for (let [at, title] of events.filter(
          ([at]) => at <= Date.now() + 500,
        )) {
          if (!quiet()) toast("Reminder", title);
          desktop("Reminder", title);
        }
      planReminders();
    },
    Math.min(delay + 10, 2e9),
  );
}
function syllabus() {
  let pending = S.chapters.filter((c) => c.status !== "Completed");
  panel(
    "Subjects & backlog",
    pills(
      btn("Subject", "subjectEdit()", "plus", "primary") +
        btn("Chapter", "chapterEdit()", "plus") +
        btn("Plan revision", "revise()", "calendar-days") +
        btn("Exams", "exams()"),
    ) +
      section(
        S.chapters.length -
          pending.length +
          " / " +
          S.chapters.length +
          " complete · " +
          pending.reduce((n, x) => n + x.minutes, 0) +
          "m pending · " +
          pending.filter((x) => x.status === "Lecture pending").length +
          " lectures",
      ) +
      meter(S.chapters.length - pending.length, S.chapters.length) +
      S.subjects
        .map((x, i) => {
          let total =
            S.log
              .filter((r) => r.subject === x.name)
              .reduce((n, r) => n + duration(r), 0) / 1000;
          let goals = ["Week", "Month"]
            .map((period, j) => {
              let target = j ? x.monthly : x.weekly;
              if (!target) return "";
              let v = goalValue({
                period,
                subject: x.name,
                weekdays: [0, 1, 2, 3, 4, 5, 6],
                unit: "Minutes",
              });
              return (
                caption(period + " · " + v + "/" + target + "m") +
                meter(v, target)
              );
            })
            .join("");
          return (
            '<div style="border-left:3px solid ' +
            (/^#[a-f0-9]{6}$/i.test(x.color) ? x.color : "#d4bc92") +
            ';padding-left:12px">' +
            item(
              (x.icon || "") + " " + x.name + (x.archive ? " · archived" : ""),
              fmt(total) + " · " + (x.description || ""),
              btn("Study", "studySubject(" + i + ")", "play") +
                tool("Edit", "subjectEdit(" + i + ")", "pencil"),
            ) +
            goals +
            "</div>"
          );
        })
        .join("") +
      section("Chapters & topics") +
      S.chapters
        .map((x, i) =>
          item(
            [x.subject, x.parent, x.title].filter(Boolean).join(" › "),
            x.status + " · " + x.minutes + "m",
            btn("Study", "studyChapter(" + i + ")", "play") +
              tool("Edit", "chapterEdit(" + i + ")", "pencil"),
          ),
        )
        .join(""),
    "wide",
  );
}
function studySubject(i) {
  presetStudy(S.subjects[i].name, 0, S.subjects[i].name);
}
function studyChapter(i) {
  let x = S.chapters[i];
  presetStudy(x.title, x.minutes * 60, x.subject);
}
function subjectEdit(i = -1) {
  let x = S.subjects[i] || {};
  form(
    "Subject",
    input("Name", "subjectName", x.name, "text", "required") +
      grid(
        input("Icon", "subjectIcon", x.icon) +
          input("Color", "subjectColor", x.color || "#d4bc92", "color") +
          input(
            "Weekly target · minutes",
            "weekly",
            x.weekly || 0,
            "number",
            "min=0",
          ) +
          input(
            "Monthly target · minutes",
            "monthly",
            x.monthly || 0,
            "number",
            "min=0",
          ),
      ) +
      memo("Description", "description", x.description) +
      check("Archive", "archive", x.archive),
    () => {
      newRow(S.subjects, i, {
        name: val("subjectName"),
        icon: val("subjectIcon"),
        color: val("subjectColor"),
        weekly: num("weekly"),
        monthly: num("monthly"),
        description: val("description"),
        archive: yes("archive"),
      });
      syllabus();
    },
  );
}
function chapterEdit(i = -1) {
  let x = S.chapters[i] || {};
  form(
    "Chapter",
    subjectField(x.subject) +
      input("Unit or parent topic", "parentTopic", x.parent) +
      input("Chapter", "chapter", x.title, "text", "required") +
      select("Status", "chapterStatus", chapterStates, x.status) +
      input(
        "Workload · minutes",
        "workload",
        x.minutes || 30,
        "number",
        "required min=1 max=1440",
      ),
    () => {
      newRow(S.chapters, i, {
        subject: val("subj"),
        parent: val("parentTopic"),
        title: val("chapter"),
        status: val("chapterStatus"),
        minutes: num("workload"),
      });
      syllabus();
    },
  );
}
function revise() {
  if (!S.chapters.length) return chapterEdit();
  form(
    "Schedule revision",
    select(
      "Chapter",
      "chapterChoice",
      S.chapters.map((x) => x.title),
    ) +
      input("Intervals in days", "intervals", "1, 3, 7, 15, 30") +
      input(
        "Minutes per review",
        "mins",
        20,
        "number",
        "required min=1 max=180",
      ) +
      caption(
        "Reviews move to a later day when your plan reaches 80% of your daily target.",
      ),
    () => {
      let x = S.chapters[$("#chapterChoice").selectedIndex],
        mins = num("mins"),
        days = csv(val("intervals"))
          .map(Number)
          .filter((n) => Number.isInteger(n) && n > 0 && n < 3660)
          .slice(0, 30);
      if (!days.length) return error("Use positive intervals in days.");
      for (let n of days) {
        let d = plusDay(dayKey(Date.now()), n);
        while (
          S.tasks
            .filter((t) => t.date === d)
            .reduce((s, t) => s + t.minutes, 0) +
            mins >
          Math.max(mins, S.daily * 0.8)
        )
          d = plusDay(d, 1);
        newRow(S.tasks, -1, {
          type: "Revision",
          date: d,
          title: "Revise " + x.title,
          subject: x.subject,
          minutes: mins,
          time: "17:00",
          remind: "At start",
        });
      }
      planner("Revision");
    },
    "Schedule reviews",
  );
}
function exams() {
  panel(
    "Exam countdowns",
    btn("New exam", "editExam()", "plus", "wide primary") +
      S.exams
        .map((x, i) => {
          let count = (xs) => xs.filter((t) => t.subject === x.subject),
            cs = count(S.chapters),
            rs = count(S.tasks).filter((t) => t.type === "Revision");
          return item(
            x.name +
              " · " +
              Math.ceil((Date.parse(x.when) - Date.now()) / 86400000) +
              " days",
            x.when.replace("T", " ") +
              " · " +
              x.subject +
              " · Chapters " +
              cs.filter((c) => c.status === "Completed").length +
              "/" +
              cs.length +
              " · Reviews " +
              rs.filter((t) => t.done).length +
              "/" +
              rs.length,
            tool("Edit", "editExam(" + i + ")", "pencil") +
              btn(x.pin ? "Unpin" : "Pin", "pinExam(" + i + ")"),
          );
        })
        .join(""),
  );
}
function pinExam(i) {
  S.exams.forEach((x, j) => (x.pin = i === j && !x.pin));
  save();
  refresh();
  exams();
}
function editExam(i = -1) {
  let x = S.exams[i] || {};
  form(
    "Exam",
    input("Name", "examTitle", x.name, "text", "required") +
      input("When", "examDate", x.when, "datetime-local", "required") +
      subjectField(x.subject) +
      input("Preparation target", "prep", x.target) +
      (i >= 0
        ? btn(
            "Delete",
            "removeItem(S.exams," + i + ",()=>{refresh();exams()})",
            "trash-2",
          )
        : ""),
    () => {
      newRow(S.exams, i, {
        name: val("examTitle"),
        when: val("examDate"),
        subject: val("subj"),
        target: val("prep"),
      });
      refresh();
      exams();
    },
  );
}
function goalValue(g, offset = 0) {
  let now = new Date(),
    day = dayKey(now),
    start,
    end;
  if (g.period === "Week") {
    start = plusDay(day, -((now.getDay() + 6) % 7) + offset * 7);
    end = plusDay(start, 7);
  } else if (g.period === "Month") {
    start = dayKey(new Date(now.getFullYear(), now.getMonth() + offset, 1));
    end = dayKey(new Date(now.getFullYear(), now.getMonth() + offset + 1, 1));
  } else {
    start = plusDay(day, offset);
    end = plusDay(start, 1);
  }
  let match = (x) => !g.subject || g.subject === x.subject,
    within = (d) =>
      d >= start &&
      d < end &&
      g.weekdays.includes(new Date(d + "T12:00").getDay()),
    log = S.log.filter(match),
    daily = log
      .flatMap((r) => Object.entries(perDay(r)))
      .filter(([d]) => within(d));
  if (g.unit === "Minutes")
    return Math.floor(daily.reduce((n, x) => n + x[1], 0) / 60000);
  if (g.unit === "Days") return new Set(daily.map((x) => x[0])).size;
  if (g.unit === "Sessions")
    return log.filter((r) => within(dayKey(r.start))).length;
  if (g.unit === "Tasks")
    return S.tasks.filter((x) => match(x) && x.done && within(x.completed))
      .length;
  return S.measures
    .filter((x) => match(x) && within(x.date))
    .reduce((n, x) => n + (g.unit === "Questions" ? x.tried : x.chapters), 0);
}
function goals() {
  let t = dayKey(Date.now());
  panel(
    "Goals & habits",
    pills(
      btn("New goal", "goalEdit()", "plus", "primary") +
        btn("Habit", "habitEdit()", "plus") +
        btn("Log practice", "feature('stats','practice')", "pencil") +
        btn("Daily · " + S.daily + "m", "changeDaily()", "target"),
    ) +
      S.goals
        .map((g, i) => {
          let value = goalValue(g);
          return (
            item(
              g.title +
                (g.archive ? " · Archived" : g.paused ? " · Paused" : ""),
              g.period +
                " · " +
                value +
                "/" +
                g.target +
                " " +
                g.unit +
                " · Previous " +
                goalValue(g, -1),
              tool("Edit", "goalEdit(" + i + ")", "pencil"),
            ) + meter(value, g.target)
          );
        })
        .join("") +
      section("Habits · past two weeks") +
      S.habits
        .map(
          (h, i) =>
            item(
              h.name + (h.archive ? " · Archived" : ""),
              h.days.length + " days",
              tool("Edit", "habitEdit(" + i + ")", "pencil"),
            ) +
            '<div class="habitDays">' +
            Array.from({ length: 14 }, (_, j) => {
              let d = plusDay(t, j - 13);
              return btn(
                d.slice(-2),
                "habitDay(" + i + "," + (j - 13) + ")",
                "",
                h.days.includes(d)
                  ? "primary"
                  : h.weekdays.includes(new Date(d + "T12:00").getDay())
                    ? ""
                    : "rest",
              );
            }).join("") +
            "</div>",
        )
        .join(""),
    "wide",
  );
}
function changeDaily() {
  let n = Number(prompt("Daily minutes", S.daily));
  if (n > 0 && n <= 1440) {
    S.daily = n;
    save();
    goals();
  }
}
const daysUI = (x) =>
  ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    .map((d, i) => check(d, "day" + i, !x.weekdays || x.weekdays.includes(i)))
    .join("");
const weekdays = () => [0, 1, 2, 3, 4, 5, 6].filter((i) => yes("day" + i));
function goalEdit(i = -1) {
  let g = S.goals[i] || {};
  form(
    "Personal goal",
    input("Name", "targetName", g.title, "text", "required") +
      subjectField(g.subject) +
      grid(
        select(
          "Measure",
          "unit",
          ["Minutes", "Sessions", "Tasks", "Days", "Questions", "Chapters"],
          g.unit,
        ) + select("Period", "period", ["Day", "Week", "Month"], g.period),
      ) +
      input("Target", "target", g.target || 5, "number", "required min=1") +
      pills(daysUI(g)) +
      check("Pause", "paused", g.paused) +
      check("Archive", "archive", g.archive),
    () => {
      newRow(S.goals, i, {
        title: val("targetName"),
        unit: val("unit"),
        period: val("period"),
        subject: val("subj"),
        target: num("target"),
        weekdays: weekdays(),
        paused: yes("paused"),
        archive: yes("archive"),
      });
      goals();
    },
  );
}
function habitEdit(i = -1) {
  let x = S.habits[i] || {};
  form(
    "Habit",
    input("Habit", "habitName", x.name, "text", "required") +
      input("Reminder", "habitTime", x.time, "time") +
      pills(daysUI(x)) +
      check("Archive", "archive", x.archive),
    () => {
      newRow(S.habits, i, {
        name: val("habitName"),
        days: x.days || [],
        weekdays: weekdays(),
        time: val("habitTime"),
        archive: yes("archive"),
      });
      goals();
    },
  );
}
function habitDay(i, n) {
  let h = S.habits[i],
    d = plusDay(dayKey(Date.now()), n);
  if (h.archive) return;
  h.days = h.days.includes(d) ? h.days.filter((x) => x !== d) : [...h.days, d];
  save();
  goals();
}
