#!/usr/bin/env node
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import chalk from "chalk";
import shell from "shelljs";
import { getUploadyVersion } from "./uploadyVersion.mjs";
import { getPackageName, copyFilesToPackage } from "./utils.mjs";

const __dirname = fileURLToPath(new URL(".", import.meta.url));

const ENVS = ["esm", "cjs"];

const src = "src";

const ignored = [
    "**/*.story.js",
    "**/*.stories.js",
    "**/*.test.js",
    "**/*.test.ts",
    "**/*.test.tsx",
    "**/types.js",
    "**/types.ts",
    "**/tests/**",
].join(",");

const uploadyVersion = getUploadyVersion();

const runWithEnv = (pkgeName, env) => {
    console.log(chalk.bold(chalk.cyan(`___ building: ${pkgeName} ___ env = ${env}`)));

    const result = shell.exec(`BABEL_ENV="${env}" BUILD_TIME_VERSION="${uploadyVersion}" babel --root-mode upward --extensions .js,.jsx,.ts,.tsx ${src} -d lib/${env} --ignore ${ignored}`);

    if (result.code) {
        console.log(chalk.red(`BUILD ERROR!!! (${result.code}) (${env})`));
    } else {
        console.log(chalk.green(`___ finished building ${pkgeName} (${env}) ___`));
    }

    return result.code;
};

const build = () => {
    const pkgDir = process.cwd(),
        pkgeName = getPackageName(pkgDir),
        scriptsDir = __dirname;

    console.log(chalk.bold(chalk.cyan(`___ copying mandatory build files to: ${pkgeName} ___`)));

    copyFilesToPackage(scriptsDir, pkgDir, [
        "../.npmignore",
        "../LICENSE.md"
    ]);

    const exitCodes = ENVS.map((env) => runWithEnv(pkgeName, env));

    //converted (TS) packages emit their declarations to lib/types
    if (fs.existsSync(path.join(pkgDir, "tsconfig.json"))) {
        console.log(chalk.bold(chalk.cyan(`___ emitting type declarations: ${pkgeName} ___`)));
        exitCodes.push(shell.exec("tsc -b").code);
    }

    const failed = exitCodes.find(Boolean);

    return process.exit(failed);
};

build();
