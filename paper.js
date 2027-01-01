let marks = [],
  redoMarks = [],
  hideMarks = false,
  paperId,
  selectedLines = [],
  selectedQuote = "",
  penMode = "";
const colors3 = ["#f3c346", "#4fe2c7", "#fb82a7", "#8dabff"];
function restorePaper() {
  if (!doc || !meta) return;
  paperId = key + ".ink." + meta.id;
  let id = paperId;
  marks = [];
  redoMarks = [];
  storeFile("get", id)
    .then((x) => {
      if (paperId === id) {
        marks = x || [];
        paintMarks();
      }
    })
    .catch(storageError);
  if (!bus.inkReady) {
    bus.inkReady = true;
    bus.on("pagerendered", ({ pageNumber }) => drawPage(pageNumber));
    bus.on("pagechanging", () => {
      if ($("#paperSide")) openSide();
    });
  }
}
function clearPaper() {
  paperId = null;
  marks = [];
  redoMarks = [];
  selectedLines = [];
  selectedQuote = "";
  $("#paperSide")?.remove();
  penMode = "";
  $("#viewer").classList.remove("penmode");
}
function saveMarks() {
  storeFile("put", paperId, marks).catch(storageError);
  paintMarks();
}
function paintMarks() {
  if (!doc) return;
  for (let v of viewer.getCachedPageViews()) drawPage(v.id);
}
function drawPage(page) {
  let view = viewer.getPageView(page - 1);
  if (!view?.div) return;
  view.div.querySelector(".kaizenInk")?.remove();
  if (hideMarks) return;
  let layer = document.createElement("div");
  layer.className = "kaizenInk";
  for (let item of marks.filter((x) => x.page === page)) {
    if (item.path) {
      let line = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      line.setAttribute(
        "viewBox",
        "0 0 " + view.viewport.width + " " + view.viewport.height,
      );
      let pl = document.createElementNS(line.namespaceURI, "polyline");
      pl.setAttribute(
        "points",
        item.path
          .map((p) => view.viewport.convertToViewportPoint(...p).join(","))
          .join(" "),
      );
      pl.setAttribute("stroke", item.color);
      pl.setAttribute("stroke-width", 2 * view.viewport.scale);
      pl.setAttribute("fill", "none");
      line.append(pl);
      layer.append(line);
    }
    for (let box of item.boxes || []) {
      let [a, b, c, d] = view.viewport.convertToViewportRectangle(box),
        v = view.viewport,
        el = document.createElement("div");
      Object.assign(el.style, {
        position: "absolute",
        left: (100 * Math.min(a, c)) / v.width + "%",
        top: (100 * Math.min(b, d)) / v.height + "%",
        width: (100 * Math.abs(a - c)) / v.width + "%",
        height: (100 * Math.abs(b - d)) / v.height + "%",
        background: item.line ? "transparent" : item.color,
        opacity: item.line ? "1" : ".45",
        borderBottom: item.line ? "2px solid " + item.color : "none",
      });
      layer.append(el);
    }
  }
  view.div.append(layer);
}
function captureText() {
  let selection = getSelection();
  if (!selection.rangeCount || !selection.toString().trim()) return;
  let range = selection.getRangeAt(0);
  if (!$("#viewer").contains(range.commonAncestorContainer)) return;
  selectedLines = [];
  selectedQuote = selection.toString().slice(0, 8500);
  for (let v of viewer.getCachedPageViews()) {
    let b = v.div.getBoundingClientRect(),
      boxes = [];
    for (let r of range.getClientRects()) {
      if (
        r.height > 0 &&
        r.width > 0 &&
        r.left >= b.left - 1 &&
        r.right <= b.right + 1 &&
        r.top >= b.top &&
        r.bottom <= b.bottom
      ) {
        const point = (x, y) =>
          v.viewport.convertToPdfPoint(
            x - b.left - v.div.clientLeft,
            y - b.top - v.div.clientTop,
          );
        boxes.push([...point(r.left, r.top), ...point(r.right, r.bottom)]);
      }
    }
    if (boxes.length) selectedLines.push({ page: v.id, boxes });
  }
}
function paperTools() {
  penMode = "";
  $("#viewer").classList.remove("penmode");
  if (!ready) return toast("Open a PDF first.");
  captureText();
  let n = viewer.currentPageNumber;
  panel(
    "Study tools · " + n,
    caption(
      selectedLines.length
        ? selectedQuote.slice(0, 110)
        : "Select text in the paper before choosing a highlighter or underline.",
    ) +
      pills(
        colors3
          .map(
            (c, i) =>
              '<button style="background:' +
              c +
              ';color:#111" onclick="highlightText(' +
              i +
              ')">' +
              ["Gold", "Mint", "Rose", "Blue"][i] +
              "</button>",
          )
          .join("") + btn("Underline", "highlightText(0,true)", "underline"),
      ) +
      pills(
        btn("Bookmark", "bookmarkPage()", "bookmark") +
          btn("Page notes", "openSide()", "notebook-pen") +
          btn("Draw", "startPen('pen')", "pencil") +
          btn("Eraser", "startPen('eraser')", "eraser") +
          tool("Undo mark", "undoMark()", "undo") +
          tool("Redo mark", "undoMark(true)", "redo") +
          btn(
            hideMarks ? "Show marks" : "Hide marks",
            "hideMarks=!hideMarks;paintMarks();dlg.close()",
            "eye",
          ) +
          btn("Study tasks", "feature('learn','planner')", "list-checks"),
      ) +
      pills(
        btn(
          "Save selection to notes",
          "feature('study','editNote',-1,selectedQuote)",
          "sparkles",
        ) +
          btn("Page to notes", "pageAI()", "file-text") +
          btn("Export marked PDF", "exportPaper()", "download"),
      ) +
      section("Bookmarks") +
      marks
        .filter((x) => x.bookmark)
        .map((x) =>
          btn(
            "Page " + Number(x.page),
            "goPage(" + Number(x.page) + ");dlg.close()",
          ),
        )
        .join("") +
      section("Page notes") +
      marks
        .filter((x) => x.note)
        .map((x) =>
          btn(
            "p. " + x.page + " · " + x.note.slice(0, 70),
            "goPage(" + Number(x.page) + ");openSide()",
          ),
        )
        .join(""),
  );
}
function addMark(m) {
  marks.push(m);
  redoMarks = [];
  hideMarks = false;
  saveMarks();
}
function highlightText(i, line = false) {
  if (!selectedLines.length)
    return error("Select text in a rendered page, then open Study tools.");
  for (let m of selectedLines) addMark({ ...m, line, color: colors3[i] });
  selectedLines = [];
  selectedQuote = "";
  getSelection().removeAllRanges();
  dlg.close();
}
function undoMark(redo = false) {
  let [a, b] = redo ? [redoMarks, marks] : [marks, redoMarks];
  if (a.length) {
    b.push(a.pop());
    saveMarks();
    paperTools();
  }
}
function bookmarkPage() {
  let page = viewer.currentPageNumber,
    i = marks.findIndex((x) => x.bookmark && x.page === page);
  if (i >= 0) {
    marks.splice(i, 1);
    saveMarks();
  } else addMark({ page, bookmark: true });
  paperTools();
}
function openSide() {
  if (
    panelKind !== "setup" &&
    dlg.open &&
    $("#panel h2")?.textContent.startsWith("Study tools")
  )
    dlg.close();
  let page = viewer.currentPageNumber;
  $("#paperSide")?.remove();
  let side = document.createElement("div");
  side.id = "paperSide";
  side.innerHTML =
    '<div class="heading">Page ' +
    page +
    tool("Close notes", "$('#paperSide').remove()", "x") +
    "</div>" +
    memo(
      "Sticky note · saved locally",
      "pageNote",
      marks.find((x) => x.page === page && x.note)?.note,
    ) +
    caption("The original PDF stays unchanged.");
  $("#pages").append(side);
  icons();
  $("#pageNote").oninput = (e) => {
    marks = marks.filter((x) => x.page !== page || !x.note);
    if (e.target.value) marks.push({ page, note: e.target.value });
    saveMarks();
  };
}
function startPen(mode) {
  penMode = mode;
  dlg.close();
  $("#viewer").classList.add("penmode");
  toast("Drawing mode", "Open Study tools to return to reading.");
}
$("#viewer").addEventListener("pointerdown", (e) => {
  if (!penMode) return;
  let page = e.target.closest(".page");
  if (!page) return;
  let n = +page.dataset.pageNumber,
    v = viewer.getPageView(n - 1),
    b = page.getBoundingClientRect();
  const point = (ev) =>
    v.viewport.convertToPdfPoint(
      ev.clientX - b.left - page.clientLeft,
      ev.clientY - b.top - page.clientTop,
    );
  let [x, y] = point(e);
  if (penMode === "eraser") {
    let index = marks.findLastIndex(
      (m) =>
        m.page === n &&
        (m.path?.some(([a, b]) => Math.hypot(x - a, y - b) < 12) ||
          m.boxes?.some(
            ([a, b, c, d]) =>
              x >= Math.min(a, c) &&
              x <= Math.max(a, c) &&
              y >= Math.min(b, d) &&
              y <= Math.max(b, d),
          )),
    );
    if (index >= 0) {
      marks.splice(index, 1);
      saveMarks();
    }
    return;
  }
  page.setPointerCapture(e.pointerId);
  let stroke = { page: n, path: [[x, y]], color: "#c14436" };
  marks.push(stroke);
  page.onpointermove = (event) => {
    stroke.path.push(point(event));
    drawPage(n);
  };
  page.onpointerup = page.onpointercancel = () => {
    page.onpointermove = page.onpointerup = page.onpointercancel = null;
    redoMarks = [];
    saveMarks();
  };
});
async function pageAI() {
  let page = viewer.currentPageNumber,
    content = await (await doc.getPage(page)).getTextContent();
  feature(
    "study",
    "editNote", -1,
    content.items
      .map((x) => x.str)
      .join(" ")
      .slice(0, 8500),
    "Page " + page,
  );
}
async function exportPaper() {
  try {
    if (!window.PDFLib) await lazyScript("pdf/pdf-lib.min.js");
    let f = await PDFLib.PDFDocument.load(await currentFile.arrayBuffer());
    for (let m of marks) {
      let p = f.getPage(m.page - 1),
        color = PDFLib.rgb(
          ...(m.color || "#d4bc92")
            .slice(1)
            .match(/../g)
            .map((x) => parseInt(x, 16) / 255),
        );
      for (let [a, b, c, d] of m.boxes || [])
        p.drawRectangle({
          x: Math.min(a, c),
          y: Math.min(b, d),
          width: Math.abs(a - c),
          height: m.line ? 1.5 : Math.abs(b - d),
          opacity: m.line ? 1 : 0.4,
          color,
        });
      if (m.path)
        for (let i = 1; i < m.path.length; i++) {
          let [x, y] = m.path[i - 1],
            [xx, yy] = m.path[i];
          p.drawLine({
            start: { x, y },
            end: { x: xx, y: yy },
            color,
            thickness: 2,
          });
        }
      if (m.note) {
        let ctx = f.context;
        let annotation = ctx.obj({
          Type: "Annot",
          Subtype: "Text",
          Rect: [20, 40, 40, 60],
          Contents: PDFLib.PDFHexString.fromText(m.note),
          Name: "Note",
          C: [0.9, 0.76, 0.4],
        });
        p.node.addAnnot(ctx.register(annotation));
      }
    }
    download(
      new Blob([await f.save()], { type: "application/pdf" }),
      "Marked-" + pdfName(),
    );
  } catch (e) {
    error("Could not write a copy. Protected PDFs may not support export.");
  }
}
restorePaper();
$("#viewer").addEventListener("pointerup", () => {
  if (!penMode && reading) captureText();
});
