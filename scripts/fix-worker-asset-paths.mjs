/**
 * Rewrites absolute host paths that the OpenNext build bakes into the Worker
 * bundle on Windows back to relative module specifiers.
 *
 * On Windows the bundle ends up with imports like:
 *   import yoga from "D:/Mine Projects/site/.open-next/server-functions/default/
 *                     node_modules/next/dist/compiled/@vercel/og/yoga.wasm?module"
 * Wrangler uploads that file as the module
 *   server-functions/default/node_modules/.../yoga.wasm
 * so the absolute specifier resolves to nothing and every request fails at
 * runtime with HTTP 500 / error 1101:
 *   Module not found: d:/Mine%20Projects/.../yoga.wasm?module
 *
 * Making the specifier relative to the file that imports it ("./node_modules/…")
 * matches the uploaded module name.
 *
 * This is a no-op on Linux/macOS, where the specifiers are already relative, so
 * it is safe to run unconditionally after every build.
 */
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join, resolve, sep } from "node:path";

const ROOT = resolve(process.cwd(), ".open-next", "server-functions");

function collect(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = join(dir, entry);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    // node_modules holds the assets themselves, not importers worth rewriting
    if (st.isDirectory()) {
      if (entry !== "node_modules") collect(full, out);
    } else if (entry.endsWith(".mjs") || entry.endsWith(".js")) {
      out.push(full);
    }
  }
  return out;
}

let patchedFiles = 0;
let patchedRefs = 0;

for (const file of collect(ROOT)) {
  const dir = resolve(file, "..");
  // the same directory written the way the bundler emitted it
  const variants = [dir.split(sep).join("/"), dir.split(sep).join("\\\\"), dir];
  let code = readFileSync(file, "utf8");
  let changed = false;

  for (const variant of variants) {
    if (!variant) continue;
    let idx = 0;
    while ((idx = code.indexOf(variant + "/", idx)) !== -1) {
      code = code.slice(0, idx) + "./" + code.slice(idx + variant.length + 1);
      patchedRefs++;
      changed = true;
    }
  }

  if (changed) {
    writeFileSync(file, code);
    patchedFiles++;
    console.log(`  rewrote absolute specifiers in ${file.replace(process.cwd(), ".")}`);
  }
}

console.log(
  patchedRefs === 0
    ? "fix-worker-asset-paths: nothing to do (specifiers already relative)"
    : `fix-worker-asset-paths: rewrote ${patchedRefs} specifier(s) across ${patchedFiles} file(s)`
);
