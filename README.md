# KAIZEN ∞ by Cyebx

A recoverable snapshot of the publicly served KAIZEN Study Workspace deployment at https://cyebx.pages.dev/ (build 3.1.1).

## Run locally

Serve this directory over localhost, for example:

```sh
python3 -m http.server 8000
```

Open http://localhost:8000/. Do not open index.html directly with file://, since modules and service workers need an HTTP origin.

## Configuration

The recovered snapshot intentionally omits the deployment's Firebase configuration. The workspace can run locally without sign-in; to enable your own authentication and sync, configure your Firebase web app in `auth-config.js` and `firebase-settings.js` using `auth-config.example.js` as a guide. Spotify integration requires a public OAuth client ID and an authorized redirect URI in `spotify-config.js`. Never commit server secrets.

## Recovery notes

This is a snapshot of files served by the live site, not a restoration of the original Git history, private backend, build tooling or unpublished files. Cloudflare-injected analytics markup was removed. Third-party library notices are preserved in the recovered files.
