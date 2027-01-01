let queue = [],
  track = 0,
  localSrc,
  active,
  ytPlayer,
  sourceId = 0,
  playerTimer,
  coverUrl,
  libraryTab = "Favourites",
  musicView = "Expanded",
  spotLoader,
  ytAPI;
const logoYT =
  '<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="1" y="4.5" width="22" height="15" rx="4" fill="#ff0033"/><path fill="white" d="M10 8L17 12L10 16Z"/></svg>';
const logoSP =
  '<svg aria-hidden="true" viewBox="0 0 24 24"><circle fill="#1ed760" cx="12" cy="12" r="11"/><path fill="none" stroke="black" stroke-linecap="round" d="M5 9Q13 6 19 10M6 12Q12 10 18 13M7 15Q12 13.5 17 16"/></svg>';
const musicBtn = (l, a, i) => tool(l, a, i);
player.innerHTML =
  '<div class="heading"><button class="hubTitle" onclick="viewMusic(\'Expanded\')">' +
  icon("audio-lines") +
  'Music Hub</button><div class="row">' +
  tool("Switch side", "switchSide()", "arrow-left-right") +
  tool("Minimize", "minimize()", "minus") +
  tool("Close music and stop playback", "closeMusic()", "x") +
  "</div></div>" +
  '<div id="now"><div id="embed"></div><div id="status" role="status">Ready to play</div><div id="transport" class="row"></div><div id="service" class="row"></div></div>' +
  '<div id="catalog"><label for="url">Music link</label><input id="url" type="url" autocomplete="off" placeholder="Paste a YouTube, YouTube Music or Spotify link" oninput="detect()" onkeydown="if(event.key===\'Enter\')embed()">' +
  '<div id="detected" aria-live="polite"></div><div class="wrap">' +
  btn("Load and Play", "embed()", "play", "primary") +
  btn("Save to Favourites", "favorite()", "heart") +
  btn("Local Music", "$(\'#audioFiles\').click()", "folder") +
  '<span id="connect"></span></div><div id="spotifyNote"></div><input type=file id="audioFiles" accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac" multiple hidden>' +
  '<div class="wrap" id="libraryTabs"></div><div id="songs"></div><small>Public links only. Playback depends on the service, account and browser. Open <a rel="noopener" target="_blank" href="https://music.youtube.com/">YouTube Music</a> or <a rel="noopener" target="_blank" href="https://open.spotify.com/">Spotify</a>.</small></div>';
