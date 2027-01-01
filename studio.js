const scenes3 = [
  "Off",
  "Drifting sky",
  "Rainfall",
  "Snowfall",
  "Fireflies",
  "Sakura",
  "My video",
];
let liveSrc,
  liveToken = 0,
  liveState = "",
  sleepMix,
  mixerMaster,
  activeSounds = {},
  mixerVol = 65,
  mixerMuted = false;
const lookKeys = [
  ...new Set([
    ...adjustments,
    "theme",
    "shape",
    "size",
    "font",
    "weight",
    "position",
    "style",
    "progress",
    "digits",
    "separator",
    "surface",
    "supporting",
    "motionScene",
    "videoSpeed",
  ]),
];
function studio() {
  panel(
    "Appearance studio",
    pills(
      btn("Wallpapers", "themes()", "image") +
        btn("My wallpapers", "themes('My Wallpapers')", "folder") +
        btn("Colors & clock", "customize()", "palette") +
        btn("Ambient mixer", "ambient()", "headphones"),
    ) +
      section("Live backgrounds") +
      caption(
        "Lightweight effects over the selected image. Performance mode and reduced motion use the still background.",
      ) +
      pref("motionScene", "Scene", scenes3) +
      pref("videoSpeed", "Video speed", ["0.5", "0.75", "1", "1.25", "1.5"]) +
      '<label>Local video · MP4 or WebM<input type="file" accept="video/mp4,video/webm" onchange="useVideo(this.files[0])"></label>' +
      section("Personal presets") +
      pills(
        btn("Save this look", "saveLook()", "plus", "primary") +
          btn("Original KAIZEN", "originalLook()", "rotate-ccw"),
      ) +
      S.looks
        .map(
          (x, i) =>
            "<article>" +
            btn(x.name, "applyLook(" + i + ")") +
            tool("Delete", "removeItem(S.looks," + i + ",studio)", "trash-2") +
            "</article>",
        )
        .join(""),
  );
}
function applyLook(i) {
  let look = S.looks[i].values;
  for (let k of lookKeys) if (Object.hasOwn(look, k)) S.p[k] = look[k];
  save();
  paint();
  refresh();
  dlg.close();
}
function saveLook() {
  let name = prompt("Name this look");
  if (!name) return;
  S.looks.push({
    id: uid(),
    name,
    values: Object.fromEntries(lookKeys.map((k) => [k, S.p[k]])),
  });
  save();
  studio();
}
function originalLook() {
  for (let k of lookKeys) if (Object.hasOwn(defaults, k)) S.p[k] = defaults[k];
  save();
  paint();
  refresh();
  dlg.close();
}
async function useVideo(file) {
  if (
    !file ||
    !["video/mp4", "video/webm"].includes(file.type) ||
    file.size > 150e6
  )
    return error("Choose MP4 or WebM up to 150 MB.");
  try {
    await storeFile("put", key + ".video", file);
    liveState = "";
    S.p.motionScene = "My video";
    save();
    liveLayer();
    studio();
  } catch {
    error("Could not store the video on this device.");
  }
}
async function liveLayer() {
  let mode = S.p.motionScene,
    allow =
      !document.hidden &&
      S.p.motion &&
      !S.p.low &&
      !matchMedia("(prefers-reduced-motion:reduce)").matches &&
      !reading;
  let layer = $("#liveBg");
  if (!layer) {
    layer = document.createElement("div");
    layer.id = "liveBg";
    $("#snow").after(layer);
  }
  layer.hidden = !allow || mode === "Off";
  let v = layer.querySelector("video");
  if (mode === liveState) {
    if (v) {
      v.playbackRate = Number(S.p.videoSpeed);
      if (allow && v.paused) v.play().catch(() => {});
      else if (!allow && !v.paused) v.pause();
    }
    return;
  }
  liveState = mode;
  let token = ++liveToken;
  v?.pause();
  layer.replaceChildren();
  if (liveSrc) {
    URL.revokeObjectURL(liveSrc);
    liveSrc = null;
  }
  if (mode === "My video") {
    let blob = await storeFile("get", key + ".video");
    if (token !== liveToken) return;
    if (!blob) return toast("Choose a video in Studio");
    let player = document.createElement("video");
    player.muted = true;
    player.loop = true;
    player.playsInline = true;
    player.playbackRate = Number(S.p.videoSpeed);
    player.src = liveSrc = URL.createObjectURL(blob);
    layer.append(player);
    if (allow)
      player
        .play()
        .catch(() => toast("Video unavailable", "Using the still wallpaper."));
  } else if (mode !== "Off") {
    layer.dataset.effect = mode;
    for (let i = 0; i < (mode === "Drifting sky" ? 5 : 30); i++) {
      let b = document.createElement("b");
      b.style.cssText =
        "left:" +
        Math.random() * 100 +
        "%;animation-delay:-" +
        Math.random() * 30 +
        "s;opacity:" +
        (Math.random() * 0.6 + 0.25);
      layer.append(b);
    }
  }
}
document.addEventListener("visibilitychange", liveLayer);
const soundNames = [
  "Rain",
  "Heavy rain",
  "Thunder",
  "Ocean",
  "River",
  "Fireplace",
  "Library",
  "Café",
  "Forest",
  "Birds",
  "Wind",
  "Train",
  "Keyboard",
  "White noise",
  "Brown noise",
  "Pink noise",
];
// Short original, synthesized sound textures. The browser loops the buffer on its audio thread.
function synthSound(i) {
  const rate = 22050,
    length = rate * 7,
    b = audio.createBuffer(1, length, rate),
    out = b.getChannelData(0);
  let low = 0,
    pink = 0,
    burst = 0;
  for (let j = 0; j < length; j++) {
    const t = j / rate,
      w = Math.random() * 2 - 1;
    low = 0.978 * low + 0.022 * w;
    pink = 0.86 * pink + 0.14 * w;
    if (Math.random() < (i === 2 ? 0.00001 : i === 12 ? 0.00028 : 0.0011))
      burst = 1;
    burst *= i === 2 ? 0.99992 : 0.993;
    let wave = Math.sin((2 * Math.PI * t) / 7),
      chime =
        Math.sin(2 * Math.PI * (1650 * t + 18 * Math.sin(t * 16))) *
        Math.max(0, Math.sin(t * 7)) ** 10 *
        Math.max(0, wave);
    let x;
    switch (i) {
      case 0:
        x = 0.18 * w + 0.36 * pink + burst * w * 0.3;
        break;
      case 1:
        x = 0.18 * w + low * 1.2 + 0.7 * pink;
        break;
      case 2:
        x = low * burst * 3 + low * 0.1;
        break;
      case 3:
        x = (0.56 + 0.36 * wave) * (low * 2 + 0.5 * pink);
        break;
      case 4:
        x = 0.4 * pink + w * 0.06 + burst * 0.2 * Math.sin(t * 3700);
        break;
      case 5:
        x = low * 0.4 + w * burst * 0.7;
        break;
      case 6:
        x = pink * 0.09 + w * burst * 0.15;
        break;
      case 7:
        x = pink * 0.42 + low * 0.9 + burst * 0.09 * Math.sin(t * 4100);
        break;
      case 8:
        x = pink * 0.17 + low + 0.08 * chime;
        break;
      case 9:
        x = chime * 0.27;
        break;
      case 10:
        x = low * (1.3 + 0.6 * wave);
        break;
      case 11:
        x =
          low * 1.4 +
          pink * (0.15 + 0.46 * Math.max(0, Math.sin(t * 17)) ** 18);
        break;
      case 12:
        x = burst * (w * 0.32 + Math.sin(t * 1400) * 0.19);
        break;
      case 13:
        x = 0.32 * w;
        break;
      case 14:
        x = low * 2;
        break;
      default:
        x = 0.65 * pink + 0.35 * low + 0.045 * w;
    }
    out[j] = x * Math.min(1, j / 300, (length - j) / 300);
  }
  return b;
}
function soundLevel(i, v) {
  unlock();
  if (!audio) return;
  if (!mixerMaster) {
    mixerMaster = audio.createGain();
    mixerMaster.connect(audio.destination);
    mixMaster();
  }
  if (!activeSounds[i] && v) {
    let source = audio.createBufferSource(),
      gain = audio.createGain();
    source.buffer = synthSound(i);
    source.loop = true;
    gain.gain.value = 0;
    source.connect(gain).connect(mixerMaster);
    source.start();
    activeSounds[i] = { source, gain };
  }
  let o = activeSounds[i];
  if (!o) return;
  o.v = v;
  o.gain.gain.setTargetAtTime(v / 100, audio.currentTime, 0.08);
  if (!v) {
    o.source.stop(audio.currentTime + 0.4);
    o.source.onended = () => {
      o.source.disconnect();
      o.gain.disconnect();
    };
    delete activeSounds[i];
  }
}
function mixMaster() {
  if (mixerMaster)
    mixerMaster.gain.setTargetAtTime(
      mixerMuted ? 0 : mixerVol / 120,
      audio.currentTime,
      0.08,
    );
}
function stopMix() {
  clearTimeout(sleepMix);
  for (let i of Object.keys(activeSounds)) soundLevel(i, 0);
  if (panelKind === "mixer") ambient();
}
function onStudyEnd(r) {
  if (S.stopMix && !r.rest) stopMix();
}
function ambient() {
  panel(
    "Ambient mixer",
    caption("Synthesized soundscapes · mix at a comfortable volume.") +
      input(
        "Master",
        "mixVolume",
        mixerVol,
        "range",
        'oninput="mixerVol=+this.value;mixMaster()"',
      ) +
      pills(
        btn(
          mixerMuted ? "Unmute" : "Mute",
          "mixerMuted=!mixerMuted;mixMaster();ambient()",
          "volume-2",
        ) +
          btn("Stop all", "stopMix()", "square") +
          btn("Save mix", "saveMix()", "plus"),
      ) +
      grid(
        soundNames
          .map((s, i) =>
            input(
              s,
              "sound" + i,
              activeSounds[i]?.v || 0,
              "range",
              'oninput="soundLevel(' + i + ',+this.value)"',
            ),
          )
          .join(""),
      ) +
      check(
        "Stop at session end",
        "endMix",
        S.stopMix,
        "S.stopMix=this.checked;save()",
      ) +
      select(
        "Sleep timer · minutes",
        "sleepMix",
        ["Off", "15", "30", "45", "60", "90"],
        "Off",
        "clearTimeout(sleepMix);if(this.selectedIndex)sleepMix=setTimeout(stopMix,+this.value*60000)",
      ) +
      pills(
        S.mixes
          .map((x, i) => btn(x.name, "applyMix(" + i + ")", "play"))
          .join(""),
      ),
    "mixer",
  );
}
function saveMix() {
  let name = prompt("Mix name");
  if (name) {
    S.mixes.push({
      name,
      levels: soundNames.map((_, i) => activeSounds[i]?.v || 0),
    });
    save();
    ambient();
  }
}
function applyMix(i) {
  S.mixes[i].levels.forEach((v, j) => soundLevel(j, v));
  ambient();
}
function widget() {
  panel(
    "Notion widget",
    caption(
      "Use /embed in Notion and paste a URL from a publicly reachable HTTPS deployment. Private preview and laptop URLs work only where accessible.",
    ) +
      grid(
        select("Type", "widgetType", [
          "Countdown",
          "Pomodoro",
          "Stopwatch",
          "Clock",
          "Flip clock",
        ]) +
          input("Minutes", "widgetMinutes", 25, "number", "min=1 max=1440") +
          input("Background", "widgetBg", "#0b0b0d", "color") +
          input("Accent", "widgetColor", "#d4bc92", "color") +
          select("Size", "widgetSize", ["Small", "Medium", "Large"], "Medium") +
          select("Style", "widgetStyle", ["Minimal", "Bold", "Monospace"]),
      ) +
      '<iframe id="widgetPreview" title="Timer preview"></iframe>' +
      input("Embed URL", "widgetUrl", "", "text", "readonly") +
      btn(
        "Copy link",
        "navigator.clipboard.writeText(val('widgetUrl')).then(()=>toast('Copied')).catch(failUI)",
        "copy",
        "wide primary",
      ),
  );
  function updateWidget() {
    let url = new URL("./widget.html", location.href);
    url.search = new URLSearchParams(
      Object.fromEntries(
        ["Type", "Minutes", "Bg", "Color", "Size", "Style"].map((k) => [
          k,
          val("widget" + k),
        ]),
      ),
    );
    $("#widgetUrl").value = url.href;
    $("#widgetPreview").src = url.href;
  }
  for (let el of all("#panel input,#panel select")) el.onchange = updateWidget;
  updateWidget();
}
