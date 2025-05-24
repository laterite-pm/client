// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

type PlatformType = "macos" | "windows" | "linux" | "web";

export const isTauri = import.meta.env.VITE_PLATFORM !== "web";

// Detect platform
export const platform: PlatformType = isTauri && window.__TAURI_OS_PLUGIN_INTERNALS__?.platform ? (window.__TAURI_OS_PLUGIN_INTERNALS__.platform as PlatformType) : "web";

// Platform-specific metrics and utilities
export const titlebarHeight = isTauri ? (platform === "macos" ? 7 : 9) : 0;
export const titlebarCompensationValue = isTauri ? `calc(var(--spacing) * ${titlebarHeight})` : "0px";

export const isPlatform = (targetPlatform: PlatformType) => platform === targetPlatform;
export const isMacOS = platform === "macos";
export const isWindows = platform === "windows";
export const isLinux = platform === "linux";
export const isWeb = platform === "web";
