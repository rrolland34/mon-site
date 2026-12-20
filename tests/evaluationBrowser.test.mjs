import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { createRequire } from "node:module";
import { launchBrowser, openProbe, mathJaxOutputDirectory } from "./helpers/mathJaxBrowserProbe.mjs";

let available = true;
try { createRequire(import.meta.url).resolve(process.env.PLAYWRIGHT_MODULE || "playwright"); }
catch { available = false; }

test("Chromium – soumissions verrouillées, neutralisation et bilan", { skip: !available, timeout: 180000 }, async () => {
  const output = await mathJaxOutputDirectory(process.env.ALGEBRA_OUTPUT);
  const browser = await launchBrowser();
  try {
    const { page } = await openProbe(browser, 1440, { reader: true });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    for (const width of [320, 375, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const [pattern, expected] of [["CCCFF","3 / 5"], ["CCCFI","3 / 4"], ["CCCCI","4 / 4"], ["IIIII","Score non calculable"], ["CCCCU","4 / 4"], ["CCCCX","4 / 4"]]) {
        await page.evaluate(pattern => {
          document.querySelector(".question-title").textContent = "Calcul";
          const questions = [...pattern].map(letter => letter === "X" ? {
            question: "\\(\\text{Calculer}\\) \\(2-2.\\)", answers: ["0"], answerRule: { type: "algebra" }
          } : letter === "I" ? {
            question: '<div style="font-size:clamp(1.1rem,5vw,2rem)">\\(\\text{Factoriser}\\) \\(\\text{complètement}\\) \\(12x^2-27.\\)</div>',
            answers: ["12x²-27"], display_answer: "\\(3(2x-3)(2x+3)\\)",
            answerRule: { type: "algebra", requireFullyFactorized: true, factorSearch: { maxWork: 1 } }
          } : { question: "\\(\\text{Calculer}\\) \\(2-2.\\)", answers: ["0"],
            ...(letter === "U" ? { answerRule: { type:"custom", validate: () => ({valid:false, indeterminate:true}) } } : {}) });
          mathJaxProbe.configure({ questions }, "direct", "response", 1);
          mathJaxProbe.begin();
        }, pattern);
        for (const [i, letter] of [...pattern].entries()) {
          const state = await page.evaluate(({ i, letter }) => {
            if (i) mathJaxProbe.advance();
            return mathJaxProbe.submit(letter === "X" ? "2^129-2^129" : letter === "I" ? "3(4x²-9)" : letter === "C" ? "0" : "1");
          }, { i, letter });
          if (letter === "X") assert.equal(state.entries[i].diagnostic.code, "EXPONENT_LIMIT");
          assert.equal(state.answeredCount, i + 1);
          assert.equal(state.entries[i].status, { X:"indeterminate", I:"indeterminate", U:"indeterminate", C:"correct", F:"incorrect" }[letter]);
        }
        const result = await page.locator("#result").innerText();
        assert.ok(result.includes(expected), result);
        if (/[IUX]/.test(pattern)) {
          assert.match(result, pattern === "IIIII" ? /5 questions non évaluées/ : /1 question non évaluée/);
          await page.waitForSelector(".evaluation-neutral mjx-container");
          assert.match(await page.locator("#feedback").innerText(), /Réponse non évaluée/);
          assert.equal(await page.locator("#feedback mjx-merror").count(), 0);
        }
        await page.evaluate(() => document.fonts.ready);
        for (const selector of ["html", "#feedback", "#result"]) {
          assert.ok(await page.locator(selector).evaluate(el => el.scrollWidth <= el.clientWidth + 1), selector + width);
        }
        if (output) await page.screenshot({ path: join(output, "bilan-" + pattern + "-" + width + ".png"), fullPage: true });
      }
    }
    const mixed = await page.evaluate(() => {
      const calls = [];
      const q = {question:"\\(2-2\\)", answers:[0], possible_answers:[1,0],
        qcmAnswerRule:{type:"custom",validate({userInput}) {
          calls.push(userInput);
          return {status:"indeterminate"};
        }}};
      mathJaxProbe.configure({questions:[q,q]}, "mixed", "response", 1);
      mathJaxProbe.begin();
      document.querySelectorAll("#qcm-buttons button")[1].click();
      mathJaxProbe.submit("");
      const colors = [...document.querySelectorAll("#qcm-buttons button")].map(b => b.style.backgroundColor);
      const neutral = !!document.querySelector(".evaluation-neutral");
      mathJaxProbe.advance();
      const last = mathJaxProbe.submit("0");
      return { calls, colors, neutral, statuses: last.entries.map(e => e.status),
        modes: last.entries.map(e => e.answerMode), score:document.getElementById("result").innerText };
    });
    assert.deepEqual(mixed.calls,[0,1]);
    assert.deepEqual(mixed.modes,["qcm","direct"]);
    assert.deepEqual(mixed.statuses,["indeterminate","correct"]);
    assert.ok(mixed.neutral);
    assert.ok(!mixed.colors.some(c => ["rgb(76, 175, 80)", "rgb(244, 67, 54)"].includes(c)));
    assert.match(mixed.score,/1 \/ 1/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
