import { parseArgs } from "node:util";
import { performance } from "node:perf_hooks";
import { mkdir, realpath, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { buildCase, modes, parameterCases, seeds, sourceSurfaces, suites, widths } from "../fixtures/mathJaxCases.mjs";
import { sourceIssues } from "./mathJaxConformity.mjs";
import { checkSpreadsheetFont, launchBrowser, openProbe } from "./mathJaxBrowserProbe.mjs";
import { inspectReader } from "./mathJaxRenderedCases.mjs";

const start = performance.now();
const { positionals: [kind], values } = parseArgs({
  allowPositionals: true,
  options: {
    suite: { type: "string", multiple: true },
    seed: { type: "string", multiple: true },
    width: { type: "string", multiple: true },
    output: { type: "string" }
  }
});
if (!["source", "browser", "pdf"].includes(kind)) {
  throw new Error("Usage : node tests/helpers/checkMathJaxConformity.mjs source|browser|pdf [--suite id] [--seed n] [--width n] [--output dossier]");
}
const all = [...suites, ...parameterCases];
const selected = values.suite?.map(id => {
  const suite = all.find(item => item.id === id);
  if (!suite) throw new Error(`Cas inconnu : ${id}`);
  return suite;
}) ?? (kind === "pdf" ? suites : all);
const sample = values.seed?.map(Number) ?? (kind === "pdf" ? [17] : seeds);
const screens = values.width?.map(Number) ?? widths;
if (sample.some(seed => !Number.isInteger(seed) || seed < 0 || seed > 2 ** 32 - 1) ||
    screens.some(width => !widths.includes(width))) throw new Error("Graine ou largeur invalide.");

async function reportDirectory(location) {
  if (!location) return null;
  const output = resolve(location);
  const parent = await realpath(resolve(output, ".."));
  const target = resolve(parent, relative(resolve(output, ".."), output));
  const repo = fileURLToPath(new URL("../../", import.meta.url));
  const outside = [repo, process.env.OneDrive, process.env.OneDriveConsumer, process.env.OneDriveCommercial]
    .filter(Boolean).every(directory => {
      const path = relative(directory, target);
      return path.startsWith(".." + sep) || isAbsolute(path);
    });
  if (!outside || /(?:onedrive|dropbox|google drive)/i.test(target)) throw new Error("Rapport dans un dossier synchronisé ou dans le dépôt.");
  await mkdir(target, { recursive: true });
  const resolved = await realpath(target);
  if (relative(target, resolved)) throw new Error("Le dossier de rapport doit être un dossier local direct.");
  return resolved;
}

const destination = await reportDirectory(values.output);
const observations = [];
const executionErrors = [];
let pdfCount = 0;
const note = (suite, result, meta) => observations.push(...result.map(row => ({ suite: suite.id, ...meta, ...row })));

if (kind === "source") {
  for (const suite of selected) for (const seed of sample) {
    const exercise = await buildCase(suite, seed);
    for (const question of exercise.questions) {
      if (suite.filter && !suite.filter.includes(question.id)) continue;
      for (const mode of ["direct", "qcm", ...(question.answerMode === "point" ? ["point"] : [])]) {
        if (question.answerMode === "qcm" && mode === "direct") continue;
        const options = { spreadsheet: suite.spreadsheet };
        const result = Object.entries(sourceSurfaces(question, mode, options))
          .map(([surface, manifest]) => ({ question: question.id, surface, issues: sourceIssues(manifest) }));
        note(suite, result, { seed, mode });
      }
    }
  }
} else {
  const browser = await launchBrowser();
  const jobs = sample.flatMap(seed => (kind === "browser" ? screens : [1440]).flatMap(width =>
    selected.map(suite => ({ suite, seed, width }))));
  async function run({ suite, seed, width }, { context, page }) {
    if (kind === "browser") {
      note(suite, await inspectReader(page, suite.id, seed), { seed, width });
      if (suite.spreadsheet) note(suite, [{
        question: "document", surface: "font", issues: await checkSpreadsheetFont(page, context, "#feedback code.sheet-formula")
      }], { seed, width });
      return;
    }
    for (const mode of modes) for (const variant of ["statement", "correction", "archive"]) {
      const meta = { seed, mode, variant };
      try {
        const source = await page.evaluate(async ({ id, seed, mode, variant }) => {
          const { suites, parameterCases } = await import("/tests/fixtures/mathJaxCases.mjs");
          const { printSource } = await import("/tests/helpers/mathJaxRenderedCases.mjs");
          return printSource([...suites, ...parameterCases].find(suite => suite.id === id), seed, mode, variant);
        }, { id: suite.id, ...meta });
        const [popup] = await Promise.all([page.waitForEvent("popup"), page.evaluate(variant => mathJaxProbe.export(variant), variant)]);
        try {
          await popup.waitForFunction(() => document.documentElement.hasAttribute("data-export-ready"));
          await popup.emulateMedia({ media: "print" });
          note(suite, await popup.evaluate(async source => {
            const { inspectPrintDom } = await import("/tests/helpers/mathJaxRenderedCases.mjs");
            return inspectPrintDom(source);
          }, source), meta);
          if (suite.spreadsheet && (variant !== "statement" || mode !== "direct")) {
            const selector = variant === "statement" ? ".archive-qcm code.sheet-formula" : ".evaluation-answer code.sheet-formula";
            note(suite, [{ question: "document", surface: "font", issues: await checkSpreadsheetFont(popup, context, selector) }], meta);
          }
          const pdf = await popup.pdf({ preferCSSPageSize: true, printBackground: true });
          const binary = pdf.toString("latin1");
          const a4 = [...binary.matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)];
          if (!binary.startsWith("%PDF-") || !a4.length || a4.some(([, w, h]) => Math.abs(w - 595) > 3 || Math.abs(h - 842) > 3)) {
            throw new Error("Format A4 non vérifié.");
          }
          pdfCount++;
        } finally {
          await popup.close();
        }
      } catch (error) {
        executionErrors.push({ suite: suite.id, ...meta, error: String(error) });
      }
    }
  }
  // Réemploi de la page pour limiter le coût, avec un document par travailleur.
  const groups = Map.groupBy(jobs, job => job.width);
  const batches = [...groups].flatMap(([width, items]) => Array.from(
    { length: 3 }, (_, index) => ({ width, items: items.filter((_, n) => n % 3 === index) })
  )).filter(({ items }) => items.length);
  let next = 0;
  try {
    await Promise.all(Array.from({ length: 3 }, async () => {
      while (next < batches.length) {
        const { width, items } = batches[next++];
        let probe;
        try {
          probe = await openProbe(browser, width, { reader: true });
          for (const job of items) {
            try { await run(job, probe); }
            catch (error) { executionErrors.push({ suite: job.suite.id, seed: job.seed, width, error: String(error) }); }
          }
        } catch (error) {
          executionErrors.push({ width, suites: items.map(job => job.suite.id), error: String(error) });
        } finally {
          await probe?.context.close();
        }
      }
    }));
  } finally {
    await browser.close();
  }
}

const issues = observations.filter(row => row.issues.length);
const distinct = new Set(issues.map(row => [row.suite, row.question, row.surface].join("/")));
const counts = Object.fromEntries([...Map.groupBy(issues.flatMap(row => row.issues), issue => issue.code)]
  .map(([code, list]) => [code, list.length]));
const report = { kind, seconds: Math.round(performance.now() - start) / 1000, observations: observations.length,
  distinct: distinct.size, counts, pdfCount, executionErrors, issues };
if (destination) await writeFile(join(destination, `mathjax-${kind}.json`), JSON.stringify(report, null, 2));
console.log({ ...report, issues: undefined });
for (const row of issues.slice(0, 15)) {
  console.log(`${row.suite}/${row.question}/${row.surface} : ${row.issues.map(issue => issue.code).join(", ")}`);
}
if (executionErrors.length) process.exitCode = 2;
else if (issues.length) process.exitCode = 1;