function positionPlayer() {
  document.body.dataset.side = S.p.playerSide;
  document.body.dataset.player = player.hidden ? "" : musicView;
  document.body.classList.toggle(
    "sideOpen",
    !player.hidden && musicView !== "Minimal",
  );
}
function switchSide() {
  S.p.playerSide = S.p.playerSide === "Left" ? "Right" : "Left";
  save();
  positionPlayer();
}
function viewMusic(view) {
  if (view === "Minimal" && active?.name.startsWith("YouTube"))
    view = "Compact";
  musicView = view;
  player.hidden = false;
  player.dataset.view = view;
  if (view === "Expanded") songs();
  positionPlayer();
}
function toggleHub() {
  if (!player.hidden && musicView === "Expanded") return minimize();
  viewMusic("Expanded");
}
function minimize() {
  if (!active) player.hidden = true;
  else if (musicView === "Expanded") viewMusic("Compact");
  else if (active.name.startsWith("YouTube")) viewMusic("Expanded");
  else viewMusic(musicView === "Compact" ? "Minimal" : "Expanded");
  positionPlayer();
}
function closeMusic() {
  stopMusic();
  player.hidden = true;
  positionPlayer();
}
function iconState(playing) {
  const key = $("#transport [title='Play or pause']");
  if (key) {
    key.innerHTML = icon(playing ? "pause" : "play");
    icons();
  }
}
function musicStatus(s) {
  $("#status").textContent = s;
}
function detect() {
  const s = source(val("url")),
    out = $("#detected");
  out.innerHTML = s
    ? (s.name === "Spotify" ? logoSP : logoYT) + esc(s.name) + " · " + s.type
    : val("url")
      ? "Unsupported link. Use a public YouTube, YouTube Music or Spotify share link."
      : "";
  return s;
}
function favorite() {
  const s = detect();
  if (!s) {
    musicStatus("Paste a supported link first.");
    return;
  }
  const name = prompt("Favourite name", s.name + " " + s.type)?.trim();
  if (!name) return;
  S.songs.unshift({ name, url: s.url });
  save();
  libraryTab = "Favourites";
  songs();
}
function renameSong(i) {
  const name = prompt("Rename favourite", S.songs[i].name)?.trim();
  if (name) {
    S.songs[i].name = name;
    save();
    songs();
  }
}
function rememberSong(name) {
  if (!active?.url || active.recorded) return;
  active.recorded = true;
  S.recentMusic = [
    {
      name: name || active.title || active.name + " " + active.type,
      url: active.url,
    },
    ...S.recentMusic.filter((x) => x.url !== active.url),
  ].slice(0, 24);
  save();
  if (musicView === "Expanded") songs();
}
function songs() {
  const recent = libraryTab === "Recently Played",
    local = libraryTab === "Queue";
  $("#libraryTabs").innerHTML = [
    "Favourites",
    "Playlists",
    "Recently Played",
    "Queue",
  ]
    .map((t) =>
      btn(
        t,
        "libraryTab='" + t + "';songs()",
        "",
        t === libraryTab ? "chosen" : "",
      ),
    )
    .join("");
  $("#songs").innerHTML =
    (local ? queue : recent ? S.recentMusic : S.songs)
      .map((x, i) => {
        if (libraryTab === "Playlists" && source(x.url)?.type !== "playlist")
          return "";
        return (
          "<article>" +
          btn(
            x.name,
            local
              ? "localTrack(" + i + ")"
              : "playSaved(" + i + "," + recent + ")",
            "play",
          ) +
          (local || recent
            ? ""
            : '<div class="row">' +
              tool("Rename favourite", "renameSong(" + i + ")", "pencil") +
              tool(
                "Remove favourite",
                "removeItem(S.songs," + i + ",songs)",
                "trash-2",
              ) +
              "</div>") +
          "</article>"
        );
      })
      .join("") ||
    "<p>" +
      (local
        ? "Select one or more local audio files."
        : recent
          ? "Confirmed plays appear here when supported."
          : "Save a study link to find it here.") +
      "</p>";
  icons();
}
function playSaved(i, recent) {
  let x = (recent ? S.recentMusic : S.songs)[i];
  $("#url").value = x.url;
  detect();
  embed(x.url, x.name);
}
function stopMusic() {
  ++sourceId;
  clearTimeout(playerTimer);
  const audio = $("#embed audio");
  if (audio) {
    audio.ontimeupdate =
      audio.onloadedmetadata =
      audio.onended =
      audio.onpause =
      audio.onerror =
      audio.onplaying =
        null;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }
  if (coverUrl) {
    URL.revokeObjectURL(coverUrl);
    coverUrl = null;
  }
  if (localSrc) {
    URL.revokeObjectURL(localSrc);
    localSrc = null;
  }
  if (ytPlayer) {
    try {
      ytPlayer.destroy();
    } catch {}
    ytPlayer = null;
  }
  if (active?.sdk) window.spotifySession?.stop();
  active = null;
  for (const id of ["embed", "transport", "service"])
    $("#" + id).replaceChildren();
  musicStatus("Ready to play");
}
function serviceLink(s) {
  $("#service").innerHTML =
    '<a target="_blank" rel="noopener">Open on ' +
    esc(s.name) +
    " ↗</a>" +
    btn("Stop", "stopMusic();viewMusic('Expanded')", "square");
  $("#service a").href = s.url;
  icons();
}
function controls(youtube = false) {
  $("#transport").innerHTML =
    tool(
      "Previous track",
      'musicCommand("previous")'.replaceAll('"', "'"),
      "skip-back",
    ) +
    tool("Play or pause", "musicCommand('toggle')", "play") +
    tool("Next track", "musicCommand('next')", "skip-forward") +
    tool("Mute or unmute", "musicCommand('mute')", "volume-2") +
    '<input aria-label="Music volume" type="range" min="0" max="100" value="65" oninput="musicCommand(\'volume\',Number(this.value))">';
  icons();
  if (youtube && !active.list)
    all("#transport button").forEach((b, i) => (b.hidden = i === 0 || i === 2));
}
function musicCommand(action, vol) {
  if (active?.sdk) return window.spotifySession.command(action, vol);
  if (active?.name === "Local") {
    const a = $("#embed audio");
    if (action === "toggle") {
      if (a.paused) a.play().catch(() => musicStatus("Playback unavailable"));
      else a.pause();
    } else if (action === "mute") a.muted = !a.muted;
    else if (action === "volume") {
      a.volume = vol / 100;
      a.muted = false;
    } else localTrack(track + (action === "next" ? 1 : -1));
    return;
  }
  const y = ytPlayer;
  if (!y?.getPlayerState) return;
  if (action === "toggle")
    y.getPlayerState() === 1 ? y.pauseVideo() : y.playVideo();
  if (action === "mute") y.isMuted() ? y.unMute() : y.mute();
  if (action === "volume") {
    y.unMute();
    y.setVolume(vol);
  }
  if (action === "next") y.nextVideo();
  if (action === "previous") y.previousVideo();
}
function youtubeAPI() {
  if (window.YT?.Player) return Promise.resolve();
  if (!ytAPI)
    ytAPI = new Promise((ok, fail) => {
      window.onYouTubeIframeAPIReady = ok;
      lazyScript("https://www.youtube.com/iframe_api").catch(() => {
        ytAPI = null;
        fail();
      });
    });
  return ytAPI;
}
async function youtube(s, token) {
  const frame = $("#embed iframe");
  try {
    await youtubeAPI();
    if (token !== sourceId) return;
    ytPlayer = new YT.Player(frame, {
      events: {
        onReady: (e) => {
          if (token !== sourceId) return;
          clearTimeout(playerTimer);
          musicStatus("Ready to play");
          controls(true);
          e.target.setVolume(65);
          e.target.playVideo();
        },
        onAutoplayBlocked: () => {
          if (token === sourceId)
            musicStatus("Press Play in the video to start.");
        },
        onStateChange: (e) => {
          if (token !== sourceId) return;
          const label = e.target.getVideoData()?.title;
          iconState(e.data === 1);
          if (e.data === 1) rememberSong(label);
          musicStatus(
            {
              0: "Ended",
              1: "Playing",
              2: "Paused",
              3: "Buffering",
              5: "Ready to play",
            }[e.data] || "Use the YouTube controls",
          );
          if (label) $("#status").textContent += " · " + label;
        },
        onError: (e) => {
          if (token !== sourceId) return;
          clearTimeout(playerTimer);
          musicStatus(
            {
              2: "Invalid video ID.",
              5: "HTML5 playback unavailable.",
              100: "Video unavailable or private.",
              101: "The owner disabled embedding.",
              150: "The owner disabled embedding.",
              153: "YouTube requires a valid referring site.",
            }[e.data] || "Video unavailable. Open it on YouTube.",
          );
        },
      },
    });
  } catch {
    if (token === sourceId) {
      clearTimeout(playerTimer);
      musicStatus("YouTube API unavailable. Try the player or open YouTube.");
    }
  }
}
function embed(url = val("url"), title = "", quick = false) {
  const s = source(url);
  if (!s) {
    detect();
    musicStatus(
      "Unsupported link. Paste a full YouTube or Spotify share link.",
    );
    return;
  }
  if (s.url === active?.url && !quick && active.sdk) {
    musicCommand("toggle");
    return;
  }
  if (s.url === active?.url && !quick && ytPlayer?.playVideo) {
    ytPlayer.playVideo();
    return;
  }
  if (
    s.url === active?.url &&
    s.name === "Spotify" &&
    !active.sdk &&
    (!window.spotifySession?.ready || quick)
  ) {
    viewMusic("Expanded");
    return;
  }
  stopMusic();
  active = { ...s, title };
  const token = sourceId;
  musicStatus("Loading player…");
  serviceLink(s);
  if (
    s.name === "Spotify" &&
    window.spotifySession?.ready &&
    !quick &&
    ["track", "playlist", "album"].includes(s.type)
  ) {
    active.sdk = true;
    return window.spotifySession.start(s, token);
  }
  const frame = document.createElement("iframe");
  frame.title = s.name + " player";
  frame.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
  frame.referrerPolicy = "strict-origin-when-cross-origin";
  const target = new URL(s.embed);
  playerTimer = setTimeout(() => {
    if (sourceId === token)
      musicStatus(
        "Playback unavailable? Check connectivity or open the official service.",
      );
  }, 11000);
  if (s.name !== "Spotify") {
    target.searchParams.set("enablejsapi", "1");
    target.searchParams.set("origin", location.origin);
    target.searchParams.set("playsinline", "1");
  } else {
    frame.onload = () => {
      if (token === sourceId) {
        clearTimeout(playerTimer);
        musicStatus(
          "Spotify Quick Play · May be preview only. If the player is unavailable, open Spotify.",
        );
      }
    };
  }
  frame.src = target;
  $("#embed").append(frame);
  if (s.name !== "Spotify") youtube(s, token);
  if (s.name === "Spotify" && window.spotifySession?.ready && !active.sdk)
    $("#service").insertAdjacentHTML(
      "beforeend",
      btn("Premium", "embed(active.url,active.title)"),
    );
  if (innerWidth < 961) viewMusic("Compact");
}
$("#audioFiles").onchange = (e) => {
  if (e.target.files.length) {
    queue = Array.from(e.target.files);
    libraryTab = "Queue";
    localTrack(0);
    songs();
    e.target.value = "";
  }
};
function localTrack(i) {
  stopMusic();
  track = (queue.length + i) % queue.length;
  let f = queue[track];
  active = { name: "Local", title: f.name };
  localSrc = URL.createObjectURL(f);
  $("#embed").innerHTML =
    '<div class="record">' +
    icon("disc-3") +
    "<strong>" +
    esc(f.name) +
    '</strong></div><audio></audio><div class="row"><small id="currentTime">0:00</small><input type="range" min="0" max="1" value="0" aria-label="Seek" id="seek"><small id="length">–:–</small></div>';
  const a = $("#embed audio");
  a.src = localSrc;
  a.volume = 0.65;
  const seek = $("#seek");
  const time = (t) => Math.floor(t / 60) + ":" + pad(Math.floor(t % 60));
  let second = -1;
  a.onloadedmetadata = () => {
    if (Number.isFinite(a.duration)) {
      seek.max = a.duration;
      $("#length").textContent = time(a.duration);
    }
  };
  a.ontimeupdate = () => {
    const sec = Math.floor(a.currentTime);
    if (sec === second || document.hidden || musicView === "Minimal") return;
    second = sec;
    seek.value = sec;
    $("#currentTime").textContent = time(sec);
  };
  seek.oninput = () => (a.currentTime = +seek.value);
  a.onended = () => localTrack(track + 1);
  a.onpause = () => {
    iconState(false);
    musicStatus("Paused");
  };
  a.onplaying = () => {
    iconState(true);
    musicStatus("Playing · " + f.name);
  };
  readCover(f, sourceId).catch(() => {});
  a.onerror = () => musicStatus("Unsupported audio. Try MP3, OGG or WAV.");
  controls();
  a.play().catch(() => musicStatus("Press play or choose another audio file."));
}
function spotifyButton(connected = false) {
  $("#connect").innerHTML = connected
    ? btn("Disconnect Spotify", "spotifySession.disconnect()", "unplug")
    : btn("Connect Spotify", "spotifyConnect()", "link");
  icons();
}
async function spotifyConnect(callback = false) {
  try {
    spotLoader ??= Promise.all([
      lazyScript("spotify-config.js"),
      lazyScript("spotify.js"),
    ]);
    await spotLoader;
    await spotifySession.connect(callback);
  } catch (e) {
    $("#spotifyNote").textContent =
      e.message || "Spotify unavailable. Quick Play is still available.";
  }
}
spotifyButton();
window.addEventListener("message", (e) => {
  if (
    e.origin !== "https://open.spotify.com" ||
    e.source !== $("#embed iframe")?.contentWindow ||
    active?.name !== "Spotify"
  )
    return;
  if (
    e.data?.type === "playback_update" &&
    !e.data.payload?.isPaused &&
    e.data.payload?.position > 0
  ) {
    rememberSong();
    musicStatus("Playing · Spotify Embed (may be a preview)");
  }
});

