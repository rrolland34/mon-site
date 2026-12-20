import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join } from "node:path";
import { createPowerOfTenExpressionGenerator } from "../exercices/generators/powerOfTenExpression.js";
import { buildCase, parameterCases, seeded } from "./fixtures/mathJaxCases.mjs";
import { launchBrowser, mathJaxOutputDirectory, openProbe, runtime } from "./helpers/mathJaxBrowserProbe.mjs";

const require = createRequire(import.meta.url);
let available = true;
try { require.resolve(process.env.PLAYWRIGHT_MODULE || "playwright"); } catch { available = false; }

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
    const { blocks, lines, fontSizes } = await formula.evaluate(async root => {
      const { measurePowerBaselines } = await import("/tests/helpers/mathJaxTypography.mjs");
      return measurePowerBaselines(root);
    });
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

const chainSelector = "[class$='-formula']:has(mjx-mrow[class$='-chain']):not(.dnb-power-expression-formula)";

test("la sonde distingue les décalages légitimes et détecte les défauts de composition", { skip: !available }, async () => {
  const browser = await launchBrowser();
  try {
    const { page } = await openProbe(browser, 320);
    await page.setContent(String.raw`<style>body{font-size:20px}</style>
      <div id="bounds"><span class="fixture-formula">\(\class{fixture-chain}{
        \class{fixture-term}{a_2^3+\sqrt{3}}\class{fixture-term}{{}=\dfrac{25}{4}}\class{fixture-term}{{}=6{,}25}
      }\)</span></div>`);
    await page.addStyleTag({ content: `
      .fixture-formula { display:inline-block; max-width:100%; }
      .fixture-chain { display:flex; flex-wrap:wrap; align-items:baseline; }
      .fixture-term { flex:none; }
    ` });
    await page.addScriptTag({ url: new URL(runtime, "http://mathjax-conformite.test").href });
    await page.evaluate(() => MathJax.startup.promise);
    const snapshots = await page.evaluate(async () => {
      const { measureEqualityTypography } = await import("http://mathjax-conformite.test/tests/helpers/mathJaxTypography.mjs");
      const formula = document.querySelector(".fixture-formula");
      const chain = formula.querySelector(".fixture-chain");
      const normal = measureEqualityTypography(formula);
      const radicand = formula.querySelector("mjx-msqrt mjx-box mjx-mn");
      radicand.style.position = "relative";
      radicand.style.top = "2px";
      const shiftedRadicand = measureEqualityTypography(formula);
      radicand.removeAttribute("style");
      const availableWidth = chain.getBoundingClientRect().width + 20;
      chain.style.alignItems = "stretch";
      const unaligned = measureEqualityTypography(formula);
      chain.style.alignItems = "baseline";
      const number = chain.lastElementChild.querySelector("mjx-mn");
      number.style.fontSize = "70%";
      const mixedSizes = measureEqualityTypography(formula);
      number.style.fontSize = "";
      const bounds = document.querySelector("#bounds");
      bounds.style.cssText = "width:2em; max-height:1em; overflow:hidden";
      const clipped = measureEqualityTypography(formula);
      bounds.style.cssText = "position:relative; left:100vw";
      const overflow = measureEqualityTypography(formula);
      bounds.style.cssText = "";
      chain.style.cssText = `display:grid; grid-template-columns:max-content; row-gap:.2em; width:${availableWidth}px`;
      const forcedWrap = measureEqualityTypography(formula);
      return { normal, shiftedRadicand, unaligned, mixedSizes, clipped, overflow, forcedWrap };
    });
    assert.deepEqual(snapshots.normal, { issues: [], lines: [3], terms: 3 });
    assert.ok(snapshots.shiftedRadicand.issues.includes("misaligned-baseline"), JSON.stringify(snapshots.shiftedRadicand));
    assert.ok(snapshots.unaligned.issues.includes("misaligned-baseline"), JSON.stringify(snapshots));
    assert.ok(snapshots.mixedSizes.issues.includes("uneven-font-size"));
    assert.ok(snapshots.clipped.issues.includes("clipped-expression"));
    assert.ok(snapshots.overflow.issues.includes("horizontal-overflow"));
    assert.ok(snapshots.forcedWrap.issues.includes("premature-wrap"));
  } finally {
    await browser.close();
  }
});

