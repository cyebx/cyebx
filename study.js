let deckName = "",
  reviewId,
  quizRun,
  quizTimeout;
const learningNav = () =>
  pills(
    btn("Notes", "notesUI()", "notebook-pen") +
      btn("Flashcards", "decks()", "layers") +
      btn("Quizzes", "quizUI()", "list-checks"),
  );
const studyRow = (title, detail, actions) =>
  "<article><div><strong>" +
  esc(title) +
  "</strong>" +
  caption(detail) +
  "</div>" +
  pills(actions) +
  "</article>";
function notesUI() {
  panel(
    "Notes & revision",
    learningNav() +
      btn("New note", "editNote()", "plus", "wide primary") +
      S.notes3
        .map((x, i) =>
          studyRow(
            x.title,
            x.subject + " · " + x.text.slice(0, 90),
            tool("Edit", "editNote(" + i + ")", "pencil") +
              tool("Create cards", "makeCards(" + i + ")", "layers"),
          ),
        )
        .join(""),
  );
}
function editNote(i = -1, text = "") {
  let n = S.notes3[i] || {};
  form(
    "Revision note",
    input("Title", "noteName", n.title, "text", "required") +
      subjectField(n.subject) +
      memo("Note", "noteText", n.text || text) +
      (i >= 0
        ? btn("Remove", "removeItem(S.notes3," + i + ",notesUI)", "trash-2")
        : ""),
    () => {
      let v = {
        id: n.id || uid(),
        subject: val("subj"),
        title: val("noteName"),
        text: val("noteText"),
      };
      if (i >= 0) S.notes3[i] = v;
      else S.notes3.unshift(v);
      save();
      notesUI();
    },
  );
}
function makeCards(i) {
  let n = S.notes3[i],
    lines = n.text.split("\n").filter((x) => x.includes("::"));
  if (!lines.length)
    return toast("Use one pair per line", "Question :: Answer");
  for (let line of lines) {
    let [q, ...parts] = line.split("::");
    S.cards.push({
      id: uid(),
      subject: n.subject,
      deck: n.title,
      q: q.trim(),
      a: parts.join("::").trim(),
      due: 0,
    });
  }
  save();
  decks(n.title);
}
function decks(which = "") {
  let names = [...new Set(S.cards.map((x) => x.deck))];
  deckName = which;
  let visible = (x) => !which || x.deck === which;
  let due = S.cards.filter(
    (x) => visible(x) && !x.archive && x.due <= Date.now(),
  );
  panel(
    "Flashcards",
    learningNav() +
      select(
        "Deck",
        "deckFilter",
        ["All decks", ...names],
        which || "All decks",
        "decks(this.selectedIndex?this.value:'')",
      ) +
      pills(
        btn("New card", "editCard()", "plus", "primary") +
          (due.length
            ? btn("Review " + due.length, "reviewCard()", "clock")
            : caption("No reviews due")) +
          btn(
            "Export",
            "exportJSON(S.cards.filter(x=>!deckName||x.deck===deckName),'deck')",
            "download",
          ) +
          btn("Import", "$('#cardsFile').click()", "upload"),
      ) +
      '<input hidden id="cardsFile" type="file" accept=".json" onchange="importDeck(this.files[0])">' +
      caption(
        "Tip · turn notes into cards with one Question :: Answer pair per line.",
      ) +
      S.cards
        .map((x, i) =>
          visible(x)
            ? studyRow(
                x.q,
                x.deck +
                  " · " +
                  (x.archive
                    ? "Archived"
                    : x.due > Date.now()
                      ? new Date(x.due).toLocaleDateString()
                      : "Due"),
                tool("Edit", "editCard(" + i + ")", "pencil"),
              )
            : "",
        )
        .join(""),
  );
}
async function importDeck(file) {
  try {
    let data = JSON.parse(await file.text());
    if (!Array.isArray(data) || data.length > 2000) throw Error();
    let cards = data.map((x) => {
      if (!x.q || !x.a || !x.deck) throw Error();
      return {
        id: uid(),
        deck: String(x.deck),
        q: String(x.q),
        a: String(x.a),
        subject: String(x.subject || ""),
        due: 0,
      };
    });
    S.cards.push(...cards);
    save();
    decks();
  } catch {
    error("Choose an exported deck with questions and answers.");
  }
}
function editCard(i = -1) {
  let x = S.cards[i] || {};
  form(
    "Flashcard",
    input(
      "Deck",
      "deckName",
      x.deck || deckName || "Review",
      "text",
      "required",
    ) +
      subjectField(x.subject) +
      input("Question", "front", x.q, "text", "required") +
      memo("Answer", "back", x.a) +
      check("Archive", "archived", x.archive),
    () => {
      if (!val("back")) return error("Add the answer.");
      let c = {
        ...x,
        id: x.id || uid(),
        q: val("front"),
        a: val("back"),
        deck: val("deckName"),
        subject: val("subj"),
        archive: yes("archived"),
        due: x.due || 0,
      };
      if (i >= 0) S.cards[i] = c;
      else S.cards.push(c);
      save();
      decks(c.deck);
    },
  );
}
function reviewCard(show = false) {
  let x = S.cards.find(
    (c) =>
      !c.archive && (!deckName || c.deck === deckName) && c.due <= Date.now(),
  );
  if (!x) return decks(deckName);
  reviewId = x.id;
  panel(
    x.deck,
    section(x.q) +
      (show
        ? "<pre>" +
          esc(x.a) +
          "</pre>" +
          pills(
            ["Again", "Difficult", "Good", "Easy"]
              .map((l, i) => btn(l, "grade(" + i + ")"))
              .join(""),
          )
        : btn("Show answer", "reviewCard(true)", "", "wide primary")),
  );
}
function grade(i) {
  let c = S.cards.find((x) => x.id === reviewId);
  c.days = [
    1 / 144,
    1,
    Math.max(2, Math.round((c.days || 1) * 2)),
    Math.max(4, Math.round((c.days || 1) * 3)),
  ][i];
  c.due = Date.now() + c.days * 86400000;
  save();
  reviewCard();
}
function quizUI() {
  clearTimeout(quizTimeout);
  panel(
    "Practice quizzes",
    learningNav() +
      btn("Add question", "editQuiz()", "plus", "wide primary") +
      grid(
        select("Mode", "quizMode", ["Practice", "Exam"]) +
          input("Minutes · 0 untimed", "quizTime", 0, "number", "min=0"),
      ) +
      select("Subject", "quizSub", [
        "All",
        ...new Set(S.quizzes.map((x) => x.subject).filter(Boolean)),
      ]) +
      (S.quizzes.length
        ? btn("Begin quiz", "startQuiz()", "play", "wide")
        : "") +
      S.quizzes
        .map((x, i) =>
          studyRow(
            x.q,
            x.type + " · " + x.subject,
            tool("Edit", "editQuiz(" + i + ")", "pencil"),
          ),
        )
        .join("") +
      section("Scores") +
      S.results
        .slice(0, 30)
        .map((x) =>
          studyRow(
            x.correct + " / " + x.total,
            new Date(x.at).toLocaleString(),
            caption(x.errors.join(" · ")),
          ),
        )
        .join(""),
  );
}
function editQuiz(i = -1) {
  let x = S.quizzes[i] || {};
  form(
    "Practice question",
    subjectField(x.subject) +
      select(
        "Type",
        "quizType",
        ["Multiple choice", "True or false", "Short answer"],
        x.type,
      ) +
      input("Question", "quizQ", x.q, "text", "required") +
      input("Choices · comma separated", "quizChoices", x.choices?.join(", ")) +
      input("Correct answer", "quizA", x.a, "text", "required") +
      memo("Explanation", "why", x.why) +
      (i >= 0
        ? btn("Remove", "removeItem(S.quizzes," + i + ",quizUI)", "trash-2")
        : ""),
    () => {
      let y = {
        id: x.id || uid(),
        subject: val("subj"),
        type: val("quizType"),
        q: val("quizQ"),
        a: val("quizA"),
        choices: [csv(val("quizChoices")), ["True", "False"], []][
          $("#quizType").selectedIndex
        ],
        why: val("why"),
      };
      if (
        y.type !== "Short answer" &&
        (y.choices.length < 2 ||
          !y.choices.some((z) => z.toLowerCase() === y.a.toLowerCase()))
      )
        return error("Include the answer in the choices.");
      if (i < 0) S.quizzes.push(y);
      else S.quizzes[i] = y;
      save();
      quizUI();
    },
  );
}
function startQuiz() {
  let time = Math.max(0, num("quizTime")) * 60000,
    sub = val("quizSub");
  quizRun = {
    set: S.quizzes.filter((x) => sub === "All" || sub === x.subject),
    correct: 0,
    i: 0,
    errors: [],
    mode: val("quizMode"),
    deadline: time ? Date.now() + time : 0,
  };
  if (time)
    quizTimeout = setTimeout(() => {
      if (panelKind === "quiz") finishQuiz();
    }, time);
  quizStep();
}
function quizStep() {
  let r = quizRun,
    x = r.set[r.i];
  if (!x || (r.deadline && r.deadline < Date.now())) return finishQuiz();
  form(
    "Question " + (r.i + 1) + " / " + r.set.length,
    caption(
      r.deadline ? "Ends " + new Date(r.deadline).toLocaleTimeString() : r.mode,
    ) +
      section(x.q) +
      (x.choices.length
        ? select("Answer", "answer3", ["", ...x.choices])
        : input("Answer", "answer3")),
    () => {
      let ok = val("answer3").toLowerCase() === x.a.toLowerCase();
      if (ok) r.correct++;
      else r.errors.push(x.q + " → " + x.a + " · " + x.why);
      r.i++;
      if (r.mode === "Practice")
        panel(
          ok ? "Correct" : "Review",
          section(x.a) +
            caption(x.why) +
            btn("Next", "quizStep()", "arrow-right", "wide primary"),
          "quiz",
        );
      else quizStep();
    },
    "Submit answer",
    "quiz",
  );
}
function finishQuiz() {
  clearTimeout(quizTimeout);
  let x = quizRun;
  S.results.unshift({
    at: Date.now(),
    total: x.set.length,
    correct: x.correct,
    errors: x.errors,
  });
  save();
  panel(
    x.correct + " / " + x.set.length,
    caption("Answered " + x.i + " questions") +
      "<pre>" +
      esc(x.errors.join("\n\n")) +
      "</pre>" +
      btn("Quiz history", "quizUI()", "history", "wide"),
  );
}
