// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { defineConfig, loadEnv } from "vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import path from "path";

const host = process.env.TAURI_DEV_HOST;
const isWeb = process.env.VITE_PLATFORM === "web";

const getAliases = () => {
	const baseAliases = {
		"@": path.resolve(import.meta.dirname, "./src"),
		"@/components": path.resolve(import.meta.dirname, "./src/components"),
		"@/utils": path.resolve(import.meta.dirname, "./src/lib/common/utils"),
		"@/ui": path.resolve(import.meta.dirname, "./src/components/ui"),
		"@/lib": path.resolve(import.meta.dirname, "./src/lib"),
		"@/hooks": path.resolve(import.meta.dirname, "./src/hooks")
	};

	if (isWeb) {
		return {
			...baseAliases,
			"@auth": path.resolve(import.meta.dirname, "./src/lib/web/auth"),
			"@fetch": path.resolve(import.meta.dirname, "./src/lib/web/server/fetch")
		};
	} else {
		return {
			...baseAliases,
			"@auth": path.resolve(import.meta.dirname, "./src/lib/tauri/auth"),
			"@fetch": path.resolve(import.meta.dirname, "./src/lib/tauri/fetch")
		};
	}
};

// https://vitejs.dev/config/
export default defineConfig(async ({ mode }) => ({
	plugins: [react(), tanstackRouter()],

	resolve: {
		alias: getAliases()
	},

	// Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
	//
	// 1. prevent vite from obscuring rust errors
	clearScreen: false,
	// 2. tauri expects a fixed port, fail if that port is not available
	server: isWeb
		? {
				port: 2809,
				host: true,
				// Vite does not put .env files in process.env for the config itself.
				allowedHosts: (loadEnv(mode, import.meta.dirname, "").DEV_ALLOWED_HOSTS ?? "").split(",").filter((allowedHost) => allowedHost !== "")
			}
		: {
				port: 1420,
				strictPort: true,
				host: host || false,
				hmr: host
					? {
							protocol: "ws",
							host,
							port: 1421
						}
					: undefined,
				watch: {
					// 3. tell vite to ignore watching `src-tauri`
					ignored: ["**/src-tauri/**"]
				}
			}
}));