test("les chaînes du lecteur se replient à 320 et 375 px et restent horizontales si elles tiennent", { skip: !available, timeout: 180000 }, async () => {
  const output = await mathJaxOutputDirectory(process.env.MATHJAX_TYPOGRAPHY_OUTPUT);
  const browser = await launchBrowser();
  try {
    for (const width of [320, 375, 1440]) {
      const { context, page } = await openProbe(browser, width, { reader: true });
      try {
        const measurements = await page.evaluate(async ({ chainSelector }) => {
          const { buildCase, parameterCases, suites } = await import("/tests/fixtures/mathJaxCases.mjs");
          const { measureEqualityTypography } = await import("/tests/helpers/mathJaxTypography.mjs");
          const waitForMath = async () => {
            await MathJax.startup.promise;
            for (let frame = 0; frame < 60; frame++) {
              if (!/\\[()[\]]/.test(document.querySelector("#feedback").innerText)) {
                await document.fonts.ready;
                return;
              }
              await new Promise(resolve => requestAnimationFrame(resolve));
            }
            throw new Error("Correction MathJax incomplète.");
          };
          const rows = [];
          for (const id of ["sud", "ref2", "perso", "variantes", "fractions-sommes-variantes", "difference-carres-variantes", "difference-carres-entiers"]) {
            const fixture = [...suites, ...parameterCases].find(suite => suite.id === id);
            const exercise = await buildCase(fixture, 17);
            mathJaxProbe.configure(exercise, "direct", "slideshow", 17);
            for (const [index, question] of exercise.questions.entries()) {
              mathJaxProbe.show(index);
              mathJaxProbe.correction(index);
              do {
                await waitForMath();
                for (const root of document.querySelectorAll("#feedback " + chainSelector)) {
                  const statement = document.querySelector("#question .dnb-difference-of-squares-statement");
                  const statementBounds = statement?.getBoundingClientRect();
                  const overflow = statementBounds && [...statement.querySelectorAll("mjx-mrow[class$='-statement-part']")]
                    .some(part => {
                      const bounds = part.getBoundingClientRect();
                      return bounds.left < statementBounds.left - 0.6 || bounds.right > statementBounds.right + 0.6;
                    });
                  rows.push({ id: question.id.startsWith("dnb.algebra-") ? "algebre" : id, question: question.id, ...measureEqualityTypography(root),
                    color: getComputedStyle(root).color, ...(statement && { statementOverflow: overflow }) });
                }
              } while (mathJaxProbe.next());
            }
          }
          return rows;
        }, { chainSelector });
        assert.deepEqual(Object.fromEntries([...Map.groupBy(measurements, row => row.id)].map(([id, rows]) => [id, rows.length])), {
          sud: 8, ref2: 4, perso: 7, algebre: 23, variantes: 6, "fractions-sommes-variantes": 7,
          "difference-carres-variantes": 6, "difference-carres-entiers": 7
        });
        for (const row of measurements) {
          assert.deepEqual(row.issues, [], `${width} px : ${JSON.stringify(row)}`);
          assert.ok(!row.statementOverflow, `${width} px : ${JSON.stringify(row)}`);
          const color = ["fractions-sommes-variantes", "algebre"].includes(row.id) ? "rgb(255, 255, 255)" : "rgb(255, 138, 128)";
          assert.equal(row.color, color, JSON.stringify(row));
          // La variante hors DNB peut dépasser même la colonne du lecteur à 1 440 px.
          // La mesure signale déjà un repli prématuré si le dernier membre y tient.
          if (width === 1440 && !["deux-racines-calculatrice", "entier-12000-numeric"].includes(row.question)) {
            assert.deepEqual(row.lines, [row.terms], JSON.stringify(row));
          }
        }
        const ref2 = measurements.find(row => row.id === "ref2" && row.question === "q2");
        if (width === 320) assert.ok(ref2.lines.length > 1, JSON.stringify(ref2));
        const long = measurements.find(row => row.question === "deux-racines-calculatrice");
        if (width === 320) assert.ok(long.lines.length > 1, JSON.stringify(long));
        if (output) await page.screenshot({ path: join(output, `difference-carres-lecteur-${width}.png`), fullPage: true });
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
});

test("les Corrections et les Archives conservent leurs chaînes dans la largeur imprimable A4", { skip: !available, timeout: 150000 }, async () => {
  const output = await mathJaxOutputDirectory(process.env.MATHJAX_TYPOGRAPHY_OUTPUT);
  const browser = await launchBrowser();
  try {
    const { page } = await openProbe(browser, 1440, { reader: true });
    for (const [id, count] of [["sud", 8], ["ref2", 4], ["perso", 6], ["perso-lot2a", 7],
      ["difference-carres-variantes", 6], ["difference-carres-entiers", 7]]) {
      for (const variant of ["correction", "archive"]) {
        const source = await page.evaluate(async ({ id, variant }) => {
          const { buildCase, parameterCases, suites } = await import("/tests/fixtures/mathJaxCases.mjs");
          const { printSource } = await import("/tests/helpers/mathJaxRenderedCases.mjs");
          const suite = [...suites, ...parameterCases].find(suite => suite.id === (id === "perso-lot2a" ? "perso" : id));
          if (id !== "perso" && id !== "perso-lot2a") return printSource(suite, 17, "direct", variant);
          // Rejouer les témoins physiques T1 et 2A sur leurs modèles d’origine.
          const exercise = await buildCase(suite, 17);
          const questions = exercise.questions.filter(q => !q.id.startsWith("dnb.algebra-") &&
            !["dnb.linear-equation", "dnb.zero-product-equation", "dnb.square-equation"].includes(q.id) &&
            (id !== "perso" || q.id !== "dnb.difference-of-squares-evaluation"));
          return printSource({ ...suite, build: () => ({ ...exercise, questions }) }, 17, "direct", variant);
        }, { id, variant });
        const [print] = await Promise.all([page.waitForEvent("popup"), page.evaluate(variant => mathJaxProbe.export(variant), variant)]);
        try {
          await print.waitForFunction(() => document.documentElement.hasAttribute("data-export-ready"));
          // La vue emulée doit prendre en compte les 18 mm de marge de chaque côté.
          await print.setViewportSize({ width: 658, height: 1123 });
          await print.emulateMedia({ media: "print" });
          const result = await print.evaluate(async ({ chainSelector, source }) => {
            const { inspectPrintDom } = await import("/tests/helpers/mathJaxRenderedCases.mjs");
            const { measureEqualityTypography } = await import("/tests/helpers/mathJaxTypography.mjs");
            await document.fonts.ready;
            return {
              contentIssues: inspectPrintDom(source).filter(row => row.issues.length),
              chains: [...document.querySelectorAll(chainSelector)].map(measureEqualityTypography)
            };
          }, { chainSelector, source });
          assert.deepEqual(result.contentIssues, [], `${id}/${variant}`);
          assert.equal(result.chains.length, count, `${id}/${variant}`);
          assert.deepEqual(result.chains.flatMap(chain => chain.issues), [], `${id}/${variant}`);
          const pdf = await print.pdf({ preferCSSPageSize: true, printBackground: true,
            ...(output && { path: join(output, `${id}-${variant}.pdf`) }) });
          const a4 = [...pdf.toString("latin1").matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)];
          assert.ok(a4.length && a4.every(([, w, h]) => Math.abs(w - 595) < 3 && Math.abs(h - 842) < 3), `${id}/${variant}`);
        } finally {
          await print.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
});
