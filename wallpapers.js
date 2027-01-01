const groups = {
  "All Themes": [],
  Favourites: [],
  "My Wallpapers": [],
  "Solid Colors": ["black", "blue", "white"],
  Nature: ["country", "night", "forest", "lake", "sea", "snow", "peaks"],
  Night: ["dusk", "rain", "space", "city", "blue"],
  Minimal: ["kaizen", "japan", "white", "black"],
  "Study Rooms": ["cozy", "books"],
};
const adjustments = [
  "brightness",
  "shade",
  "blur",
  "contrast",
  "saturation",
  "fit",
  "zoom",
  "posX",
  "posY",
  "color",
  "accent",
  "clockOpacity",
  "buttonAlpha",
  "alpha",
];
const wallItem = (k) => S.walls.find((w) => w.id === k),
  wallLabel = (k) => wallItem(k)?.name || themesList[k];
let wallpaper = "",
  paintToken = 0,
  group = "All Themes",
  spin,
  previewObserver,
  blurJob,
  blurDelay,
  wallFrame;
const urlCache = new Map(),
  tinyUrls = new Map();
function cache(map, k, blob, max) {
  if (map.has(k)) return map.get(k);
  const src = URL.createObjectURL(blob);
  map.set(k, src);
  if (map.size > max) {
    const key = map.keys().next().value;
    URL.revokeObjectURL(map.get(key));
    map.delete(key);
  }
  return src;
}
function processImage(file, params = {}) {
  return new Promise((ok, fail) => {
    let worker = new Worker("image-worker.js");
    if (params.blur) blurJob = worker;
    worker.onmessage = (e) =>
      e.data.error ? fail(Error("Image could not be decoded")) : ok(e.data);
    worker.onerror = () => {
      worker.terminate();
      fail(Error("Image processing unavailable"));
    };
    worker.postMessage({ file, ...params });
  });
}
function original(k) {
  return k + (["dusk", "country"].includes(k) ? ".webp" : ".jpg");
}
function pathFor(k, level = S.p.performance) {
  if (solid[k]) return "";
  if (wallItem(k) || k === "custom") return urlCache.get(k + level);
  return level === "Quality"
    ? original(k)
    : (level === "Performance" ? "lite/" : "medium/") + k + ".webp";
}
async function loadWall(k, level) {
  let src = pathFor(k, level);
  if (src) return src;
  const blob = await storeFile("get", k === "custom" ? "custom" : k + level);
  if (!blob) throw Error("Missing wallpaper");
  return cache(urlCache, k + level, blob, 5);
}
function applyScene(url, blurred = false) {
  const p = S.p,
    scene = $("#scene");
  wallpaper = url;
  const bg = solid[p.theme] || 'url("' + url + '")';
  if (scene.dataset.src !== bg) {
    scene.style.background = bg;
    scene.dataset.src = bg;
  }
  if (!solid[p.theme]) {
    scene.style.backgroundRepeat = "no-repeat";
    scene.style.backgroundSize =
      { Contain: "contain", Fill: "100% 100%", Center: "auto" }[p.fit] ||
      "cover";
    scene.style.backgroundPosition = p.posX + "% " + p.posY + "%";
    scene.style.transformOrigin = p.posX + "% " + p.posY + "%";
    scene.style.transform = "scale(" + p.zoom / 100 + ")";
  } else scene.style.transform = "";
  const effects = [];
  if (p.brightness !== 100) effects.push("brightness(" + p.brightness + "%)");
  if (p.saturation !== 100) effects.push("saturate(" + p.saturation + "%)");
  if (p.contrast !== 100) effects.push("contrast(" + p.contrast + "%)");
  scene.style.filter = effects.join(" ") || "none";
  if (!blurred) matchWordmark();
  editPreview();
}
let lastScene = "";
function displayWall() {
  const p = S.p,
    k = p.theme,
    level = p.performance;
  const signature = [
    k,
    level,
    p.blur,
    p.brightness,
    p.saturation,
    p.shade,
    p.contrast,
    p.fit,
    p.zoom,
    p.posX,
    p.posY,
  ].join(":");
  if (signature === lastScene) return;
  lastScene = signature;
  const token = ++paintToken;
  clearTimeout(blurDelay);
  blurJob?.terminate();
  const place = (src) => {
    if (token !== paintToken) return;
    const size =
      level === "Performance" ? 720 : level === "Balanced" ? 1100 : 1600;
    const id = k + level + ":" + size + ":" + p.blur;
    if (p.blur && src && urlCache.has(id)) {
      applyScene(urlCache.get(id));
      return;
    }
    applyScene(src);
    if (!p.blur || !src) return;
    blurDelay = setTimeout(async () => {
      try {
        const file = await (await fetch(src)).blob();
        if (token !== paintToken) return;
        const result = await processImage(file, {
          width: size,
          blur: (p.blur * size) / Math.max(innerWidth, 800),
        });
        if (token === paintToken)
          applyScene(cache(urlCache, id, result.image, 5), true);
      } catch {
        if (token === paintToken)
          toast("Blur unavailable", "Try another wallpaper.");
      }
    }, 180);
  };
  let src = pathFor(k);
  if (src || solid[k]) place(src || "");
  else
    loadWall(k, level)
      .then(place)
      .catch(() => {
        if (token === paintToken) {
          toast(
            "Wallpaper unavailable",
            "Please select the original image again.",
          );
          S.p.theme = "kaizen";
          paint();
        }
      });
}
function snapshotWall() {
  const w = wallItem(S.p.theme);
  if (w) w.adjust = Object.fromEntries(adjustments.map((k) => [k, S.p[k]]));
}
function choose(k, close = true) {
  if (!wallLabel(k)) return;
  snapshotWall();
  const light = ["white", "japan"].includes(k);
  const base = Object.fromEntries(adjustments.map((k) => [k, defaults[k]]));
  Object.assign(
    S.p,
    base,
    {
      theme: k,
      color: light ? "#192033" : defaults.color,
      accent: light ? "#192033" : defaults.accent,
      shade: solid[k] || k === "dusk" ? 0 : 32,
    },
    wallItem(k)?.adjust,
  );
  save();
  paint();
  if (close) dlg.close();
}
function rotationTimer() {
  clearTimeout(spin);
  const mins = {
    "15 minutes": 15,
    "30 minutes": 30,
    "1 hour": 60,
    Daily: 1440,
  }[S.p.rotation];
  if (mins)
    spin = setTimeout(() => {
      rotateWallpaper();
      rotationTimer();
    }, mins * 60000);
}
function rotateWallpaper() {
  let pool = S.favorites.filter((k) => wallLabel(k));
  if (!pool.length)
    pool = [...Object.keys(themesList), ...S.walls.map((w) => w.id)];
  choose(pool[(pool.indexOf(S.p.theme) + 1) % pool.length], false);
}
function wallCard(k) {
  const custom = wallItem(k),
    fav = S.favorites.includes(k),
    active = k === S.p.theme;
  const label = wallLabel(k);
  const img = solid[k]
    ? '<span class="solid" style="background:' + solid[k] + '"></span>'
    : '<img alt="" loading="lazy" decoding="async" ' +
      (custom ? 'data-tiny="' + k + '"' : 'src="thumb/' + k + '.webp"') +
      ">";
  return `<div class="wallCard ${active ? "selected" : ""}"><button class="applyWall" aria-label="${esc(label)}" title="Apply ${esc(label)}" onclick="choose('${k}')">${img}<span class="wallName">${active ? "✓ " : ""}${esc(label)}</span></button><div>${tool(fav ? "Unfavourite" : "Favourite", "star('" + k + "')", fav ? "heart-off" : "heart")}${tool("Preview " + label, "previewWall('" + k + "')", "expand")}</div></div>`;
}
function themes(tab = "All Themes") {
  group = tab;
  let keys = [...S.walls.map((w) => w.id), ...Object.keys(themesList)];
  if (tab === "Favourites") keys = S.favorites.filter((k) => wallLabel(k));
  else if (tab === "My Wallpapers") keys = S.walls.map((w) => w.id);
  else if (groups[tab]?.length) keys = groups[tab];
  panel(
    "Themes",
    '<div class="wrap">' +
      btn("Upload Wallpaper", "$('#wall').click()", "upload", "primary") +
      btn("Customize", "customize()", "sliders-horizontal") +
      btn("Live & presets", "feature('studio','studio')", "sparkles") +
      tool("Reset theme", "resetTheme()", "rotate-ccw") +
      '</div><input type="file" multiple id="wall" accept="image/jpeg,image/png,image/webp,image/avif,image/bmp,image/gif" hidden onchange="upload(this.files)"><div class="wrap categories">' +
      Object.keys(groups)
        .map((t) =>
          btn(t, "themes('" + t + "')", "", t === tab ? "primary" : ""),
        )
        .join("") +
      '</div><div class="gallery">' +
      (keys.map(wallCard).join("") ||
        "<p>Drop images here or use Upload Wallpaper. Files stay on this device.</p>") +
      "</div>" +
      pref("rotation", "Rotate favourites or all themes", [
        "Off",
        "15 minutes",
        "30 minutes",
        "1 hour",
        "Daily",
        "New session",
      ]),
    "themes",
  );
  previewObserver?.disconnect();
  previewObserver = new IntersectionObserver(
    (entries) =>
      entries.forEach(async ({ target, isIntersecting }) => {
        if (!isIntersecting) return;
        previewObserver.unobserve(target);
        const k = target.dataset.tiny;
        try {
          const blob = tinyUrls.has(k)
            ? null
            : await storeFile("get", k === "custom" ? "custom" : k + "thumb");
          if (target.isConnected) target.src = cache(tinyUrls, k, blob, 48);
        } catch {
          target.alt = "Reselect wallpaper";
        }
      }),
    { root: dlg, rootMargin: "120px" },
  );
  all("[data-tiny]").forEach((img) => previewObserver.observe(img));
}
dlg.addEventListener("close", () => previewObserver?.disconnect());
function star(k) {
  let f = S.favorites,
    i = f.indexOf(k);
  if (i < 0) f.push(k);
  else f.splice(i, 1);
  save();
  const y = dlg.scrollTop;
  themes(group);
  dlg.scrollTop = y;
}
async function previewWall(k) {
  const mine = wallItem(k);
  panel(
    wallLabel(k),
    '<div id="wallPreview"></div><div class="wrap">' +
      btn("Apply", "choose('" + k + "')", "check", "primary") +
      btn(
        "Adjust",
        "choose('" + k + "',false);customize()",
        "sliders-horizontal",
      ) +
      (mine
        ? btn("Rename", "renameWall('" + k + "')", "pencil") +
          btn("Delete", "deleteWall('" + k + "')", "trash-2") +
          btn("Reset adjustments", "resetWall('" + k + "')")
        : "") +
      btn("Gallery", "themes(group)", "grid-2x2") +
      "</div>",
    "preview",
  );
  const target = $("#wallPreview");
  try {
    target.style.background =
      solid[k] ||
      'url("' +
        (await loadWall(k, S.p.performance)) +
        '") center/contain no-repeat';
  } catch {
    target.textContent = "Please reselect the original image.";
  }
}
function renameWall(k) {
  const w = wallItem(k),
    n = prompt("Wallpaper name", w.name)?.trim();
  if (n) {
    w.name = n.slice(0, 100);
    save();
    previewWall(k);
  }
}
function resetWall(k = S.p.theme) {
  if (!confirm("Reset this wallpaper’s adjustments?")) return;
  if (wallItem(k)) delete wallItem(k).adjust;
  if (S.p.theme === k) {
    S.p.theme = "";
    choose(k, false);
  }
  save();
  if (panelKind === "custom") customize();
  else previewWall(k);
}
const variants = ["thumb", "Performance", "Balanced", "Quality"];
async function deleteWall(k) {
  if (!confirm("Delete this wallpaper from this browser?")) return;
  try {
    if (S.p.theme === k) choose("kaizen", false);
    for (const id of k === "custom" ? ["custom"] : variants.map((v) => k + v))
      await storeFile("delete", id);
    for (const map of [urlCache, tinyUrls])
      for (const [id, url] of map)
        if (id.startsWith(k)) {
          URL.revokeObjectURL(url);
          map.delete(id);
        }
    S.walls = S.walls.filter((w) => w.id !== k);
    S.favorites = S.favorites.filter((x) => x !== k);
    save();
    themes("My Wallpapers");
  } catch {
    toast("Could not remove wallpaper", "Check browser storage.");
  }
}
let importing = false;
async function upload(files) {
  if (importing) return;
  const list = Array.from(files);
  if (!list.length) return;
  importing = true;
  let last,
    bad = 0;
  try {
    const button = dlg.querySelector('[title="Upload Wallpaper"]');
    for (const [i, f] of list.entries()) {
      if (button)
        button.textContent = "Optimizing " + (i + 1) + " / " + list.length;
      const id = "wall-" + uid();
      try {
        if (!/^image\/(jpeg|png|webp|avif|bmp|gif)$/.test(f.type))
          throw Error();
        if (f.size > 70e6) throw Error("File too large");
        const result = await processImage(f);
        for (const v of variants) await storeFile("put", id + v, result[v]);
        S.walls.unshift({
          id,
          name: f.name.replace(/\.[^.]+$/, "").slice(0, 100),
        });
        last = id;
        save();
      } catch {
        bad++;
        await Promise.allSettled(
          variants.map((v) => storeFile("delete", id + v)),
        );
      }
    }
    if (last) {
      await loadWall(last, S.p.performance).catch(() => null);
      choose(last, panelKind === "themes");
      toast("Wallpaper saved", "Find it in My Wallpapers.");
    } else if (panelKind === "themes") themes(group);
    if (bad)
      toast(
        "Could not import " + bad + " image(s)",
        "Use a valid JPG, PNG, WebP, AVIF or BMP and check free browser storage.",
      );
  } finally {
    importing = false;
  }
}
function dragImage(el) {
  el.onpointerdown = (e) => {
    const { posX, posY } = S.p;
    el.setPointerCapture(e.pointerId);
    el.onpointermove = (ev) => {
      for (const [k, v] of [
        ["posX", posX + (e.clientX - ev.clientX) * 0.32],
        ["posY", posY + (e.clientY - ev.clientY) * 0.32],
      ]) {
        S.p[k] = Math.round(Math.min(100, Math.max(0, v)));
        $("#opt" + k).value = S.p[k];
      }
      previewChange();
    };
    el.onlostpointercapture = () => {
      el.onpointermove = null;
      flushPrefs();
    };
  };
}
let prefDelay;
function flushPrefs() {
  clearTimeout(prefDelay);
  prefDelay = null;
  snapshotWall();
  save();
}
function previewChange() {
  if (!wallFrame)
    wallFrame = requestAnimationFrame(() => {
      wallFrame = 0;
      paint();
      editPreview();
    });
  clearTimeout(prefDelay);
  prefDelay = setTimeout(flushPrefs, 240);
}
function editPreview() {
  const el = $("#crop");
  if (!el) return;
  const scene = $("#scene");
  el.firstElementChild.style.cssText = scene.style.cssText;
  el.style.setProperty("--overlay", S.p.shade + "%");
}
window.addEventListener("pagehide", () => {
  if (prefDelay) flushPrefs();
});
