// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

// config.js is read when the page loads, so the server address can change without a rebuild.
// Without it the build-time VITE_API_HOST applies, and without that the address this app is served from.
export const apiHost = (window.LATERITE_CONFIG?.apiHost || import.meta.env.VITE_API_HOST || window.location.origin).replace(/\/$/, "");
