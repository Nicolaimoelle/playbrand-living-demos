import fs from "node:fs";
import path from "node:path";
import { validateClientConfig } from "./schema-validator.mts";

const ROOT = process.cwd();
const DIST = path.join(ROOT, "dist");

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

const CONFIG_FILES = [
  "client_config.json",
  "configs/natures-root.client_config.json",
  "configs/example-shop.client_config.json"
];

const errors = [];

// 1. Validate all configs and referenced catalogues
for (const cfgRel of CONFIG_FILES) {
  const full = path.join(ROOT, cfgRel);
  if (!fs.existsSync(full)) {
    errors.push(`Missing config file: ${cfgRel}`);
    continue;
  }
  const parsed = JSON.parse(fs.readFileSync(full, "utf8"));
  errors.push(...validateClientConfig(parsed, cfgRel, ROOT));
}

// 2. Verify all refactored HTML files parse cleanly and reference existing local assets
const verifiedRefs = [];
for (const htmlRel of REFACTORED_HTML) {
  const full = path.join(ROOT, htmlRel);
  if (!fs.existsSync(full)) {
    errors.push(`Missing HTML file: ${htmlRel}`);
    continue;
  }
  const html = fs.readFileSync(full, "utf8");
  if (!/^<!doctype html>/i.test(html.trim())) {
    errors.push(`${htmlRel}: missing <!doctype html> declaration`);
  }
  if (!/<html\b/i.test(html) || !/<\/html>/i.test(html)) {
    errors.push(`${htmlRel}: unbalanced <html> tag`);
  }
  if (!/<head\b/i.test(html) || !/<\/head>/i.test(html)) {
    errors.push(`${htmlRel}: unbalanced <head> tag`);
  }
  if (!/<body\b/i.test(html) || !/<\/body>/i.test(html)) {
    errors.push(`${htmlRel}: unbalanced <body> tag`);
  }
  if (!html.includes("assets/js/client-config.js")) {
    errors.push(`${htmlRel}: must load shared assets/js/client-config.js`);
  }

  // Check every static local src="..." and href="..." attribute in HTML markup (outside scripts)
  const htmlNoScript = html.replace(/<script\b[\s\S]*?<\/script>/gi, "");
  const attrRe = /\b(?:src|href)\s*=\s*"([^"]*)"/gi;
  let m;
  while ((m = attrRe.exec(htmlNoScript)) !== null) {
    const ref = m[1].trim();
    if (!ref || ref.startsWith("#") || /^(https?:|mailto:|tel:|data:|javascript:)/i.test(ref)) continue;
    const cleanRef = ref.split("?")[0].split("#")[0];
    if (!cleanRef || cleanRef === "./") continue;
    const resolved = path.resolve(ROOT, cleanRef);
    if (!fs.existsSync(resolved)) {
      errors.push(`${htmlRel}: broken local reference "${ref}"`);
    } else {
      verifiedRefs.push(`${htmlRel} -> ${cleanRef}`);
    }
  }
}

if (errors.length > 0) {
  console.error("[build] Verification failed:");
  for (const e of errors) console.error("  -", e);
  process.exit(1);
}

// 3. Emit clean dist/ verification bundle
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

for (const htmlRel of REFACTORED_HTML) {
  copyRecursive(path.join(ROOT, htmlRel), path.join(DIST, htmlRel));
}
copyRecursive(path.join(ROOT, "client_config.json"), path.join(DIST, "client_config.json"));
copyRecursive(path.join(ROOT, "configs"), path.join(DIST, "configs"));
copyRecursive(path.join(ROOT, "assets"), path.join(DIST, "assets"));

const manifest = {
  builtAt: new Date().toISOString(),
  refactoredPages: REFACTORED_HTML,
  configs: CONFIG_FILES,
  verifiedLocalReferences: verifiedRefs.length
};
fs.writeFileSync(path.join(DIST, "build-manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");

console.log(`[build] Validated ${CONFIG_FILES.length} configs and ${REFACTORED_HTML.length} refactored HTML pages (${verifiedRefs.length} local asset references verified).`);
console.log("[build] Emitted verification bundle to dist/ (gitignored).");
