import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join } from "node:path";
import { createPowerOfTenExpressionGenerator } from "../exercices/generators/powerOfTenExpression.js";
import { buildCase, parameterCases, seeded } from "./fixtures/mathJaxCases.mjs";
import { launchBrowser, mathJaxOutputDirectory, openProbe, runtime, checkSpreadsheetFont } from "./helpers/mathJaxBrowserProbe.mjs";
import { sourceManifest, renderedIssues } from "./helpers/mathJaxConformity.mjs";

const require = createRequire(import.meta.url);
let available = true;
try { require.resolve(process.env.PLAYWRIGHT_MODULE || "playwright"); } catch { available = false; }

const tex = String.raw;

async function mathBaselines(formula) {
  return formula.evaluate(root => {
    const math = root.querySelector("mjx-container");
    const tokens = [...math.querySelectorAll("mjx-mn,mjx-mo")].filter(
      node => !node.closest("mjx-script,mjx-assistive-mml")
    );
    const lines = [];
    const halfEm = parseFloat(getComputedStyle(math).fontSize) / 2;
    for (const token of tokens) {
      // Une boîte inline sans hauteur matérialise la ligne de base du glyphe.
      const marker = document.createElement("span");
      marker.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
      token.append(marker);
      const baseline = marker.getBoundingClientRect().top;
      marker.remove();
      // Une nouvelle ligne est séparée d'un demi-cadratin au minimum.
      if (!lines.length || Math.abs(baseline - lines.at(-1)[0]) >= halfEm) lines.push([]);
      lines.at(-1).push(baseline);
    }
    return {
      blocks: root.querySelectorAll("mjx-container").length,
      fontSizes: [...new Set(tokens.map(token => getComputedStyle(token).fontSize))],
      lines: lines.map(line => ({ length: line.length, delta: Math.max(...line) - Math.min(...line) }))
    };
  });
}

