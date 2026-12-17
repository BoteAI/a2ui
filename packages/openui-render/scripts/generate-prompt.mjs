/**
 * 根据 openuiLibrary + 手写 prompt-options 生成 system-prompt.md。
 * 组件 / library / prompt-options 变更后执行：yarn generate:prompt
 * （prompt-options.ts 本身不自动生成，与官方 demo 一致。）
 */
import fs from "fs";
import path from "path";
import { createRequire } from "module";
import * as esbuild from "esbuild";
import { fileURLToPath } from "url";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const promptOut = path.join(root, "dist/write-prompt.cjs");
const mdOut = path.join(root, "system-prompt.md");

export async function generatePrompt() {
  await esbuild.build({
    absWorkingDir: root,
    entryPoints: [path.join(root, "scripts/write-prompt-entry.ts")],
    outfile: promptOut,
    bundle: true,
    format: "cjs",
    platform: "node",
    target: "node18",
    jsx: "automatic",
    define: {
      "process.env.NODE_ENV": '"production"',
      "process.env.OPENUI_PROMPT_OUT": JSON.stringify(mdOut),
    },
    loader: {
      ".css": "css",
      ".less": "css",
      ".woff": "file",
      ".woff2": "file",
      ".ttf": "file",
    },
    plugins: [{
      name: "stub-css",
      setup(build) {
        build.onLoad({ filter: /\.(css|less)$/ }, () => ({ contents: "", loader: "js" }));
      },
    }],
    logLevel: "info",
    tsconfigRaw: {
      compilerOptions: {
        jsx: "react-jsx",
      },
    },
  });

  require(promptOut);

  if (!fs.existsSync(mdOut)) {
    throw new Error(`未写出 ${mdOut}`);
  }
  console.log(`wrote ${path.relative(root, mdOut)} (${fs.statSync(mdOut).size} bytes)`);
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) {
  await generatePrompt();
}
