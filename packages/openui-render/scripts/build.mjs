import fs from "fs";
import path from "path";
import * as esbuild from "esbuild";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const reactFacade = path.join(root, "src/shims/react-facade.ts");
const outfile = path.join(root, "dist/esm/index.js");

function reactShimPlugin() {
  return {
    name: "react-17-shim",
    setup(build) {
      build.onResolve({ filter: /^react$/ }, (args) => {
        const importer = args.importer || "";
        const passThrough = importer.startsWith(path.join(root, "src/shims"))
          || importer.includes(`${path.sep}node_modules${path.sep}react${path.sep}`);
        if (passThrough) {
          return { path: "react", external: true };
        }
        return { path: reactFacade };
      });
      build.onResolve({ filter: /^react\/jsx-runtime$/ }, () => ({
        path: "react/jsx-runtime",
        external: true,
      }));
      build.onResolve({ filter: /^react\/jsx-dev-runtime$/ }, () => ({
        path: "react/jsx-dev-runtime",
        external: true,
      }));
      build.onResolve({ filter: /^react-dom$/ }, () => ({
        path: "react-dom",
        external: true,
      }));
      build.onResolve({ filter: /^zod(\/.*)?$/ }, (args) => ({
        path: args.path,
        external: true,
      }));
    },
  };
}

function assertReact17Safe(js) {
  const named = [...js.matchAll(/import\s*\{([^}]+)\}\s*from\s*["']react["']/g)];
  const blocked = ["useSyncExternalStore", "useInsertionEffect", "useId"];
  if (js.includes("/node_modules/react/") || js.includes('__require("') || js.includes("__require('")) {
    throw new Error("产物把 react 解析成了绝对路径或动态 require");
  }
  named.forEach((match) => {
    blocked.forEach((name) => {
      const names = match[1].split(",").map((part) => part.trim().split(/\s+as\s+/)[0]);
      if (names.includes(name)) {
        throw new Error(`产物仍从 react 引入 ${name}`);
      }
    });
  });
}

const shared = {
  absWorkingDir: root,
  bundle: true,
  jsx: "automatic",
  define: {
    "process.env.NODE_ENV": '"production"',
  },
  loader: {
    ".css": "css",
    ".less": "css",
    ".woff": "file",
    ".woff2": "file",
    ".ttf": "file",
  },
  logLevel: "info",
};

await esbuild.build({
  ...shared,
  entryPoints: [path.join(root, "src/index.ts")],
  outfile,
  format: "esm",
  platform: "browser",
  target: "es2018",
  plugins: [reactShimPlugin()],
  sourcemap: true,
  tsconfigRaw: {
    compilerOptions: {
      jsx: "react-jsx",
    },
  },
  footer: {
    js: 'import "./index.css";',
  },
});

const js = fs.readFileSync(outfile, "utf8");
assertReact17Safe(js);

fs.copyFileSync(
  path.join(root, "src/public-api.d.ts"),
  path.join(root, "dist/esm/index.d.ts"),
);

const { generatePrompt } = await import("./generate-prompt.mjs");
await generatePrompt();