test("les chiffres, opérateurs et égalités de chaque ligne de calcul partagent leur ligne de base", { skip: !available, timeout: 90000 }, async () => {
  const first = createPowerOfTenExpressionGenerator({
    termCount: 2, allowedExponents: [-2, 1], coefficientRange: ["5.7", 8], coefficientDecimalPlaces: [0, 1]
  });
  const random = [0, 0, 0, .75, 0, 0, 0, .9, 0, .75];
  const second = createPowerOfTenExpressionGenerator({
    termCount: 2, allowedExponents: [-1, 0], coefficientRange: ["1.9", "2.6"], coefficientDecimalPlaces: [0, 1],
    allowNegativeCoefficients: true, allowNegativeResult: true
  });
  const long = await buildCase(parameterCases.find(entry => entry.id === "puissances-dix-expressions"), 2026);
  const signs = await buildCase(parameterCases.find(entry => entry.id === "puissances-dix-signes"), 2026);
  const questions = [first(() => random.shift() ?? .4), second(seeded(8916817)), long.questions.at(-1), ...signs.questions];
  assert.deepEqual(questions.map(q => q.answers[0]), ["56.92", "-1.64", "-8131123.081238123", "-764.92", "-764.92"]);
  const output = await mathJaxOutputDirectory(process.env.MATHJAX_BASELINE_OUTPUT);
  const browser = await launchBrowser();
  const statement = ".dnb-power-expression-statement";
  const correction = ".dnb-power-expression-formula";
  async function check(formula) {
    await formula.locator("mjx-container").waitFor();
    const { blocks, lines, fontSizes } = await mathBaselines(formula);
    assert.equal(blocks, 1);
    assert.equal(fontSizes.length, 1, JSON.stringify(fontSizes));
    assert.ok(lines.length > 0 && lines.some(row => row.length >= 3), JSON.stringify(lines));
    assert.ok(lines.every(row => row.delta < 0.6), JSON.stringify(lines));
    return lines.length;
  }
  try {
    for (const width of [320, 375, 1440]) {
      const { context, page } = await openProbe(browser, width, { reader: true });
      try {
        await page.evaluate(({ questions, title }) => {
          window.mathJaxProbe.configure({ questions, title, correctionMode: "progressive" }, "direct", "slideshow", 2026);
        }, { questions: JSON.parse(JSON.stringify(questions)), title: long.title });
        for (const index of questions.keys()) {
          await page.evaluate(index => window.mathJaxProbe.show(index), index);
          await check(page.locator("#question " + statement));
          await page.evaluate(index => window.mathJaxProbe.correction(index), index);
          const lines = await check(page.locator("#feedback " + correction));
          if (index >= 3) {
            const formula = page.locator("#feedback " + correction);
            assert.equal(await formula.evaluate(node => getComputedStyle(node).color), "rgb(255, 138, 128)");
          }
          if (width === 1440 && index < 2) assert.equal(lines, 1);
          if (width === 320 && index === 2) assert.ok(lines > 1);
          if (output) await page.screenshot({ path: join(output, "lecteur-" + width + "-q" + (index + 1) + ".png"), fullPage: true });
        }
        if (width === 1440) {
          const [print] = await Promise.all([page.waitForEvent("popup"), page.evaluate(() => window.mathJaxProbe.export("correction"))]);
          await print.waitForFunction(() => document.documentElement.hasAttribute("data-export-ready"));
          await print.setViewportSize({ width: 794, height: 1123 });
          await print.emulateMedia({ media: "print" });
          for (const formula of await print.locator(statement + ", " + correction).all()) await check(formula);
          assert.ok(await check(print.locator(correction).nth(2)) > 1);
          if (output) await print.pdf({ path: join(output, "alignement-a4.pdf"), preferCSSPageSize: true, printBackground: true });
          await print.close();
        }
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
});
const parts = {
  good: tex`<p>\(\text{Donner la mesure.}\) \(\text{Puis vérifier.}\)</p>`,
  svg: tex`<p>\(\text{Calculer l’aire.}\)</p><svg width="40" height="25"><text x="0" y="12">A</text></svg>`,
  scratch: tex`<p>\(\text{Quel résultat s’affiche ?}\)</p><pre class="blocks">dire (résultat)</pre>`,
  controls: tex`<label><input type="checkbox">\(\text{Aucun de ces critères}\)</label>`,
  spreadsheet: tex`<p>\(\text{Quel calcul est saisi ?}\)</p><div class="spreadsheet-figure"><table><tr><td>12</td></tr></table></div><code class="sheet-formula">=B2*2</code>`,
  html: "<p>Déterminer la valeur.</p>",
  hybrid: tex`<p>Déterminer \(x\).</p>`,
  qcm: "<button>Une translation.</button>",
  checkbox: "<label><input type='checkbox'>Aucun de ces critères</label>",
  static: tex`<div>Donc \(x=7\).</div>`,
  step: tex`<div>On élève \(x\) au carré.</div>`,
  missing: tex`<div>\(\text{Une phrase.}\) \(30^\circ\)</div>`
};

test("vérification des nœuds après composition et de la police tableur", { skip: !available, timeout: 90000 }, async () => {
  const browser = await launchBrowser();
  try {
    for (const width of [320, 375, 1440]) {
      const { context, page } = await openProbe(browser, width);
      try {
        await page.setContent(`<meta charset="utf-8"><style>
          @font-face { font-family: 'Latin Modern Mono'; src: url('/assets/fonts/latin-modern-mono/lmmono10-regular.otf'); }
          .sheet-formula { font-family: 'Latin Modern Mono', monospace; }
        </style>${Object.entries(parts).map(([id, html]) => `<section id="${id}">${html}</section>`).join("")}`);
        await page.addScriptTag({ url: runtime });
        await page.evaluate(() => MathJax.startup.promise);
        const snapshots = await page.evaluate(async ids => {
          const { inspectRendered } = await import("/tests/helpers/mathJaxConformity.mjs");
          // La formule attendue est toujours dans la fixture. La supprimer du DOM
          // assure que la comparaison ne se contente pas de compter un bloc restant.
          document.querySelector("#missing mjx-container:last-child").remove();
          return Object.fromEntries(ids.map(id => [id, inspectRendered([document.getElementById(id)], { spreadsheet: id === "spreadsheet" })]));
        }, Object.keys(parts));
        const codes = id => renderedIssues(sourceManifest(parts[id], { spreadsheet: id === "spreadsheet" }), snapshots[id]).map(issue => issue.code);
        for (const id of ["good", "svg", "scratch", "controls", "spreadsheet"]) assert.deepEqual(codes(id), [], id);
        for (const id of ["html", "qcm", "checkbox"]) assert.deepEqual(codes(id), ["html-pedagogy"], id);
        for (const id of ["hybrid", "static", "step"]) assert.deepEqual(codes(id), ["hybrid-pedagogy"], id);
        assert.ok(codes("missing").includes("changed-math"));
        assert.deepEqual(await checkSpreadsheetFont(page, context, "#spreadsheet code"), []);
        if (width === 320) {
          await page.locator("#spreadsheet").evaluate(root => {
            const fallback = root.querySelector("code").cloneNode();
            fallback.style.fontFamily = "monospace";
            root.append(fallback);
          });
          assert.deepEqual((await checkSpreadsheetFont(page, context, "#spreadsheet code")).map(issue => issue.code), ["spreadsheet-font"]);
          const archive = await page.evaluate(async () => {
            const { createEvaluationContent } = await import("/core/export/exportContent.js");
            const { inspectPrintDom } = await import("/tests/helpers/mathJaxRenderedCases.mjs");
            const html = createEvaluationContent({ userAnswers: [{
              answerMode: "direct", question: String.raw`\(\text{Calculer.}\)`,
              displayAnswer: String.raw`<div><svg width="40" height="25"><text x="0" y="12">A</text></svg></div>Donc \(x=7\).`
            }] });
            const output = document.createElement("main");
            output.innerHTML = html;
            document.body.append(output);
            await MathJax.typesetPromise([output]);
            return inspectPrintDom({ html, ids: ["archive-figure"] });
          });
          assert.deepEqual(archive.find(item => item.surface === "correction").issues.map(issue => issue.code), ["hybrid-pedagogy"]);
          const sheet = await page.evaluate(async html => {
            const { inspectPrintDom } = await import("/tests/helpers/mathJaxRenderedCases.mjs");
            const output = document.querySelector("main");
            MathJax.typesetClear([output]);
            output.innerHTML = html;
            output.querySelector("td").textContent = "21";
            await MathJax.typesetPromise([output]);
            return inspectPrintDom({ html, ids: ["spreadsheet-grid"], spreadsheet: true });
          }, `<section class="evaluation-question"><div class="archive-question-content">${parts.spreadsheet}</div></section>`);
          assert.deepEqual(sheet.find(item => item.surface === "table").issues.map(issue => issue.code), ["changed-table"]);
        }
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
});
