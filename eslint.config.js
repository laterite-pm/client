// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import babelParser from "@babel/eslint-parser";
import reactHooks from "eslint-plugin-react-hooks";

function babelParserOptions(plugins) {
	return {
		babelOptions: {
			babelrc: false,
			configFile: false,
			parserOpts: { plugins }
		}
	};
}

// typescript-eslint does not support the TypeScript 7 compiler, so Babel parses the files.
// The jsx plugin is off for .ts files, because it makes Babel parse "<T>value" as a JSX tag.
export default [
	{
		ignores: ["src/routeTree.gen.ts"]
	},
	{
		files: ["src/**/*.ts"],
		languageOptions: { parser: babelParser, parserOptions: babelParserOptions(["typescript"]) }
	},
	{
		files: ["src/**/*.tsx"],
		languageOptions: { parser: babelParser, parserOptions: babelParserOptions(["typescript", "jsx"]) }
	},
	{
		files: ["src/**/*.{ts,tsx}"],
		plugins: { "react-hooks": reactHooks },
		rules: {
			"react-hooks/rules-of-hooks": "error"
		}
	}
];
