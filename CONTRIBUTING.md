# Contributing to Laterite client

Thanks for your interest in contributing.

## Before you start

- **Bugs and small fixes:** open an issue or go straight to a pull request.
- **Larger changes and new features:** open an issue first to discuss the
  approach. This avoids work on something that will not be merged.
- **Security problems:** do not open an issue. Follow
  [SECURITY.md](SECURITY.md).

## Contributor licence agreement

Before a pull request can be merged, you need to sign the
[contributor licence agreement](CLA.md). You are asked to do this once, on your
first pull request.

In short: you keep the copyright in your work, and you give the project the
right to use it and to license it under other terms. Read the full text before
signing.

## Development

The [README](README.md) explains how to run the app locally.

A few rules for changes:

- Keep a pull request to one subject. Leave unrelated fixes and refactors for
  a separate pull request.
- Write direct, readable code. Prefer plain code in place over helpers and
  abstractions.
- Check that your change works in both the web and the desktop build when it
  touches sign-in or API calls.
- Add interface texts to both `src/translations/en` and `src/translations/nl`.
- Every new source file starts with the SPDX header used throughout the
  repository:

  ```
  // SPDX-FileCopyrightText: 2026 Wibo Kuipers
  // SPDX-License-Identifier: AGPL-3.0-only
  ```

## Licence

Laterite client is licensed under the GNU Affero General Public License,
version 3. See [LICENSE](LICENSE).
