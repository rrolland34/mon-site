import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { launchBrowser, openProbe, runtime, checkSpreadsheetFont } from "./helpers/mathJaxBrowserProbe.mjs";
import { sourceManifest, renderedIssues } from "./helpers/mathJaxConformity.mjs";

const require = createRequire(import.meta.url);
let available = true;
try { require.resolve(process.env.PLAYWRIGHT_MODULE || "playwright"); } catch { available = false; }

const tex = String.raw;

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
