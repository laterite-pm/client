# Laterite client

Web and desktop app for [Laterite](https://laterite.app), the open-source,
self-hostable project management platform.

The same code builds a web app and a desktop app. The server lives in a
separate repository under the [laterite-pm](https://github.com/laterite-pm)
organisation.

> Laterite is in early development. Expect breaking changes between releases.

## What's in here

| Path                | Contents                                                                  |
| ------------------- | ------------------------------------------------------------------------- |
| `src/routes`        | The pages, one file per route.                                            |
| `src/components`    | Components per feature. `src/components/ui` holds the base components.    |
| `src/lib/common`    | Code shared by both builds.                                               |
| `src/lib/web`       | Sign-in and API calls for the web build.                                  |
| `src/lib/tauri`     | Sign-in and API calls for the desktop build.                              |
| `src/translations`  | Interface texts in English and Dutch.                                     |
| `src-tauri`         | The desktop shell. Stores the servers you are signed in to.               |
| `public`            | Static files, including the maintenance page and the Apache config.       |
| `nginx.conf`        | Example nginx config for hosting the web build.                           |

The web build talks to one server, set at build time. The desktop app asks for
a server address and can be signed in to several servers.

## Development setup

You need Node.js and pnpm, and a running
[Laterite server](https://github.com/laterite-pm). The desktop app also needs
Rust and the [Tauri prerequisites](https://tauri.app/start/prerequisites/).

```sh
pnpm install
cp .env.example .env
```

| Command           | What it does                                              |
| ----------------- | --------------------------------------------------------- |
| `pnpm dev:web`    | Web app on http://localhost:2809                          |
| `pnpm tauri dev`  | Desktop app                                               |
| `pnpm build:web`  | Web build in `dist/`                                      |
| `pnpm tauri build`| Desktop installers in `src-tauri/target/release/bundle/`  |

## Configuration

| Setting               | Where        | Meaning                                                              |
| --------------------- | ------------ | -------------------------------------------------------------------- |
| `apiHost`             | `config.js`  | Address of the server for the web app. Read when the page loads.     |
| `VITE_API_HOST`       | `.env`       | Default server address, fixed at build time.                         |
| `VITE_PEXELS_API_KEY` | `.env`       | Optional. Shows a background photo from Pexels on the sign-in page.  |

`config.js` sits next to `index.html` in the build. Edit it to point an existing
build at another server, without rebuilding. When `apiHost` is empty the app
uses `VITE_API_HOST`, and when that is not set either, the address the app
itself is served from.

## Hosting the web build

`pnpm build:web` produces static files that any web server can serve. All
paths that are not a file must fall back to `index.html`. `nginx.conf` and
`public/.htaccess` do this for nginx and Apache.

Both also keep browsers from caching `config.js`, and support a maintenance
mode: while a file named `maintenance.on` exists in the web root, every request
gets the maintenance page.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first. You
will be asked to sign the [contributor licence agreement](CLA.md) on your first
pull request.

To report a security problem, follow [SECURITY.md](SECURITY.md) instead of
opening an issue.

## Licence

Copyright (C) 2026 Wibo Kuipers

Laterite client is free software: you can redistribute it and/or modify it
under the terms of the GNU Affero General Public License, version 3, as
published by the Free Software Foundation.

It is distributed in the hope that it will be useful, but without any warranty;
without even the implied warranty of merchantability or fitness for a
particular purpose. See [LICENSE](LICENSE) for the full text.