// Read an embedded ID3v2.3/2.4 APIC locally. Bound the tag read and skip non-image frames.
async function readCover(file, id) {
  const b = new Uint8Array(await file.slice(0, 2 * 1024 * 1024).arrayBuffer());
  if (b[0] !== 73 || b[1] !== 68 || b[2] !== 51 || ![3, 4].includes(b[3]))
    return;
  for (let n = 10; n + 10 < b.length && b[n];) {
    const tag = String.fromCharCode(...b.slice(n, n + 4)),
      len = b
        .slice(n + 4, n + 8)
        .reduce((v, x) => v * (b[3] === 4 ? 128 : 256) + x, 0);
    n += 10;
    if (!len || n + len > b.length) return;
    if (tag === "APIC") {
      let i = n;
      while (
        i < n + len - 3 &&
        !(b[i] === 255 && b[i + 1] === 216) &&
        !(b[i] === 137 && b[i + 1] === 80 && b[i + 2] === 78)
      )
        i++;
      if (i >= n + len - 3 || id !== sourceId) return;
      const img = new Image();
      img.alt = "";
      coverUrl = URL.createObjectURL(
        new Blob([b.slice(i, n + len)], {
          type: b[i] === 255 ? "image/jpeg" : "image/png",
        }),
      );
      img.src = coverUrl;
      await img.decode();
      if (id === sourceId) $("#embed .record svg")?.replaceWith(img);
      return;
    }
    n += len;
  }
}
