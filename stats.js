const statDate = (delta = 0, base = new Date()) => {
  let d = new Date(base);
  d.setDate(d.getDate() + delta);
  return dayKey(d);
};
function aggregate(sub = "") {
  let days = {},
    hours = Array(24).fill(0),
    records = S.log.filter((r) => !sub || r.subject === sub);
  for (let r of records) {
    for (let [d, t] of Object.entries(perDay(r))) days[d] = (days[d] || 0) + t;
    for (let [a, b] of r.spans) {
      while (a < b) {
        let d = new Date(a),
          n = Math.min(b, d.setHours(d.getHours() + 1, 0, 0, 0));
        if (!(n > a)) break;
        hours[new Date(a).getHours()] += n - a;
        a = n;
      }
    }
  }
  let current = 0,
    longest = 0,
    n = 0,
    last = "";
  for (let d of Object.keys(days).sort()) {
    n = last === d ? n + 1 : 1;
    longest = Math.max(n, longest);
    last = statDate(1, d + "T12:00");
  }
  let j = days[statDate()] ? 0 : -1;
  while (days[statDate(j--)]) current++;
  const total = (a = "", b = "9999") =>
    Object.entries(days).reduce(
      (s, [d, v]) => s + (d >= a && d <= b ? v : 0),
      0,
    );
  return { days, hours, records, current, longest, total };
}
const metrics = (rows) =>
  '<div class="metrics">' +
  rows
    .map(
      ([l, v]) =>
        "<div>" + caption(l) + "<strong>" + esc(v) + "</strong></div>",
    )
    .join("") +
  "</div>";
const readable = (ms) => fmt(ms / 1000);
const bars = (values, labels, unit = readable) =>
  '<div class="bars">' +
  values
    .map(
      (x, i) =>
        '<div title="' +
        esc(labels[i] + " · " + unit(x)) +
        '"><b style="height:' +
        (100 * x) / Math.max(1, ...values) +
        '%"></b><small>' +
        esc(labels[i]) +
        "</small></div>",
    )
    .join("") +
  "</div>";
const navProgress = () =>
  pills(
    btn("History", "historyPanel()", "history") +
      btn("Insights", "insights()", "chart-column") +
      btn("Heatmap", "heatmap()", "calendar-days") +
      btn("Goals", "feature('learn','goals')", "target") +
      btn("Garden", "garden()", "sprout") +
      btn("Manual entry", "manualEntry()", "plus"),
  );
