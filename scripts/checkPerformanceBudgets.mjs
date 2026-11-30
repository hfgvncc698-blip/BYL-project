import { readdirSync, readFileSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import path from "node:path";

const assetsDir = path.resolve("dist/assets");
const assetNames = readdirSync(assetsDir);

const gzipKiB = (assetName) =>
  gzipSync(readFileSync(path.join(assetsDir, assetName))).byteLength / 1024;

const findAsset = (prefix, { exclude = [] } = {}) =>
  assetNames.find(
    (name) =>
      name.startsWith(`${prefix}-`) &&
      name.endsWith(".js") &&
      exclude.every((excludedPrefix) => !name.startsWith(`${excludedPrefix}-`))
  );

const budgets = [
  { prefix: "index", maxGzipKiB: 150 },
  { prefix: "vendor-react", maxGzipKiB: 70 },
  { prefix: "vendor-ui", maxGzipKiB: 165 },
  {
    prefix: "vendor-firebase",
    exclude: ["vendor-firebase-functions", "vendor-firebase-storage"],
    maxGzipKiB: 150,
  },
  { prefix: "CoachDashboard", maxGzipKiB: 70 },
  { prefix: "Clientdashboard", maxGzipKiB: 35 },
  { prefix: "Clients", maxGzipKiB: 15 },
  { prefix: "ProgramsPage", maxGzipKiB: 10 },
  // Includes bounded loading/retry UI and confirmation of calendar writes.
  { prefix: "SessionPlayer", maxGzipKiB: 38 },
];

const failures = [];
const measured = [];

// A small entry chunk can still eagerly import hundreds of KiB. Check the
// complete initial dependency set from Vite's HTML, not only individual chunks.
const entryHtml = readFileSync(path.resolve("dist/index.html"), "utf8");
const initialAssets = [...new Set(
  [...entryHtml.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)]
    .map(match => path.basename(match[1]))
)];
if (!initialAssets.length) failures.push("aucun script initial détecté");
const initialGzipKiB = initialAssets.reduce((sum, name) => sum + gzipKiB(name), 0);
measured.push(`initial total (${initialAssets.length} fichiers): ${initialGzipKiB.toFixed(1)} KiB / 490 KiB`);
if (initialGzipKiB > 490) failures.push(`initial total: ${initialGzipKiB.toFixed(1)} KiB > 490 KiB`);
for (const prefix of ["vendor-firebase-functions", "vendor-firebase-storage", "react-pdf.browser", "reactBigCalendarDnd"]) {
  if (initialAssets.some(name => name.startsWith(`${prefix}-`))) {
    failures.push(`${prefix} doit rester chargé à la demande`);
  }
}

// Guard the actual responsive homepage assets, separately from JavaScript.
for (const [name, maxKiB] of [
  ["hero-fitness-nutrition-light-v5-mobile.webp", 75],
  ["hero-fitness-nutrition-v5-mobile.webp", 75],
  ["hero-fitness-nutrition-light-v5.webp", 170],
  ["hero-fitness-nutrition-v5.webp", 245],
  ["Mockup.webp", 70],
]) {
  const size = statSync(path.resolve("dist", name)).size / 1024;
  measured.push(`${name}: ${size.toFixed(1)} KiB / ${maxKiB} KiB`);
  if (size > maxKiB) failures.push(`${name}: ${size.toFixed(1)} KiB > ${maxKiB} KiB`);
}

for (const budget of budgets) {
  const assetName = findAsset(budget.prefix, { exclude: budget.exclude || [] });
  if (!assetName) {
    failures.push(`asset manquant pour ${budget.prefix}`);
    continue;
  }

  const size = gzipKiB(assetName);
  measured.push(`${budget.prefix}: ${size.toFixed(1)} KiB / ${budget.maxGzipKiB} KiB`);
  if (size > budget.maxGzipKiB) {
    failures.push(`${budget.prefix}: ${size.toFixed(1)} KiB > ${budget.maxGzipKiB} KiB`);
  }
}

console.log(`[perf] Budgets gzip\n${measured.map((line) => `- ${line}`).join("\n")}`);

if (failures.length) {
  console.error(`[perf] Régression détectée\n${failures.map((line) => `- ${line}`).join("\n")}`);
  process.exitCode = 1;
} else {
  console.log("[perf] Tous les budgets sont respectés.");
}
