let reading = false,
  doc = null,
  viewer,
  bus,
  links,
  findCtrl,
  currentFile,
  meta,
  ready = false,
  pickCallback,
  loadingTask,
  scrollDelay,
  observer,
  library;
const pdfName = () => currentFile?.name || "";
function openPDF() {
  if (doc) showPDF();
  else pdfPanel();
}
function pdfPanel() {
  panel(
    "Open PDF",
    btn(
      "Choose a PDF",
      "pickCallback=null;$('#file').click()",
      "file-up",
      "wide primary",
    ) +
      "<p>Or drop a PDF anywhere. Recent papers stay in this browser only.</p>" +
      S.recent
        .map(
          (f, i) =>
            "<article><div>" +
            btn(f.name, "reopen(" + i + ")") +
            "<small>Page " +
            f.page +
            " · " +
            new Date(f.opened).toLocaleDateString() +
            "</small></div>" +
            tool("Forget PDF", "forget(" + i + ")", "trash-2") +
            "</article>",
        )
        .join("") +
      btn("Mock exam", "exam()", "graduation-cap", "wide"),
  );
}
async function forget(i) {
  if (!confirm("Remove this PDF and its saved position?")) return;
  let f = S.recent[i];
  await storeFile("delete", key + ".ink." + f.id).catch(storageError);
  if (meta === f) await closePDF();
  await storeFile("delete", f.id).catch(storageError);
  S.recent.splice(i, 1);
  save();
  pdfPanel();
}
async function reopen(i) {
  let f = await storeFile("get", S.recent[i].id).catch(() => null);
  if (f) loadPDF(f, null, true);
  else error("Reselect this file to restore its position.");
}
$("#file").onchange = (e) => {
  let f = e.target.files[0];
  if (f) loadPDF(f, pickCallback);
  pickCallback = null;
  e.target.value = "";
};
$("#file").oncancel = () => (pickCallback = null);
document.ondragover = (e) => e.preventDefault();
document.ondrop = (e) => {
  if (!entered || !e.dataTransfer.files.length) return;
  e.preventDefault();
  let f = e.dataTransfer.files[0];
  if (f?.type.startsWith("image/")) upload(e.dataTransfer.files);
  else if (f) loadPDF(f);
};
async function setupPDF() {
  if (viewer) return;
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "pdf/pdf_viewer.css";
  const loaded = new Promise((ok, fail) => {
    css.onload = ok;
    css.onerror = fail;
  });
  document.head.prepend(css);
  library = await import("./pdf/pdf.min.mjs");
  library.GlobalWorkerOptions.workerSrc = "./pdf/pdf.worker.min.mjs";
  const { PDFViewer, EventBus, PDFLinkService, PDFFindController } =
    await import("./pdf/pdf_viewer.mjs");
  await loaded;
  bus = new EventBus();
  links = new PDFLinkService({ eventBus: bus, externalLinkTarget: 2 });
  findCtrl = new PDFFindController({ eventBus: bus, linkService: links });
  viewer = new PDFViewer({
    container: $("#scroll"),
    viewer: $("#viewer"),
    eventBus: bus,
    linkService: links,
    findController: findCtrl,
    maxCanvasPixels: canvasLimit(),
    annotationMode: 0,
  });
  links.setViewer(viewer);
  bus.on("pagechanging", (e) => {
    if ($("#page")) $("#page").value = e.pageNumber;
  });
  bus.on("scalechanging", (e) => {
    if ($("#zoom")) $("#zoom").value = Math.round(e.scale * 100);
  });
  bus.on("updatefindmatchescount", (e) => {
    if ($("#found"))
      $("#found").textContent =
        e.matchesCount.current + " / " + e.matchesCount.total;
  });
  bus.on("updatefindcontrolstate", (e) => {
    if ($("#found"))
      $("#found").textContent =
        e.state === 1
          ? "No matches"
          : e.state === 3
            ? "Searching…"
            : e.matchesCount.current + " / " + e.matchesCount.total;
  });
  // Short bursts of scrolling reuse the current raster instead of starting offscreen renders.
  const force = viewer.forceRendering.bind(viewer);
  viewer.forceRendering = (visible) => {
    if (!reading || !doc) return false;
    if (S.p.performance !== "Quality") {
      const ids = visible?.ids;
      if (ids)
        for (const page of viewer.getCachedPageViews()) {
          if (
            !ids.has(page.id) &&
            Math.abs(viewer.currentPageNumber - page.id) > (S.p.low ? 1 : 2) &&
            page.renderingState !== 0
          )
            page.reset();
        }
    }
    return force(visible);
  };
  $("#scroll").onscroll = () => {
    clearTimeout(scrollDelay);
    scrollDelay = setTimeout(remember, 350);
  };
}
function remember() {
  if (!ready || !reading || !meta || !doc) return;
  const pos = {
    x: $("#scroll").scrollLeft,
    y: $("#scroll").scrollTop,
    page: viewer.currentPageNumber,
    scale: viewer.currentScaleValue,
    rotation: viewer.pagesRotation,
    width: $("#scroll").clientWidth,
  };
  if (Object.keys(pos).every((k) => meta[k] === pos[k])) return;
  Object.assign(meta, pos);
  save(true);
}
let busy = false;
async function loadPDF(file, callback, reopened = false) {
  if (busy || !entered) return;
  if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf")
    return toast("Choose a PDF file");
  busy = true;
  dlg.close();
  toast("Opening paper", file.name, 1.5);
  let task;
  try {
    await setupPDF();
    task = library.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
      cMapUrl: "./pdf/cmaps/",
      cMapPacked: true,
      standardFontDataUrl: "./pdf/standard_fonts/",
      isEvalSupported: false,
    });
    task.onPassword = (update) => {
      let pass = prompt("PDF password");
      if (pass) update(pass);
      else task.destroy();
    };
    let loaded = await task.promise;
    if (doc) await closePDF();
    loadingTask = task;
    doc = loaded;
    currentFile = file;
    let id = (key === "stilltime.v2" ? "" : key) + "pdf-" + doc.fingerprints[0];
    meta = S.recent.find((x) => x.id === id) || {
      id,
      page: 1,
      scale: "page-width",
      rotation: 0,
    };
    meta.opened = Date.now();
    meta.name = file.name;
    S.recent = [meta, ...S.recent.filter((x) => x.id !== id)];
    if (!reopened)
      storeFile("put", id, file).catch(() =>
        toast("PDF available for this visit", "Reselect the file next time."),
      );
    if (S.run) S.run.pdf = file.name;
    save();
    toolbar();
    showPDF();
    const initialized = new Promise((ok) =>
      bus.on("pagesinit", ok, { once: true }),
    );
    links.setDocument(doc);
    viewer.setDocument(doc);
    await initialized;
    viewer.pagesRotation = meta.rotation;
    viewer.currentScaleValue = meta.scale;
    viewer.currentPageNumber = Math.min(meta.page, doc.numPages);
    await new Promise((ok) => requestAnimationFrame(ok));
    if (meta.width === $("#scroll").clientWidth)
      $("#scroll").scrollTo(meta.x, meta.y);
    ready = true;
    if (window.restorePaper) restorePaper();
    else await feature("paper");
    viewer.update();
    callback?.();
  } catch (e) {
    if (task && loadingTask !== task) await task.destroy().catch(() => {});
    console.warn(e);
    toast(
      "Could not open this PDF",
      "Check the file or password and try again.",
    );
  } finally {
    busy = false;
  }
}
function showPDF() {
  compact = false;
  if(!reading)window.studyEvent?.("pdf_open");
  reading = true;
  refresh();
  requestAnimationFrame(() => viewer?.update());
}
async function closePDF() {
  remember();
  window.clearPaper?.();
  ready = false;
  observer?.disconnect();
  clearTimeout(scrollDelay);
  all("#thumbs button").forEach(releaseThumb);
  $("#thumbs").hidden = true;
  $("#thumbs").replaceChildren();
  $("#searchbar").hidden = true;
  viewer?.setDocument(null);
  links?.setDocument(null);
  doc = null;
  meta = null;
  currentFile = null;
  expandClock();
  await loadingTask?.destroy();
}
function toolbar() {
  const field = (id, l, v, fn) =>
    `<input type="number" id="${id}" title="${l}" aria-label="${l}" value="${v}" onchange="${fn}" onkeydown="if(event.key==='Enter')this.blur()">`;
  $("#toolbar").innerHTML =
    tool("Study tools", "feature('paper','paperTools')", "highlighter") +
    tool("Focus Island", "floatTimer()", "picture-in-picture-2") +
    tool("Thumbnails", "thumbs()", "panel-left") +
    tool("Previous page", "pageBy(-1)", "chevron-left") +
    field("page", "Page", 1, "goPage(+this.value)") +
    " / " +
    doc.numPages +
    tool("Next page", "pageBy(1)", "chevron-right") +
    tool("Zoom out", "zoomBy(-1)", "minus") +
    field("zoom", "Zoom percent", 100, "scalePDF(+this.value/100)") +
    "%" +
    tool("Zoom in", "zoomBy(1)", "plus") +
    tool("Fit width", "scalePDF('page-width')", "move-horizontal") +
    tool("Fit page", "scalePDF('page-fit')", "scan") +
    tool("Rotate", "rotatePDF()", "rotate-cw") +
    tool("Find text", "searchPDF()", "search") +
    tool("Reading options", "readerOptions()", "ellipsis") +
    tool("Mock exam", "exam()", "graduation-cap") +
    tool("Checkpoints", "points()", "flag") +
    tool("Music", "music()", "music-2") +
    tool("Fullscreen", "full()", "maximize") +
    tool("Close PDF", "closePDF()", "x");
  $("#searchbar").innerHTML =
    '<input type="search" id="query" placeholder="Find in paper" aria-label="Search text" oninput="findText()" onkeydown="if(event.key===\'Enter\')findText(true)"><small id="found"></small>' +
    tool("Previous match", "findText(true,true)", "arrow-up") +
    tool("Next match", "findText(true)", "arrow-down") +
    tool("Close search", "searchPDF()", "x");
  icons();
}
function goPage(n) {
  viewer.currentPageNumber = Math.max(1, Math.min(doc.numPages, Math.round(n)));
  $("#page").value = viewer.currentPageNumber;
}
function pageBy(n) {
  goPage(viewer.currentPageNumber + n);
}
function zoomBy(n) {
  scalePDF(viewer.currentScale + n * 0.15);
}
function scalePDF(n) {
  if (typeof n === "number")
    viewer.updateScale({
      scaleFactor: Math.min(5, Math.max(0.2, n)) / viewer.currentScale,
      drawingDelay: 160,
    });
  else viewer.currentScaleValue = n;
  $("#zoom").value = Math.round(viewer.currentScale * 100);
  remember();
}
function rotatePDF() {
  viewer.pagesRotation = (viewer.pagesRotation + 90) % 360;
  remember();
}
function searchPDF() {
  let el = $("#searchbar");
  el.hidden = !el.hidden;
  if (el.hidden) {
    bus.dispatch("findbarclose", { source: window });
    return;
  }
  $("#query").focus();
  const current = doc;
  (async () => {
    for (let i = 1; i <= current.numPages; i++) {
      if (current !== doc || el.hidden) return;
      if (
        (await (await current.getPage(i)).getTextContent()).items.some((x) =>
          x.str?.trim(),
        )
      )
        return;
    }
    $("#found").textContent = "No searchable text. OCR unavailable.";
  })().catch(() => {});
}
function findText(again = false, prev = false) {
  bus.dispatch("find", {
    source: window,
    type: again ? "again" : "",
    query: val("query"),
    phraseSearch: true,
    highlightAll: true,
    findPrevious: prev,
    caseSensitive: false,
    entireWord: false,
  });
}
function thumbs() {
  const root = $("#thumbs");
  root.hidden = !root.hidden;
  if (root.hidden) {
    observer?.disconnect();
    all("#thumbs button").forEach(releaseThumb);
    return;
  }
  if (root.children.length) {
    for (const b of root.children) observer.observe(b);
    return;
  }
  observer = new IntersectionObserver(
    (entries) =>
      entries.forEach(async (e) => {
        let b = e.target;
        if (!e.isIntersecting) {
          releaseThumb(b);
          return;
        }
        try {
          const ticket = (b.ticket = {});
          let page = await doc.getPage(+b.dataset.n);
          if (ticket !== b.ticket || !b.isConnected || root.hidden) return;
          let canvas = document.createElement("canvas"),
            viewport = page.getViewport({
              scale: 95 / page.getViewport({ scale: 1 }).width,
            });
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          b.prepend(canvas);
          b.task = page.render({
            canvasContext: canvas.getContext("2d"),
            viewport,
          });
          await b.task.promise;
        } catch {}
      }),
    { root },
  );
  for (let i = 1; i <= doc.numPages; i++) {
    let b = document.createElement("button");
    b.dataset.n = i;
    b.textContent = i;
    b.onclick = () => goPage(i);
    root.append(b);
    observer.observe(b);
  }
}
function readerOptions() {
  panel(
    "Reading options",
    "<p>" +
      esc(pdfName()) +
      '</p><div class="wrap">' +
      btn("Search", "dlg.close();searchPDF()", "search") +
      btn("Fit width", "scalePDF('page-width');dlg.close()") +
      btn("Fit page", "scalePDF('page-fit');dlg.close()") +
      btn("Mock exam", "exam()", "graduation-cap") +
      btn("Checkpoints", "points()", "flag") +
      btn("Music", "dlg.close();music()", "music-2") +
      btn("Actual size", "scalePDF(1);dlg.close()") +
      btn(
        "Light / dark",
        "$('#reader').classList.toggle('light');dlg.close()",
      ) +
      btn(
        "Invert page",
        "$('#viewer').classList.toggle('invert');dlg.close()",
      ) +
      btn("Download", "download(currentFile,pdfName())", "download") +
      btn("Replace PDF", "pdfPanel()", "file-up") +
      btn("Close PDF", "dlg.close();closePDF()", "x") +
      "</div><h3>Floating clock</h3>" +
      floatOptions(),
  );
}
// Re-fit only when the available width changes, never on a simple view switch.
let previousWidth = 0;
new ResizeObserver((entries) => {
  const width = entries[0].contentRect.width;
  if (!reading || !width || !viewer) return;
  if (
    ready &&
    width !== previousWidth &&
    ["page-width", "page-fit"].includes(viewer.currentScaleValue)
  )
    viewer.currentScaleValue = viewer.currentScaleValue;
  previousWidth = width;
}).observe($("#area"));

function releaseThumb(b) {
  b.ticket = null;
  b.task?.cancel();
  b.task = null;
  const c = b.querySelector("canvas");
  if (c) {
    c.width = 0;
    c.height = 0;
    c.remove();
  }
}
function canvasLimit() {
  return S.p.low ? 1000000 : S.p.performance === "Quality" ? 6000000 : 1900000;
}
function tunePDF() {
  if (!viewer) return;
  viewer.maxCanvasPixels = canvasLimit();
  for (let i = 0; i < (doc?.numPages || 0); i++) {
    const v = viewer.getPageView(i);
    if (v) v.maxCanvasPixels = viewer.maxCanvasPixels;
  }
}