function dashboard() {
  let a = aggregate(),
    now = new Date(),
    t = statDate(),
    y = statDate(-1),
    w = -((now.getDay() + 6) % 7),
    m = new Date(now.getFullYear(), now.getMonth(), 1),
    prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  let total = a.total(),
    today = a.days[t] || 0,
    pct = Math.min(100, Math.floor((100 * today) / 60000 / (S.daily || 60)));
  let dates = Array.from({ length: 7 }, (_, i) => statDate(i - 6)),
    subjectTotals = new Map();
  S.log.forEach((r) =>
    subjectTotals.set(
      r.subject || "General",
      (subjectTotals.get(r.subject || "General") || 0) + duration(r),
    ),
  );
  let best = [...subjectTotals].sort((x, y) => y[1] - x[1])[0];
  panel(
    "Dashboard",
    '<div class="dashHead"><div style="--pct:' +
      pct +
      '%" class="goalRing"><strong>' +
      pct +
      '%</strong></div><div><div class="eyebrow">' +
      esc(user.profile.name) +
      "　 /　 Today</div><h2>" +
      readable(today) +
      "</h2>" +
      caption("Daily target " + S.daily + "m · " + a.current + " day streak") +
      "</div></div>" +
      navProgress() +
      (!S.log.length
        ? "<p>Finish a session and your first study bar will appear here.</p>"
        : "") +
      section("Last seven days") +
      bars(
        dates.map((d) => a.days[d] || 0),
        dates.map((d) => d.slice(5)),
      ) +
      metrics([
        ["Yesterday", readable(a.days[y] || 0)],
        ["This week", readable(a.total(statDate(w)))],
        ["Last week", readable(a.total(statDate(w - 7), statDate(w - 1)))],
        ["This month", readable(a.total(dayKey(m)))],
        ["Last month", readable(a.total(dayKey(prev), statDate(-1, m)))],
        ["Year", readable(a.total(t.slice(0, 4)))],
        ["Lifetime", readable(total)],
        ["Saved sessions", S.log.length],
        ["Average", readable(total / (S.log.length || 1))],
        [
          "Longest",
          readable(S.log.reduce((n, r) => Math.max(n, duration(r)), 0)),
        ],
        ["Best streak", a.longest + " days"],
        ["Active days", Object.keys(a.days).length],
        ["Top subject", best?.[0] || "—"],
        ["Tasks done", S.tasks.filter((x) => x.done).length],
        ["Breaks", readable(S.rests.reduce((s, r) => s + duration(r), 0))],
      ]) +
      section("Exams") +
      (S.exams
        .map((x) => caption(x.name + " · " + x.when.replace("T", " ")))
        .join("") || btn("Add an exam", "feature('learn','exams')", "plus")),
    "dashboard",
  );
}
function insights() {
  panel(
    "Study insights",
    pills(
      btn("Dashboard", "dashboard()", "chart-pie") +
        btn("Log practice", "practice()", "pencil") +
        btn("Calendar", "heatmap()", "calendar-days"),
    ) +
      grid(
        select(
          "Period",
          "range",
          [
            "Today",
            "7 days",
            "30 days",
            "90 days",
            "6 months",
            "1 year",
            "All time",
            "Custom",
          ],
          "30 days",
          "drawInsights()",
        ) +
          select(
            "Subject",
            "statsSubject",
            ["All", ...new Set(S.log.map((r) => r.subject).filter(Boolean))],
            "All",
            "drawInsights()",
          ),
      ) +
      '<div id="customRange" hidden>' +
      grid(
        input(
          "From",
          "statsFrom",
          statDate(-30),
          "date",
          'onchange="drawInsights()"',
        ) +
          input(
            "To",
            "statsTo",
            statDate(),
            "date",
            'onchange="drawInsights()"',
          ),
      ) +
      '</div><div id="insightData"></div>',
    "wide",
  );
  drawInsights();
}
function drawInsights() {
  let i = $("#range").selectedIndex,
    sub = $("#statsSubject").selectedIndex ? val("statsSubject") : "",
    a = aggregate(sub);
  $("#customRange").hidden = i !== 7;
  let start =
      i === 7
        ? val("statsFrom")
        : i === 6
          ? ""
          : statDate(-[0, 6, 29, 89, 182, 364][i]),
    end = i === 7 ? val("statsTo") : statDate();
  let items = a.records.filter(
      (r) => dayKey(r.start) >= start && dayKey(r.start) <= end,
    ),
    subjects = new Map(),
    starts = Array(24).fill(0),
    distribution = [0, 0, 0, 0],
    weekdays = Array(7).fill(0);
  for (let r of items) {
    const k = r.subject || "General",
      ms = duration(r);
    starts[new Date(r.start).getHours()]++;
    weekdays[new Date(r.start).getDay()]++;
    subjects.set(k, (subjects.get(k) || 0) + ms);
    distribution[ms < 900000 ? 0 : ms < 1800000 ? 1 : ms < 3600000 ? 2 : 3]++;
  }
  let list = [...subjects].sort((x, y) => y[1] - x[1]),
    total = a.total(start, end),
    planned = S.tasks
      .filter(
        (x) => x.date >= start && x.date <= end && (!sub || x.subject === sub),
      )
      .reduce((n, x) => n + x.minutes, 0);
  let series = Array.from({ length: 8 }, (_, i) =>
    a.total(statDate(i * 7 - 55), statDate(i * 7 - 49)),
  );
  let monthly = Array.from({ length: 12 }, (_, i) => {
    let m = new Date();
    m.setDate(1);
    m.setMonth(m.getMonth() + i - 11);
    let lo = dayKey(m);
    m.setMonth(m.getMonth() + 1);
    return a.total(lo, statDate(-1, m));
  });
  let scores = S.measures.filter(
    (x) => x.date >= start && x.date <= end && (!sub || x.subject === sub),
  );
  $("#insightData").innerHTML =
    metrics([
      ["Study time", readable(total)],
      ["Planned", planned + "m"],
      ["Sessions started", items.length],
      [
        "Practice",
        scores.reduce((s, x) => s + x.correct, 0) +
          " / " +
          scores.reduce((s, x) => s + x.tried, 0) +
          " correct",
      ],
    ]) +
    (items.length
      ? "<p>Most sessions began on " +
        [
          "Sunday",
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
        ][weekdays.indexOf(Math.max(...weekdays))] +
        ". Your most common starting hour was " +
        pad(starts.indexOf(Math.max(...starts))) +
        ":00. " +
        (list.length > 1
          ? "Consider a review block for " +
            esc(list.at(-1)[0]) +
            ", your least timed subject in this period."
          : "") +
        "</p>"
      : caption("No sessions started in this range.")) +
    list
      .map(
        ([k, v]) =>
          section(k + " · " + readable(v)) +
          '<progress value="' +
          v +
          '" max="' +
          Math.max(v, total) +
          '"></progress>',
      )
      .join("") +
    section("Session length · minutes") +
    bars(distribution, ["<15", "15–30", "30–60", "60+"], String) +
    section("Last eight weeks") +
    bars(
      series,
      series.map((_, i) => statDate(i * 7 - 55).slice(5)),
    ) +
    caption(
      "Last seven days " +
        readable(series.at(-1)) +
        " · Previous seven " +
        readable(series.at(-2)),
    ) +
    section("Last 12 months") +
    '<svg class="trend" viewBox="0 0 440 90"><polyline fill="none" stroke="currentColor" stroke-width="2" points="' +
    monthly
      .map((v, i) => i * 40 + "," + (85 - (v / Math.max(1, ...monthly)) * 80))
      .join(" ") +
    '"/></svg>' +
    section("Time by hour · all dates") +
    bars(
      a.hours,
      a.hours.map((_, i) => (i % 3 ? "" : i)),
    ) +
    section("Practice journal") +
    scores
      .slice(0, 30)
      .map((x) =>
        caption(
          [
            x.date,
            x.subject,
            x.correct + "/" + x.tried,
            x.chapters + " chapters",
            x.confidence,
            x.marks,
          ].join(" · "),
        ),
      )
      .join("");
}
function practice() {
  form(
    "Practice journal",
    subjectField("") +
      grid(
        input("Attempted", "tried", 0, "number", "min=0 required") +
          input("Correct", "correct", 0, "number", "min=0 required") +
          input("Chapters finished", "chapters", 0, "number", "min=0") +
          input("Mock marks", "marks"),
      ) +
      select("Revision confidence", "confidence", [
        "Needs review",
        "Developing",
        "Confident",
      ]),
    () => {
      if (num("correct") > num("tried"))
        return error("Correct answers exceed attempts.");
      S.measures.unshift({
        id: uid(),
        date: statDate(),
        subject: val("subj"),
        tried: num("tried"),
        correct: num("correct"),
        chapters: num("chapters"),
        marks: val("marks"),
        confidence: val("confidence"),
      });
      save();
      insights();
    },
  );
}
function manualEntry() {
  form(
    "Personal entry",
    caption("Excluded from rankings.") +
      subjectField("") +
      input(
        "Starting time",
        "manualDate",
        statDate() + "T08:00",
        "datetime-local",
        "required",
      ) +
      input("Minutes", "manualLength", 30, "number", "min=1 max=1440 required"),
    () => {
      let start = Date.parse(val("manualDate")),
        end = start + num("manualLength") * 60000;
      if (
        end > Date.now() ||
        S.log.some((r) => r.spans.some(([a, b]) => a < end && b > start))
      )
        return error("Choose a past interval without overlapping sessions.");
      S.log.unshift({
        ...blank(),
        id: uid(),
        start,
        end,
        name: "Manual entry",
        subject: val("subj"),
        spans: [[start, end]],
        since: 0,
        manual: true,
        complete: true,
        laps: [],
        events: [],
      });
      save();
      dashboard();
    },
  );
}
function heatmap() {
  let year = new Date().getFullYear();
  panel(
    "Consistency",
    pills(
      select(
        "Year",
        "year",
        [
          ...new Set([
            year,
            year - 1,
            ...S.log.map((x) => new Date(x.start).getFullYear()),
          ]),
        ],
        year,
        "drawMap()",
      ) +
        select(
          "Subject",
          "heatSubject",
          ["All", ...new Set(S.log.map((x) => x.subject).filter(Boolean))],
          "All",
          "drawMap()",
        ) +
        btn("Export PNG", "drawMap(true)", "download"),
    ) +
      '<div id="heatData"></div><div style="overflow:auto"><canvas id="heat"></canvas></div>' +
      caption(
        "Select a day to see its history. Each full square represents your daily target.",
      ) +
      btn("Dashboard", "dashboard()", "arrow-left", "wide"),
    "wide",
  );
  drawMap();
}
function drawMap(out = false) {
  let y = num("year"),
    a = aggregate($("#heatSubject").selectedIndex ? val("heatSubject") : ""),
    first = new Date(y, 0, 1),
    canvas = $("#heat"),
    ctx = canvas.getContext("2d"),
    cells = [];
  $("#heatData").innerHTML = metrics([
    ["Annual", readable(a.total(y + "-01-01", y + "-12-31"))],
    ["Days", Object.keys(a.days).filter((k) => k.startsWith(y + "-")).length],
    ["Current streak", a.current],
    ["Longest streak", a.longest],
  ]);
  canvas.width = 836;
  canvas.height = 180;
  ctx.fillStyle = "#151519";
  ctx.fillRect(0, 0, 836, 180);
  ctx.font = "12px sans-serif";
  ctx.fillStyle = "#ddd";
  ctx.fillText(
    "KAIZEN ∞   /   " +
      y +
      "    " +
      readable(a.total(y + "-01-01", y + "-12-31")),
    8,
    19,
  );
  for (let i = 0; i < 366; i++) {
    let d = statDate(i, first),
      date = new Date(d + "T12:00");
    if (date.getFullYear() !== y) break;
    let x = 42 + Math.floor((first.getDay() + i) / 7) * 14,
      b = 55 + date.getDay() * 15,
      v = a.days[d] || 0;
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#bdbdc4";
    if (date.getDate() === 1)
      ctx.fillText(date.toLocaleString("en", { month: "short" }), x, 42);
    if (i === 0)
      ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach((v, j) =>
        ctx.fillText(v, 5, 65 + j * 15),
      );
    ctx.fillStyle = v ? S.p.accent : "#ffffff";
    ctx.globalAlpha = v
      ? Math.min(1, 0.26 + (0.74 * v) / (60000 * S.daily))
      : 0.08;
    ctx.fillRect(x, b, 11, 12);
    cells.push({ x, b, d, v });
  }
  let hit = (e) =>
    cells.find(
      (c) =>
        e.offsetX >= c.x &&
        e.offsetX < c.x + 12 &&
        e.offsetY >= c.b &&
        e.offsetY < c.b + 13,
    );
  canvas.onmousemove = (e) => {
    let c = hit(e);
    canvas.title = c ? c.d + " · " + readable(c.v) : "";
  };
  canvas.onclick = (e) => {
    let c = hit(e);
    if (c) {
      historyPanel();
      $("#day").value = c.d;
      filterHistory();
    }
  };
  if (out) canvas.toBlob((blob) => download(blob, "kaizen-" + y + ".png"));
}
function garden() {
  let a = aggregate(),
    days = Object.keys(a.days).length,
    done = S.tasks.filter((x) => x.done).length,
    questions = S.measures.reduce((s, x) => s + x.tried, 0),
    passed = S.log.filter((r) => r.complete),
    exams = passed.filter((r) => r.exam).length,
    rev = S.tasks.filter((t) => t.done && t.type === "Revision").length;
  let xp =
    passed.length * 5 +
    days * 10 +
    done * 5 +
    Math.floor(questions / 5) +
    exams * 5 +
    rev * 5;
  S.gardenXP = Math.max(xp, S.gardenXP || 0);
  let stage = [
      "Seed",
      "Sprout",
      "Small plant",
      "Sapling",
      "Young tree",
      "Mature tree",
      "Sakura tree",
      "Japanese garden",
      "Infinity garden",
    ],
    threshold = [0, 5, 25, 70, 140, 250, 450, 750, 1200],
    level = threshold.findLastIndex((x) => S.gardenXP >= x);
  let badges = [
    ["First session", S.log.length],
    ["First Pomodoro", passed.some((r) => r.pomo)],
    ["First mock", exams],
    ["First chapter", S.chapters.some((x) => x.status === "Completed")],
    ["7-day streak", a.longest >= 7],
    ["30 active days", days >= 30],
    ["10 sessions", S.log.length >= 10],
    ...[50, 100, 500].map((h) => [h + " hours", a.total() >= h * 3600000]),
    ["Revision master", rev >= 5],
    ["Study together", S.log.some((x) => x.room)],
    ["Goal achiever", Object.values(a.days).some((v) => v >= S.daily * 60000)],
  ];
  S.stamps = [
    ...new Set([
      ...(S.stamps || []),
      ...badges.filter((x) => x[1]).map((x) => x[0]),
    ]),
  ];
  save();
  let flowers = Array.from({ length: level * 8 }, (_, i) => {
    let r = Math.sqrt(i + 1) * 6,
      angle = i * 2.4;
    return (
      '<circle cx="' +
      (200 + Math.sin(angle) * r) +
      '" cy="' +
      (132 - level * 6 + Math.cos(angle) * r * 0.76) +
      '" r="' +
      (5 + (i % 5)) +
      '" fill="' +
      (S.gardenStyle === "Autumn"
        ? "#d59155"
        : level >= 6
          ? "#f7bac7"
          : "#93b89a") +
      '" opacity="' +
      (0.45 + 0.1 * (i % 5)) +
      '"/>'
    );
  }).join("");
  panel(
    "Kaizen Garden",
    '<svg class="garden" viewBox="0 0 400 220"><circle cx="309" cy="55" r="24" fill="#f0d3a9"/><path fill="#283446" d="M0 170L90 98 190 185 320 99 400 150V220H0Z"/><path d="M0 200 Q140 148 400 190 V220H0Z" fill="#374b42"/><ellipse cx="200" cy="175" rx="16" ry="5" fill="#c8a575"/>' +
      (level
        ? '<path d="M200 175 Q188 148 200 ' +
          (138 - level * 6) +
          '" stroke="#b9a180" fill="none" stroke-width="' +
          (2 + level) +
          '"/>'
        : "") +
      flowers +
      "</svg>" +
      section(stage[level] + " · " + S.gardenXP + " XP") +
      caption(
        "5 per finished session or task, 10 per active day, 5 extra per exam or revision task, 1 per five questions. Highest level retained.",
      ) +
      select(
        "Season",
        "season",
        ["Spring", "Autumn"],
        S.gardenStyle,
        "S.gardenStyle=this.value;garden()",
      ) +
      section("Achievements") +
      (S.stamps
        .map(
          (x) =>
            '<span class="chip gold">' + icon("award") + esc(x) + "</span>",
        )
        .join("") || caption("Your first saved session earns a badge.")),
  );
  icons();
}
