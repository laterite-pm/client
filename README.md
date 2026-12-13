[![Laterite](https://laterite.app/github-readme-banner.png)](https://laterite.app)

# Laterite client

[![Latest release](https://img.shields.io/github/v/release/laterite-pm/client)](https://github.com/laterite-pm/client/releases/latest)
[![CI](https://github.com/laterite-pm/client/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/laterite-pm/client/actions/workflows/ci.yml)
[![Licence: AGPL-3.0](https://img.shields.io/github/license/laterite-pm/client)](LICENSE)

Web and desktop client for [Laterite](https://laterite.app), a self-hosted project management tool.

A single React codebase builds both the web app (which connects to one server) and the Tauri desktop app (which can sign in to multiple servers). The backend lives in [laterite-pm/server](https://github.com/laterite-pm/server).

> Laterite is in early development and breaking changes should be expected between releases.

## Local development

You will need Node.js, pnpm, and a running [Laterite server](https://github.com/laterite-pm/server). Building or running the desktop app also requires Rust and the [Tauri prerequisites](https://tauri.app/start/prerequisites/).

```sh
pnpm install
cp .env.example .env
```

| Command            | Description                                                    |
| ------------------ | -------------------------------------------------------------- |
| `pnpm dev:web`     | Start the web app on http://localhost:2809                     |
| `pnpm dev:desktop` | Start the Tauri desktop app (with the development icon)        |
| `pnpm build:web`   | Build static web assets into `dist/`                           |
| `pnpm tauri build` | Build desktop installers in `src-tauri/target/release/bundle/` |

## Configuration

| Setting               | Location    | Description                                                       |
| --------------------- | ----------- | ----------------------------------------------------------------- |
| `apiHost`             | `config.js` | Server URL for the web build, read at page load.                  |
| `VITE_API_HOST`       | `.env`      | Default server URL embedded at build time.                        |
| `VITE_PEXELS_API_KEY` | `.env`      | Optional; enables Pexels background photos on the sign-in page.   |

`config.js` sits next to `index.html` in the web build so you can point a prebuilt bundle at another server without rebuilding. If `apiHost` is empty, the app falls back to `VITE_API_HOST`, and then to the origin the app is served from.

## Hosting the web build

`pnpm build:web` outputs static files that any HTTP server can serve. Requests that do not match an existing file must fall back to `index.html`. Ready-to-use configurations are included in `nginx.conf` (nginx) and `public/.htaccess` (Apache).

Both configurations disable browser caching for `config.js` and support a maintenance mode: placing an empty `maintenance.on` file in the web root serves the maintenance page for all requests.

## Releases and desktop installers

Tagged releases publish static web archives (`.tar.gz`, `.zip`) and desktop installers for macOS (`.dmg`, Apple Silicon and Intel), Linux (`.deb`, `.rpm`, `.AppImage`), and Windows (`.msi`, `.exe`) on the GitHub releases page.

Prebuilt desktop installers are not code-signed yet:

- **macOS:** Gatekeeper will report that the app cannot be verified. Allow it under **System Settings → Privacy & Security → Open Anyway**, or run `xattr -cr /Applications/Laterite.app`.
- **Windows:** SmartScreen will flag the installer as unrecognised. Choose **More info → Run anyway**.

## Project layout

| Path               | Description                                                               |
| ------------------ | ------------------------------------------------------------------------- |
| `src/routes`       | Application routes (TanStack Router), one file per route.                 |
| `src/components`   | Feature components, with shared primitives in `src/components/ui`.        |
| `src/lib/common`   | Code shared between the web and desktop builds.                           |
| `src/lib/web`      | Authentication and API transport for the web build.                       |
| `src/lib/tauri`    | Authentication and API transport for the desktop build.                   |
| `src/translations` | English and Dutch UI translations.                                        |
| `src-tauri`        | Tauri desktop shell, window management, and local session storage.        |
| `public`           | Static assets, maintenance page, `config.js`, and `.htaccess`.            |
| `nginx.conf`       | Example nginx configuration for hosting the web build.                    |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. First-time contributors are asked to sign the [contributor licence agreement](CLA.md).

Security issues should be reported privately following [SECURITY.md](SECURITY.md) rather than through public issues.

## Licence

Copyright (C) 2026 Wibo Kuipers

Laterite client is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License, version 3, as published by the Free Software Foundation.

It is distributed in the hope that it will be useful, but without any warranty; without even the implied warranty of merchantability or fitness for a particular purpose. See [LICENSE](LICENSE) for the full text.
