# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Only releases with user-facing changes are listed. A release that is not listed
contains packaging or CI changes only; the occasional fix it carries is included
in the next listed release.

## [Unreleased]

## [0.1.2] - 2026-12-14

### Fixed

- Desktop: the "Your session has expired" dialog shows the SSO buttons of the server, so accounts without a password can sign in again. Signing in this way keeps the current page open.

## [0.1.1] - 2026-12-13

### Added

- "System" theme variant, which follows the light or dark mode of the device. It is the variant used until another one is chosen.
- Desktop: SSO sign-in. The connect window shows a button per provider the entered server has enabled, and the sign-in itself happens in the system browser. Requires server 0.1.1 or later.
- Desktop: `laterite://open?server=<server url>&path=<app path>` links open a page in the app. A link to another server switches to an account on that server, or opens the connect window when there is none.
- Desktop app installers for macOS (Apple Silicon and Intel), Linux (`.deb`, `.rpm`, `.AppImage`) and Windows (`.msi`, `.exe`), named `laterite-desktop-<version>-<platform>.<extension>`.
- Laterite logo in the app, as favicon and as desktop app icon.
- Built-in default theme, used when the server does not return one.

### Changed

- The theme variant is remembered per device instead of per user, so it has to be chosen once more after updating. The theme itself still follows the user.
- The sign-in page takes the organisation's name, logo and photos from the public API. Requires the server release that adds `GET /api/public/organisation`; with an older server the sign-in page shows none of them.
- Desktop: config and session files are stored in `~/.config/laterite-desktop` instead of `~/.config/laterite` so they do not collide with the server or CLI config.
- Desktop: the connect window follows the height of its form.
- Desktop: the top bar is hidden on pages that have nothing to show in it.
- The maintenance page shows the Laterite logo.
- Release archives of the web version are named `laterite-web-<version>` instead of `laterite-client-<version>-web`.

### Fixed

- The user dialog shows its Roles and Permissions tabs only to users who may read them, and keeps them read-only for users who may not grant. Before, anyone could change them and got an error on save.
- Custom colors are readable in both light and dark themes: the text is darkened or lightened until it contrasts with its background.
- Custom colors in shorthand hex format, such as `#73e`, are converted correctly.

## [0.1.0] - 2026-12-07

Initial release.

[Unreleased]: https://github.com/laterite-pm/client/compare/v0.1.2...HEAD
[0.1.2]: https://github.com/laterite-pm/client/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/laterite-pm/client/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/laterite-pm/client/releases/tag/v0.1.0
