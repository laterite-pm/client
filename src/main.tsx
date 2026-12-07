// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import React from "react";
import ReactDOM from "react-dom/client";
import i18next from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import languages from "./translations";
import { AuthProvider } from "@auth";
import { TooltipProvider } from "./components/ui/tooltip";
import { ThemeProvider } from "./context/theme";
import { App } from "./app";
import { QueryProvider } from "./context/query";
import { ShortcutProvider } from "./context/shortcuts";

i18next
	.use(initReactI18next) // passes i18n down to react-i18next
	.init({
		lng: "en", // if you"re using a language detector, do not define the lng option
		fallbackLng: "en",
		interpolation: {
			escapeValue: false // react already safes from xss => https://www.i18next.com/translation-function/interpolation#unescape
		},
		resources: languages
	});

const init = async () => {
	const rootElement = document.getElementById("root");
	if (!rootElement) {
		throw new Error("Root element not found");
	}

	const root = ReactDOM.createRoot(rootElement);

	root.render(
		<React.StrictMode>
			<I18nextProvider i18n={i18next}>
				<AuthProvider>
					<QueryProvider>
						<ShortcutProvider>
							<ThemeProvider>
								<TooltipProvider>
									<App />
								</TooltipProvider>
							</ThemeProvider>
						</ShortcutProvider>
					</QueryProvider>
				</AuthProvider>
			</I18nextProvider>
		</React.StrictMode>
	);
};

init();
