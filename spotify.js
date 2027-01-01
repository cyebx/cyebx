// The verifier only survives the redirect. Tokens stay in memory and expire on reload.
window.spotifySession = (() => {
  let token,
    expires,
    refreshToken,
    device,
    sdk,
    sdkLoad,
    progress,
    stamp,
    current,
    muted = false,
    volume = 0.65,
    authorizing;
  const note = (text) => ($("#spotifyNote").textContent = text);
  const encode = (bytes) =>
    btoa(String.fromCharCode(...bytes))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replace(/=+$/, "");
  const random = () => encode(crypto.getRandomValues(new Uint8Array(48)));
  async function exchange(fields) {
    const response = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id: KAIZEN_SPOTIFY.clientId,
        ...fields,
      }),
    });
    if (!response.ok)
      throw Error("Authorization expired or rejected. Reconnect Spotify.");
    const body = await response.json();
    token = body.access_token;
    expires = Date.now() + (body.expires_in - 60) * 1000;
    refreshToken = body.refresh_token || refreshToken;
  }
  async function authorize() {
    if (!token) throw Error("Connect Spotify first.");
    if (Date.now() >= expires) {
      authorizing ??= exchange({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }).finally(() => (authorizing = null));
      await authorizing;
    }
    return token;
  }
  async function connect(callback) {
    const { clientId, redirectUri } = window.KAIZEN_SPOTIFY;
    if (!clientId || !redirectUri)
      return note(
        "Spotify SDK is not configured. Use Quick Play or set a public client ID and redirect URI in spotify-config.js. Full streaming needs eligible Premium access.",
      );
    const redirect = new URL(redirectUri);
    if (
      redirect.origin !== location.origin ||
      redirect.pathname !== location.pathname ||
      redirect.search ||
      redirect.hash ||
      (redirect.protocol !== "https:" && redirect.hostname !== "127.0.0.1")
    )
      throw Error(
        "Open the exact configured HTTPS or 127.0.0.1 redirect URL first.",
      );
    if (!callback) {
      const verifier = random(),
        state = random(),
        challenge = encode(
          new Uint8Array(
            await crypto.subtle.digest(
              "SHA-256",
              new TextEncoder().encode(verifier),
            ),
          ),
        );
      sessionStorage.setItem(
        "kaizen-auth",
        JSON.stringify({ verifier, state, at: Date.now() }),
      );
      const args = new URLSearchParams({
        client_id: clientId,
        response_type: "code",
        redirect_uri: redirectUri,
        scope:
          "streaming user-read-private user-read-email user-read-playback-state user-modify-playback-state",
        state,
        code_challenge_method: "S256",
        code_challenge: challenge,
      });
      location.assign("https://accounts.spotify.com/authorize?" + args);
      return;
    }
    const args = new URLSearchParams(location.search),
      saved = JSON.parse(sessionStorage.getItem("kaizen-auth") || "null");
    sessionStorage.removeItem("kaizen-auth");
    history.replaceState(null, "", redirect.pathname);
    if (
      !saved ||
      args.get("state") !== saved.state ||
      Date.now() - saved.at > 600000 ||
      !args.get("code")
    )
      throw Error(
        "Authorization cancelled or expired. Quick Play is still available.",
      );
    note("Checking Spotify playback eligibility…");
    await exchange({
      grant_type: "authorization_code",
      code: args.get("code"),
      redirect_uri: redirectUri,
      code_verifier: saved.verifier,
    });
    sdkLoad ??= new Promise((ok, fail) => {
      window.onSpotifyWebPlaybackSDKReady = ok;
      lazyScript("https://sdk.scdn.co/spotify-player.js").catch(fail);
    });
    await sdkLoad;
    sdk = new Spotify.Player({
      name: "KAIZEN ∞",
      volume,
      getOAuthToken: (cb) => authorize().then(cb).catch(failure),
    });
    spotifyButton(true);
    for (const key of [
      "authentication_error",
      "account_error",
      "initialization_error",
      "playback_error",
    ])
      sdk.addListener(key, (e) => failure(Error(e.message)));
    sdk.addListener("ready", (e) => {
      device = e.device_id;
      note("Spotify playback device ready. Load a track, album or playlist.");
    });
    sdk.addListener("not_ready", () => {
      device = null;
      note("Spotify device offline. Try Quick Play or reconnect.");
    });
    sdk.addListener("player_state_changed", update);
    if (!(await sdk.connect())) failure(Error("Spotify device unavailable."));
  }
  function failure(e) {
    device = null;
    note(e.message + " Use Quick Play or reconnect.");
    if (active?.sdk) musicStatus("Playback unavailable.");
  }
  function update(state) {
    if (!state || !active?.sdk) return;
    const item = state.track_window.current_track;
    if (!item) return;
    current = state;
    stamp = performance.now();
    $("#songTitle").textContent =
      item.name + " · " + item.artists.map((a) => a.name).join(", ");
    const src = item.album.images?.[0]?.url;
    if (src?.startsWith("https://") && $("#art").src !== src)
      $("#art").src = src;
    iconState(!state.paused);
    musicStatus(state.paused ? "Paused" : "Playing");
    if (!state.paused) rememberSong(active.title || item.name);
    showProgress();
  }
  function showProgress() {
    clearTimeout(progress);
    if (!current || !active?.sdk) return;
    const el = $("#songProgress");
    el.max = current.duration || 1;
    el.value =
      current.position + (current.paused ? 0 : performance.now() - stamp);
    if (!current.paused && !document.hidden)
      progress = setTimeout(showProgress, 1000);
  }
  document.addEventListener("visibilitychange", showProgress);
  async function start(s, id) {
    $("#embed").innerHTML =
      '<div class="record"><img id="art" alt=""><strong id="songTitle">Spotify Premium</strong></div><progress id="songProgress"></progress>';
    $("#service").insertAdjacentHTML(
      "beforeend",
      btn("Quick Play", "embed(active.url,active.title,true)"),
    );
    controls();
    try {
      await sdk.activateElement();
      const key = await authorize();
      if (sourceId !== id) return;
      const result = await fetch(
        "https://api.spotify.com/v1/me/player/play?device_id=" +
          encodeURIComponent(device),
        {
          method: "PUT",
          headers: {
            Authorization: "Bearer " + key,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(
            s.type === "track" ? { uris: [s.uri] } : { context_uri: s.uri },
          ),
        },
      );
      if (!result.ok && sourceId === id)
        throw Error(
          {
            401: "Reconnect Spotify.",
            403: "Premium or app permission required.",
            404: "Playback device unavailable.",
            429: "Spotify rate limit reached.",
          }[result.status] || "Spotify playback unavailable.",
        );
    } catch (e) {
      if (sourceId === id) musicStatus(e.message + " Try Quick Play.");
    }
  }
  async function command(action, n) {
    try {
      if (action === "toggle") await sdk.togglePlay();
      if (action === "previous") await sdk.previousTrack();
      if (action === "next") await sdk.nextTrack();
      if (action === "volume" || action === "mute") {
        if (action === "volume") {
          volume = n / 100;
          muted = false;
        } else muted = !muted;
        await sdk.setVolume(muted ? 0 : volume);
      }
    } catch {
      musicStatus("Spotify control unavailable. Reconnect or use Quick Play.");
    }
  }
  function stop() {
    clearTimeout(progress);
    current = null;
    sdk?.pause().catch(() => {});
  }
  function disconnect() {
    if (active?.sdk) stopMusic();
    sdk?.disconnect();
    sdk = null;
    device = token = refreshToken = null;
    spotifyButton();
    note(
      "Disconnected. To revoke access, remove this app in Spotify account settings.",
    );
  }
  return {
    connect,
    start,
    command,
    stop,
    disconnect,
    get ready() {
      return !!device;
    },
  };
})();
