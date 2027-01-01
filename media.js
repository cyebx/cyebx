// Only these canonical provider URLs can be embedded.
function source(value) {
  try {
    const u = new URL(value),
      h = u.hostname,
      p = u.pathname.replace(/^\/intl-[a-z-]+\//, "/").split("/"),
      q = u.searchParams;
    if (u.protocol !== "https:" || u.port || u.username || u.password) return;
    if (
      h === "open.spotify.com" &&
      ["track", "album", "playlist", "artist", "episode"].includes(p[1]) &&
      /^[a-zA-Z0-9]{22}$/.test(p[2]) &&
      !p.slice(3).some(Boolean)
    ) {
      const path = p[1] + "/" + p[2];
      return {
        name: "Spotify",
        type: p[1],
        id: p[2],
        uri: "spotify:" + p[1] + ":" + p[2],
        url: "https://open.spotify.com/" + path,
        embed: "https://open.spotify.com/embed/" + path,
      };
    }
    if (
      ![
        "www.youtube.com",
        "music.youtube.com",
        "m.youtube.com",
        "youtube.com",
        "youtu.be",
      ].includes(h)
    )
      return;
    const v =
      h === "youtu.be"
        ? p[1]
        : p[1] === "watch"
          ? q.get("v")
          : ["embed", "shorts", "live"].includes(p[1])
            ? p[2]
            : null;
    const list = q.get("list");
    if (
      (v && !/^[\w-]{11}$/.test(v)) ||
      (list && !/^[\w-]{10,100}$/.test(list)) ||
      (!v && (!list || p[1] !== "playlist"))
    )
      return;
    const name = h === "music.youtube.com" ? "YouTube Music" : "YouTube",
      args = new URLSearchParams();
    if (v) args.set("v", v);
    if (list) args.set("list", list);
    if (list && /^\d{1,4}$/.test(q.get("index")))
      args.set("index", q.get("index"));
    const url =
      "https://" +
      (name === "YouTube" ? "www" : "music") +
      ".youtube.com/" +
      (v ? "watch" : "playlist") +
      "?" +
      args;
    args.delete("v");
    return {
      name,
      url,
      type: list ? "playlist" : "video",
      id: v,
      list,
      embed:
        "https://www.youtube.com/embed/" + (v || "videoseries") + "?" + args,
    };
  } catch {}
}
const player = $("#player");
let hubPromise;
function lazyScript(path) {
  return new Promise((ok, fail) => {
    const script = document.createElement("script");
    script.src = path;
    script.onload = ok;
    script.onerror = () => {
      script.remove();
      fail(Error("Could not load " + path));
    };
    document.head.append(script);
  });
}
function music() {
  if (S.run && S.cfg.strict)
    return toast("Strict exam", "Exit exam mode to use music.");
  if (window.hubLoaded) return toggleHub();
  hubPromise ??= lazyScript("hub.js")
    .then(() => {
      window.hubLoaded = true;
      toggleHub();
    })
    .catch(() => {
      hubPromise = null;
      toast("Music Hub unavailable", "Please retry.");
    });
  return hubPromise;
}
if (
  location.search &&
  /[?&](code|error)=/.test(location.search) &&
  sessionStorage.getItem("kaizen-auth")
)
  music().then(() => spotifyConnect(true));
