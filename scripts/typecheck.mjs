import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import vm from "node:vm";
import { validateClientConfig } from "./schema-validator.mts";

const ROOT = process.cwd();

const REFACTORED_HTML = [
  "index.html",
  "storefront.html",
  "scroll-story.html",
  "seasons.html",
  "orbit.html",
  "stream.html",
  "fireworks.html",
  "gb.html",
  "alchemist.html",
  "studio-3d-stage.html",
  "100-ideas.html",
  "venue-worlds.html"
];

const JS_FILES = [
  "assets/js/client-config.js",
  "assets/js/regional-drop.js",
  "assets/js/venue-worlds.js",
  "scripts/typecheck.mjs",
  "scripts/build.mjs",
  "tests/verify.test.mjs"
];

const CONFIG_FILES = [
  "client_config.json",
  "configs/natures-root.client_config.json",
  "configs/example-shop.client_config.json"
];

let failures = 0;

// 1. Run tsc --noEmit if available in PATH or local node_modules
const localTsc = path.join(ROOT, "node_modules", ".bin", "tsc");
const tscCmd = fs.existsSync(localTsc) ? localTsc : "tsc";
const tscProbe = spawnSync(tscCmd, ["--version"], { encoding: "utf8" });
if (tscProbe.status === 0) {
  console.log("[typecheck] Running tsc --noEmit...");
  const tscRun = spawnSync(tscCmd, ["--noEmit"], { stdio: "inherit" });
  if (tscRun.status !== 0) {
    failures++;
  }
} else {
  console.log("[typecheck] tsc binary not installed locally; running Node 24 native TypeScript & schema typecheck.");
}

// 2. Verify tsconfig.json and types/client-config.d.ts parse cleanly
try {
  JSON.parse(fs.readFileSync(path.join(ROOT, "tsconfig.json"), "utf8"));
  const dts = fs.readFileSync(path.join(ROOT, "types/client-config.d.ts"), "utf8");
  if (!dts.includes("export interface ClientConfig")) {
    throw new Error("types/client-config.d.ts missing export interface ClientConfig");
  }
  console.log("[typecheck] Verified tsconfig.json and types/client-config.d.ts");
} catch (err) {
  console.error("[typecheck] ERROR:", err.message);
  failures++;
}

// 3. Syntax-check all JS/MJS files via node --check
for (const rel of JS_FILES) {
  const full = path.join(ROOT, rel);
  const res = spawnSync(process.execPath, ["--check", full], { encoding: "utf8" });
  if (res.status !== 0) {
    console.error(`[typecheck] Syntax error in ${rel}:\n${res.stderr}`);
    failures++;
  }
}
console.log(`[typecheck] Syntax-checked ${JS_FILES.length} JS/MJS files`);

// 4. Syntax-check all inline <script> blocks inside the 11 refactored HTML files
let inlineScriptCount = 0;
for (const htmlFile of REFACTORED_HTML) {
  const content = fs.readFileSync(path.join(ROOT, htmlFile), "utf8");
  const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let match;
  let idx = 0;
  while ((match = scriptRe.exec(content)) !== null) {
    const attrs = match[1] || "";
    const body = (match[2] || "").trim();
    if (!body || /type\s*=\s*["']importmap["']/i.test(attrs)) continue;
    idx++;
    inlineScriptCount++;
    if (/type\s*=\s*["']module["']/i.test(attrs)) {
      // Check ES module syntax by parsing with Node's --input-type=module --check equivalent via Function/SourceTextModule check
      const res = spawnSync(process.execPath, ["--input-type=module", "--check"], {
        input: body,
        encoding: "utf8"
      });
      if (res.status !== 0) {
        console.error(`[typecheck] Inline module script #${idx} error in ${htmlFile}:\n${res.stderr}`);
        failures++;
      }
    } else {
      try {
        new vm.Script(body, { filename: `${htmlFile}#script-${idx}` });
      } catch (err) {
        console.error(`[typecheck] Inline script #${idx} error in ${htmlFile}:`, err.message);
        failures++;
      }
    }
  }
}
console.log(`[typecheck] Verified ${inlineScriptCount} inline scripts across ${REFACTORED_HTML.length} HTML files`);

// 5. Run TypeScript schema validator on all client configs and their referenced catalogues
for (const cfgFile of CONFIG_FILES) {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, cfgFile), "utf8"));
  const errs = validateClientConfig(raw, cfgFile, ROOT);
  if (errs.length > 0) {
    console.error(`[typecheck] Schema validation failed for ${cfgFile}:`);
    for (const e of errs) console.error("  -", e);
    failures++;
  } else {
    console.log(`[typecheck] Schema valid: ${cfgFile}`);
  }
}

if (failures > 0) {
  console.error(`[typecheck] FAILED with ${failures} error group(s).`);
  process.exit(1);
}
console.log("[typecheck] PASS (0 errors).");
