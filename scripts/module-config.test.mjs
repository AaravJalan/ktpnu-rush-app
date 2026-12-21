import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { test } from "node:test";
import { loadConfigFromFile } from "vite";

const root = path.resolve(import.meta.dirname, "..");

test("root package uses ESM with expected Node engine and Vite config resolves all aliases", async () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  assert.equal(pkg.type, "module");
  assert.equal(pkg.engines?.node, ">=24.12.0");

  const loaded = await loadConfigFromFile(
    { command: "build", mode: "production" },
    path.join(root, "vite.config.ts"),
    root
  );
  assert.ok(loaded, "Expected Vite to load vite.config.ts under ESM");
  const { config } = loaded;
  assert.equal(config.server?.port, 3000);
  assert.equal(config.build?.outDir, "build");

  const rawTsconfig = fs.readFileSync(path.join(root, "tsconfig.json"), "utf8");
  const tsconfig = JSON.parse(
    rawTsconfig.replace(/"(?:\\.|[^"\\])*"|(\/\*[\s\S]*?\*\/|\/\/.*)/g, (m, comment) =>
      comment ? "" : m
    )
  );
  const expectedAliases = {
    "@": "src",
    "@images": "src/Assets/Images",
    "@login": "src/Components/Login",
    "@portal": "src/Components/Portal",
    "@delib": "src/Components/Delib",
    "@framework": "src/Components/Framework",
  };
  for (const [alias, relDir] of Object.entries(expectedAliases)) {
    const resolved = config.resolve?.alias?.[alias];
    assert.equal(resolved, path.join(root, relDir));
    assert.equal(fs.existsSync(resolved), true, `Missing alias directory ${resolved}`);
    assert.deepEqual(tsconfig.compilerOptions.paths[`${alias}/*`], [`./${relDir}/*`]);
  }
});

test("CommonJS scripts stay interoperable and Congrats uses the react-use ESM subpath", () => {
  const require = createRequire(import.meta.url);
  const { syncDeadline } = require("./sync-deadline.cjs");
  assert.equal(typeof syncDeadline, "function");

  const congrats = fs.readFileSync(
    path.join(root, "src/Components/Portal/Congrats.tsx"),
    "utf8"
  );
  assert.match(congrats, /from\s+["']react-use\/esm\/useWindowSize["']/);
  assert.doesNotMatch(congrats, /react-use\/lib\//);
  const esmHook = fs.readFileSync(
    path.join(root, "node_modules/react-use/esm/useWindowSize.js"),
    "utf8"
  );
  assert.match(esmHook, /export default useWindowSize/);
});
