/// <reference types="vitest" />
import path from "path";
import fs from "fs";
import { createRequire } from "module";
import { defineConfig } from "vite";
import { transformAsync } from "@babel/core";
import { getMatchingPackages } from "./scripts/lernaUtils.mjs";

const require = createRequire(import.meta.url);

const isCI = !!process.env.CI;

const BABEL_CONFIG = {
    babelrc: false,
    configFile: false,
    plugins: [
        [
            "@babel/plugin-transform-runtime", {
            corejs: 3,
            "version": "^7.24.9"
        }],
        "@babel/plugin-proposal-export-default-from",
        "babel-plugin-syntax-hermes-parser",
    ],
    parserOpts: { flow: "all" },
    sourceMaps: "inline",
    presets: [
        [
            "@babel/env",
            {
                useBuiltIns: false,
                "modules": false,
            },
        ],
        "@babel/react",
        "@babel/flow",
    ],
};

// Replaces vite-plugin-babel: transforms .js/.jsx via Babel (including coverage-instrumented
// files whose IDs carry query strings like ?vitest-uncovered-coverage=true).
const babelTransformPlugin = {
    name: "babel-transform",
    enforce: "pre",
    transform(code, id) {
        const cleanId = id.split("?")[0];

        if (!/\.jsx?$/.test(cleanId) || cleanId.includes("node_modules")) {
            return null;
        }

        return transformAsync(code, { ...BABEL_CONFIG, filename: cleanId })
            .then((result) => result ? { code: result.code, map: result.map } : null);
    },
};

const packages = getMatchingPackages();

// Resolves subpath imports like `@rpldy/pkg/foo` → packages/location/foo.js (or .jsx/.ts/.tsx).
// Replaces the deprecated `customResolver` option in resolve.alias.
const packageSubpathPlugin = {
    name: "package-subpath-resolver",
    enforce: "pre",
    resolveId(source) {
        for (const p of packages) {
            const match = source.match(new RegExp(`^${p.name}/(.*)`));

            if (match) {
                const base = path.resolve(`${p.location}/${match[1]}`);
                return [".js", ".jsx", ".ts", ".tsx"]
                    .map((ext) => base + ext)
                    .find((file) => fs.existsSync(file)) || base + ".js";
            }
        }

        return null;
    },
};

const createPackageAliases = () =>
    packages.map((p) => ({
        find: new RegExp(`^${p.name}$`),
        //extensionless so it resolves to index.js or index.ts(x)
        replacement: path.resolve(`./${p.location}/src/index`),
    }));

export default defineConfig({
    plugins: [
        babelTransformPlugin,
        packageSubpathPlugin,
    ],
    build: {
        sourcemap: true,
    },
    test: {
        environment: "jsdom",
        globals: true,
        // vitest 5 default - mock calls/results are cleared before each test
        clearMocks: true,
        setupFiles: "./test/vitest-setup.mjs",
        include: ["packages/**/*.test.js?(x)", "scripts/**/*.test.mjs"],
        exclude: ["packages/**/lib/**", "packages/**/node_modules/**"],
        coverage: {
            provider: "istanbul",
            thresholdAutoUpdate: true,
            reporter: ["lcov", "html"].concat(isCI ? ["json", "json-summary"] : []),
            thresholds: {
                lines: 99.95,
                branches: 98.32,
                functions: 100,
                statements: 99.95,
                perFile: false,
            },
            include: ["packages/**/src/**/*.{js,jsx,ts,tsx}"],
            exclude: ["**/*.mock.*", "**/types.{js,ts}", "packages/**/src/index.{js,ts,tsx}", "**/*.test.{js,jsx,ts,tsx}", "**/*.d.ts"],
        },
        css: false, // can help with source map accuracy
        reporters: ["verbose"],
    },
    resolve: {
        alias: [
            ...createPackageAliases(),
            // Ensure React is properly resolved and deduplicated
            { find: /^react$/, replacement: require.resolve("react") },
            { find: /^react-dom$/, replacement: require.resolve("react-dom") },
        ]
    }
});
