const release = document.querySelector('meta[name="kaizen-build"]').content;
function versionLinks() {return '<div class="versionLinks"><span>KAIZEN ∞ '+release+'</span><span>On this device</span></div>';}
const wordmark = document.querySelector("header .brand");
function brandAbout() {
  return (
    '<div class="identity">' +
    wordmark.outerHTML +
    "<p>Small steps. Infinite progress.</p></div>"
  );
}

// This is the only launch entry point. Account changes still use startApp()
// directly, so the reveal cannot replay during setup or an internal switch.
let dismissLaunch;
function canReveal(state) {
  const p = state.p;
  return (
    !state.run &&
    !state.summary &&
    p.startup &&
    p.motion &&
    !p.low &&
    p.performance !== "Performance"
  );
}

function launchApp() {
  const nav=performance.getEntriesByType("navigation")[0];
  const url=new URL(location.href);
  const skip=nav?.type==="back_forward" || url.hash || url.searchParams.has("entry") || url.searchParams.has("code");
  // Render a working screen immediately. The animation never blocks the controls.
  startApp();
  if (skip) return;
  if (!document.hidden) return playIntro();
  // A link opened in another tab should play on its first visible frame.
  const firstVisible=()=>{
    if (document.hidden) return;
    document.removeEventListener("visibilitychange",firstVisible);
    if (!entered || !S.run) playIntro();
  };
  document.addEventListener("visibilitychange",firstVisible);
}
function playIntro(manual=false) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const state = entered ? S : currentStudy() || S;
  if (dismissLaunch || motion.matches || document.hidden || state.run || state.summary ||
      !manual && !canReveal(state) || (!entered && !dlg.querySelector(".welcome"))) return;
  let intro = document.getElementById("intro");
  if (!intro) {
    intro=document.createElement("div");
    intro.id="intro";
    intro.hidden=true;
    intro.setAttribute("aria-hidden","true");
    document.body.append(intro);
  }
  const events = new AbortController();
  const options = { capture: true, signal: events.signal };
  let fallback;
  const dismiss = () => {
    events.abort();
    clearTimeout(fallback);
    intro.remove();
    document.body.classList.remove("launching");
    dismissLaunch = undefined;
  };
  for (const event of ["pointerdown", "keydown", "pagehide", "wheel"])
    window.addEventListener(event, dismiss, { ...options, passive: true });
  motion.addEventListener("change", dismiss, options);
  document.addEventListener("visibilitychange", dismiss, options);
  try {
    const logo = wordmark.cloneNode(true);
    const track = document.createElement("div");
    track.className = "symbolTrack";
    track.append(logo.querySelector("svg"));
    logo.append(track);
    const line = "Engineered for Deep Focus";
    intro.innerHTML = `
      <div class="lockup">
        <div class="wind">
          <span class="mist">${line}</span>
          <span class="focusLine">${line}</span>
          <i></i><i></i><i></i><i></i><i></i><i></i>
        </div>
      </div>
      <svg width="0" height="0" style="position:absolute" aria-hidden="true">
        <defs><filter id="windSoft" x="-10%" y="-20%" width="120%" height="140%">
          <feGaussianBlur stdDeviation="3.2 0.25"/>
        </filter></defs>
      </svg>`;
    intro.firstElementChild.prepend(logo);
    dismissLaunch=dismiss;
    // A native modal is above normal stacking contexts. Put the intro above
    // it without making a second modal, moving focus or intercepting clicks.
    if (intro.showPopover) intro.setAttribute("popover","manual");
    document.body.classList.add("launching");
    intro.hidden=false;
    if (intro.showPopover) {
      try { intro.showPopover(); }
      catch { intro.removeAttribute("popover"); }
    }
    intro.addEventListener("animationend", (event)=>{
      if(event.target===intro && event.animationName==="launchFade") dismiss();
    },{signal:events.signal});
    fallback=setTimeout(dismiss,1900);
  } catch (error) {
    dismiss();
    console.warn("Could not play the intro",error);
  }
}

// Sample just the part of a centered, cover-sized wallpaper behind the wordmark.
// No pixel data is stored or sent anywhere.
let sampledImage, sampleTimer;
function matchWordmark() {
  const p = S.p;
  const adjust = (lightness) => {
    const level =
      Math.min(255, (lightness * p.brightness) / 100) * (1 - p.shade / 100);
    document.body.classList.toggle(
      "brightWall",
      level > 128 && !solid[p.theme],
    );
    wordmark.classList.toggle("on-light", level > 143);
    wordmark.classList.toggle("on-mid", level > 102 && level <= 143);
  };
  if (Object.hasOwn(solid, p.theme)) {
    sampledImage = null;
    adjust(["japan", "white"].includes(p.theme) ? 245 : 15);
    return;
  }
  const url = wallpaper;
  if (!url) return;
  const img = sampledImage?.url === url ? sampledImage : new Image();
  const sample = () => {
    if (img !== sampledImage || !img.naturalWidth) return;
    const box = wordmark.getBoundingClientRect();
    if (!box.width) return;
    const scale = Math.max(
      innerWidth / img.naturalWidth,
      innerHeight / img.naturalHeight,
    );
    const x = (box.left - innerWidth / 2) / scale + img.naturalWidth / 2;
    const y = (box.top - innerHeight / 2) / scale + img.naturalHeight / 2;
    const c = document.createElement("canvas");
    c.width = 12;
    c.height = 3;
    const ctx = c.getContext("2d");
    ctx.drawImage(
      img,
      x,
      y,
      box.width / scale,
      box.height / scale,
      0,
      0,
      12,
      3,
    );
    const data = ctx.getImageData(0, 0, 12, 3).data;
    let sum = 0;
    for (let i = 0; i < data.length; i += 4)
      sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    adjust(sum / 36);
  };
  img.onload = sample;
  if (img !== sampledImage) {
    // Use a light mark while the wallpaper decodes, then measure the local contrast.
    adjust(0);
    sampledImage = img;
    img.url = url;
    img.src = url;
  } else if (img.complete) sample();
}
window.addEventListener("resize", () => {
  clearTimeout(sampleTimer);
  sampleTimer = setTimeout(matchWordmark, 120);
});
