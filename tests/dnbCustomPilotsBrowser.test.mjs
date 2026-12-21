import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, realpath } from "node:fs/promises";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { tmpdir } from "node:os";
import { renderedMathJaxProse } from "./helpers/dnbMathJaxProse.mjs";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright")); } catch {}
const options = { skip: !chromium && "Playwright requis", timeout: 180000 };
const root = resolve(import.meta.dirname, "..");
const origin = "http://dnb-pilotes.test";
const formats = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff": "font/woff" };
const modes = ["direct", "qcm", "mixed"];
const typesetScope = "#question, #qcm-buttons, #feedback";

let browser;
test.before(async () => {
  if (chromium) browser = await chromium.launch({ executablePath: process.env.CHROMIUM_TEST_EXECUTABLE });
});
test.after(async () => { await browser?.close(); });

async function openReader(width) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    const mathJax = url.origin === "https://cdn.jsdelivr.net" && url.pathname.startsWith("/npm/mathjax@3/es5/");
    if (!mathJax && url.origin !== origin) return route.abort();
    const pathname = mathJax ? url.pathname.replace("/npm/mathjax@3/es5/", "/assets/vendor/mathjax-3.2.2/es5/") : url.pathname;
    const file = resolve(root, "." + decodeURIComponent(pathname));
    if (!file.startsWith(root + sep)) return route.abort();
    try {
      let body = await readFile(file);
      if (pathname === "/main.js") body = body.toString() + `
        window.expirePilotQuestion = handleTimeUp;
        window.readPilotSession = () => ({
          drawn: exercice.questions, questions: tableauSelectionne, score,
          mode: currentQuestionAnswerMode, index: currentQuestionIndex,
          correctionIndex: currentCorrectionIndex, history: userAnswers,
          selectedQCMAnswer, awaitingNextQuestion, responseLocked,
          timerText: document.getElementById("timer").textContent
        });
      `;
      await route.fulfill({ body, contentType: formats[extname(file)] ?? "application/octet-stream" });
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      await route.fulfill({ status: 404 });
    }
  });
  const errors = [];
  context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
  const page = await context.newPage();
  return { context, page, errors };
}

async function reset(page) {
  await page.goto(origin + "/questions_flash.html?table=dnb_personnalisee");
  await page.locator("#dnb-generator").waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.evaluate(() => {
    let seed = 2026;
    Math.random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
  });
}
const readSession = (page) => page.evaluate(() => window.readPilotSession());
const nature = (page, value) => page.locator('[name="dnb-nature"][value="' + value + '"]').check();
const profile = (page, value) => page.locator('[name="dnb-source"][value="' + value + '"]');
const range = (page, id, value) => page.locator("#" + id).evaluate((input, value) => {
  input.value = value === "max" ? input.max : String(value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}, value);

async function chooseSubdomain(page, domain, subtitle) {
  const toggle = page.getByRole("button", { name: "Sous-domaines : " + domain, exact: true });
  const row = page.locator(".dnb-domain").filter({ has: toggle });
  if (await toggle.getAttribute("aria-expanded") !== "true") await toggle.click();
  await row.getByRole("checkbox", { name: new RegExp("^" + subtitle + " \\(") }).check();
}

async function draw(page, mixedNatures) {
  for (const [domain, subtitle] of [
    ["Géométrie", "Angle supplémentaire"], ["Géométrie", "Angle complémentaire"], ["Géométrie", "Égalité de Pythagore"],
    ["Arithmétique", "Critères de divisibilité"], ["Calcul numérique", "Produit de fractions"], ["Calcul numérique", "Quotient de fractions"],
    ["Calcul numérique", "Addition de fractions"], ["Calcul numérique", "Soustraction de fractions"], ["Calcul numérique", "Puissances"],
    ["Calcul numérique", "Identité remarquable"],
    ["Calcul littéral", "Résolution d'une équation"],
    ["Calcul littéral", "Simplifier l’écriture d’une expression littérale"],
    ["Calcul littéral", "Réduire une expression littérale"],
    ["Calcul littéral", "Supprimer des parenthèses"],
    ["Calcul littéral", "Développer par distributivité simple numérique"],
    ["Calcul littéral", "Développer par distributivité simple littérale"],
    ["Calcul littéral", "Développer et réduire par double distributivité"],
    ["Calcul littéral", "Développer le carré d’une somme"],
    ["Calcul littéral", "Développer le carré d’une différence"],
    ["Calcul littéral", "Développer le produit d’une somme par une différence"],
    ["Calcul littéral", "Factoriser — Facteur commun numérique"],
    ["Calcul littéral", "Factoriser — Facteur commun littéral"],
    ["Calcul littéral", "Factoriser — Facteur commun numérique et littéral"],
    ["Calcul littéral", "Factoriser — Carré d’une somme"],
    ["Calcul littéral", "Factoriser — Carré d’une différence"],
    ["Calcul littéral", "Factoriser — Différence de deux carrés"],
    ["Algorithmique et programmation", "Programme Scratch"]
  ]) await chooseSubdomain(page, domain, subtitle);
  if (mixedNatures) await chooseSubdomain(page, "Fonctions", "Image par une fonction affine");
  await range(page, "dnb-count", "max");
  await page.getByRole("button", { name: "Générer la série" }).click();
}

async function start(page, mode, presentation) {
  await page.locator("#mode-" + mode).click();
  await page.locator("#mode-" + presentation).click();
  await range(page, "time-slider", "max");
  if (mode === "mixed") await range(page, "mixed-qcm-slider", 3);
  assert.deepEqual((await readSession(page)).questions, []);
  await page.locator("#start").click();
  await page.evaluate(() => document.activeElement.blur());
}

async function checkLayout(page, scope = typesetScope) {
  await page.waitForFunction(() => window.MathJax?.startup?.document);
  await page.evaluate(() => MathJax.startup.promise);
  await page.waitForFunction(selector => [...document.querySelectorAll(selector)]
    .every(node => !/\\[()[\]]/.test(node.innerText)), scope, { timeout: 8000 });
  assert.equal(await page.locator("mjx-merror,[data-mjx-error]").count(), 0);
  const layout = await page.evaluate(selector => {
    const children = [...document.querySelectorAll(selector)].flatMap(node =>
      [...node.querySelectorAll("mjx-container, svg, .answer-checkboxes input")]);
    return {
      width: innerWidth, scroll: document.documentElement.scrollWidth,
      overflow: children.filter(node => {
        const { width, left, right } = node.getBoundingClientRect();
        return width && (left < -1 || right > innerWidth + 1);
      }).map(node => node.outerHTML.slice(0, 100))
    };
  }, scope);
  assert.equal(layout.scroll, layout.width, JSON.stringify(layout));
  assert.deepEqual(layout.overflow, []);
}

test("panneau DNB : les neuf capacités, seuils, sélections masquées et mémoire de quantité", options, async () => {
  const { context, page } = await openReader(375);
  try {
    await reset(page);
    assert.deepEqual(await page.locator("#dnb-generator > fieldset legend").allTextContents(), ["Séries sources", "Nature des questions"]);
    assert.ok(await page.locator('[name="dnb-nature"][value="all"]').isChecked());
    const capacity = async (n) => {
      assert.equal(await page.locator("#dnb-count").getAttribute("max"), String(n));
      assert.equal(await page.locator("#dnb-count").getAttribute("min"), String(Math.min(n, 5)));
      assert.equal(await page.locator(".dnb-generate").isEnabled(), n > 0);
    };
    for (const [general, professional, counts] of [
      [true, false, [136, 29, 107]],
      [true, true, [182, 29, 153]],
      [false, true, [63, 17, 46]]
    ]) {
      if (general) await profile(page, "Générale").check();
      if (professional) await profile(page, "Professionnelle").check();
      if (!general) await profile(page, "Générale").uncheck();
      if (!professional) await profile(page, "Professionnelle").uncheck();
      for (const [index, value] of ["all", "random", "fixed"].entries()) {
        await nature(page, value);
        await page.locator(".dnb-select-all").click();
        await capacity(counts[index]);
        assert.equal(await page.locator(".dnb-empty").isVisible(), counts[index] === 0);
      }
    }
    await profile(page, "Générale").check();
    await profile(page, "Professionnelle").uncheck();
    await nature(page, "all");
    await page.locator(".dnb-select-all").click();
    await range(page, "dnb-count", 31);
    await nature(page, "random");
    await capacity(29);
    assert.equal(await page.locator("#dnb-count").inputValue(), "29");
    await nature(page, "fixed");
    assert.equal(await page.locator("#dnb-count").inputValue(), "31");
    await page.locator(".dnb-select-none").click();
    await nature(page, "all");
    await chooseSubdomain(page, "Géométrie", "Angle supplémentaire");
    await capacity(1);
    await nature(page, "fixed");
    await capacity(0);
    assert.match(await page.locator(".dnb-domain").filter({ has: page.getByRole("button", { name: "Sous-domaines : Géométrie", exact: true }) }).innerText(), /0 \/ /);
    await nature(page, "random");
    await capacity(1);
    assert.ok(await page.getByRole("checkbox", { name: "Angle supplémentaire (1)", exact: true }).isChecked());
    await profile(page, "Professionnelle").check();
    await profile(page, "Générale").uncheck();
    await capacity(1);
    await profile(page, "Générale").check();
    await capacity(1);
  } finally { await context.close(); }
});

async function answer(page, question, mode) {
  if (question.answerCheckboxes) {
    for (const box of await page.locator("#question .answer-checkboxes input").all()) {
      if (question.answerCheckboxes.includes(await box.getAttribute("value"))) await box.check();
    }
    await page.locator("#question .answer-checkboxes input").last().press("Enter");
    assert.ok(await page.locator("#question .answer-checkboxes input").evaluateAll(nodes => nodes.every(node => node.matches(":disabled"))));
  } else if (mode === "qcm") {
    const buttons = page.locator("#qcm-buttons button");
    // La sérialisation Playwright perd les fonctions de validation locales.
    const correct = await page.evaluate(async () => {
      const { getCorrectQCMAnswer } = await import("/core/answerEvaluation.js");
      const { questions, index } = window.readPilotSession();
      const reference = getCorrectQCMAnswer({ question: questions[index] });
      if (reference == null) throw Error("Référence QCM absente pour " + questions[index].id);
      return String(reference);
    });
    const position = question.qcmAnswersOrder.map(String).indexOf(correct);
    assert.ok(position >= 0, `Proposition correcte introuvable pour ${question.id} : ${correct}`);
    await buttons.nth(position).click();
    await page.locator("#submit").click();
  } else {
    const field = page.locator("#user-answer");
    await field.fill(question.answers[0] + (question.answerRule?.requiredUnit ?? ""));
    await field.press("Enter");
  }
}

async function progressSlideshow(page, questions) {
  await page.keyboard.press("Enter");
  for (const [index, question] of questions.entries()) {
    assert.equal((await readSession(page)).correctionIndex, index);
    await page.keyboard.press("Enter");
    await checkLayout(page);
    const feedback = page.locator("#feedback");
    assert.doesNotMatch(await feedback.innerText(), /Bonne réponse|Réponse incorrecte|Pas de réponse|Étape 1\/1/);
    const kind = question.progressiveCorrection?.kind;
    if (question.dataNature === "random" && kind) {
      const steps = question.progressiveCorrection.steps.length;
      const counter = feedback.locator(".progressive-correction-counter");
      assert.equal(await counter.count(), Number(steps > 1));
      assert.equal(await feedback.locator(".step-correction-content").first().evaluate(node => getComputedStyle(node).color), "rgb(255, 138, 128)");
      if (question.id === "dnb.pythagoras-equality") {
        assert.deepEqual(await page.locator("#question [data-triangle-side]").evaluateAll(nodes => nodes
          .filter(node => getComputedStyle(node).stroke === "rgb(255, 138, 128)").map(node => node.dataset.triangleSide)), ["hypotenuse"]);
      }
      if (kind === "scratch-reasoning") assert.equal(await feedback.locator(".scratch-reasoning-program svg").count(), 1);
      if (steps > 1) {
        assert.match(await counter.innerText(), new RegExp("1/" + steps));
        await page.keyboard.press("Enter");
        assert.match(await counter.innerText(), new RegExp("2/" + steps));
        await page.keyboard.press("ArrowUp");
        assert.match(await counter.innerText(), new RegExp("1/" + steps));
        await page.keyboard.press("Shift+Enter");
        assert.match(await counter.innerText(), /Correction complète/);
      }
    } else if (question.dataNature === "random") {
      assert.match(await feedback.innerText(), /Réponse :/);
    }
    await page.keyboard.press("Enter");
  }
  await page.locator("#export-evaluation").waitFor();
}

function pilotInstances(questions) {
  return questions.filter(question => question.dataNature === "random").map(({ id, question, sourceData, qcmAnswersOrder, display_answer }) =>
    ({ id, question, sourceData, qcmAnswersOrder, display_answer }));
}

async function restart(page) {
  const before = await readSession(page);
  await page.locator("#restart").click();
  await page.evaluate(() => document.activeElement.blur());
  const restarted = await readSession(page);
  assert.deepEqual(restarted.drawn.map(q => q.id), before.drawn.map(q => q.id));
  assert.deepEqual(restarted.drawn.filter(q => q.dataNature !== "random"),
    before.drawn.filter(q => q.dataNature !== "random"));
  if (before.drawn.some(q => q.dataNature === "random")) {
    // Le flux déterministe de ce parcours produit au moins une nouvelle donnée.
    assert.notDeepEqual(pilotInstances(restarted.drawn), pilotInstances(before.drawn));
  }
  assert.equal(restarted.index, 0);
  assert.equal(restarted.score, 0);
  assert.deepEqual(restarted.history, []);
  assert.equal(restarted.responseLocked, false);
  assert.equal(restarted.awaitingNextQuestion, false);
  assert.equal(restarted.selectedQCMAnswer, null);
  assert.equal(await page.locator("#export-evaluation").isVisible(), false);
  assert.equal(await page.locator("#feedback").innerText(), "");
  const seconds = Number(restarted.timerText);
  const duration = Number(restarted.questions[0].time);
  assert.ok(seconds === duration || seconds === duration - 1,
    `Chronomètre après redémarrage : ${seconds}/${duration} s`);
}

async function checkDivisibilityLayout(page) {
  const layout = await page.locator("#question .answer-checkboxes").evaluate(fieldset => {
    const labels = [...fieldset.querySelectorAll("label")];
    const inputs = labels.map(label => label.querySelector("input"));
    const math = labels.map(label => label.querySelector("mjx-container"));
    const other = labels.at(-1);
    const rects = labels.slice(0, -1).map(label => label.getBoundingClientRect());
    const center = rect => (rect.left + rect.right) / 2;
    return {
      sizes: [...math, other].map(node => getComputedStyle(node).fontSize),
      mathDigits: math.slice(0, -1).every(node => node.querySelector("mjx-mn")),
      boxSizes: inputs.map(input => [input.offsetWidth, input.offsetHeight]),
      aligned: inputs.every((input, index) => {
        const label = labels[index].getBoundingClientRect();
        const box = input.getBoundingClientRect();
        return Math.abs((label.top + label.bottom - box.top - box.bottom) / 2) <= 1;
      }),
      firstRow: rects.every(rect => Math.abs(rect.top - rects[0].top) <= 1),
      firstCenter: (rects[0].left + rects.at(-1).right) / 2,
      secondCenter: center(other.getBoundingClientRect()),
      center: center(fieldset.getBoundingClientRect()),
      gap: other.getBoundingClientRect().top - Math.max(...rects.map(rect => rect.bottom))
    };
  });
  assert.equal(new Set(layout.sizes).size, 1, JSON.stringify(layout));
  assert.ok(layout.mathDigits && layout.aligned && layout.firstRow, JSON.stringify(layout));
  assert.equal(new Set(layout.boxSizes.map(String)).size, 1);
  assert.ok(Math.abs(layout.firstCenter - layout.center) <= 1 && Math.abs(layout.secondCenter - layout.center) <= 1);
  assert.ok(Math.abs(layout.gap - 12) <= 1, JSON.stringify(layout));
}

for (const width of [320, 375, 1440]) {
  test("lecteur DNB personnalisé à " + width + " px, Direct/QCM/Mixte et Réponse/Diaporama", options, async () => {
    const { context, page, errors } = await openReader(width);
    try {
      for (const mode of modes) {
        for (const presentation of ["response", "slideshow"]) {
          await reset(page);
          await nature(page, "random");
          await draw(page, false);
          await start(page, mode, presentation);
          const initial = await readSession(page);
          assert.equal(initial.questions.length, 29);
          for (const [i, question] of initial.questions.entries()) {
            const state = await readSession(page);
            assert.equal(state.index, i);
            await checkLayout(page);
            const buttons = page.locator("#qcm-buttons button:visible");
            if (question.answerCheckboxes) {
              await checkDivisibilityLayout(page);
              assert.match(await renderedMathJaxProse(page.locator("#question")), /Indiquer toutes les bonnes réponses\./);
              assert.deepEqual(await page.locator("#question .answer-checkboxes input").evaluateAll(nodes => nodes.map(node => node.value)), ["2", "3", "5", "9", "none"]);
              assert.equal(await buttons.count(), 0);
              assert.equal(await page.locator("#user-answer").isVisible(), false);
            } else if (state.mode === "qcm") {
              assert.deepEqual(await buttons.evaluateAll(nodes => nodes.map(node => node.dataset.answer)), question.qcmAnswersOrder);
            }
            if (presentation === "response") {
              await answer(page, question, state.mode);
              assert.equal((await readSession(page)).score, i + 1);
              await checkLayout(page);
              assert.match(await page.locator("#feedback").innerText(), /Réponse :/);
              if (i + 1 < initial.questions.length) {
                await page.evaluate(() => document.activeElement.blur());
                await page.keyboard.press("Enter");
              }
            } else {
              assert.equal(await page.locator("#feedback").innerText(), "");
              if (question.answerCheckboxes) {
                assert.ok(await page.locator("#question .answer-checkboxes input")
                  .evaluateAll(nodes => nodes.every(node => node.matches(":disabled"))));
              }
              if (width === 375 && mode === "direct" && question.id === "dnb.pythagoras-equality") {
                await page.evaluate(() => window.expirePilotQuestion());
              } else await page.keyboard.press("Shift+Enter");
            }
          }
          if (presentation === "slideshow") {
            assert.equal((await readSession(page)).history.length, initial.questions.length);
            await progressSlideshow(page, initial.questions);
          }
          await restart(page);
        }
      }
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });
}

test("deux redémarrages successifs par nature, modalité et présentation", options, async () => {
  const { context, page, errors } = await openReader(375);
  try {
    for (const kind of ["fixed", "random", "all"]) {
      for (const mode of modes) {
        for (const presentation of ["response", "slideshow"]) {
          await reset(page);
          await nature(page, kind);
          if (kind !== "random") await chooseSubdomain(page, "Fonctions", "Image par une fonction affine");
          if (kind !== "fixed") {
            await chooseSubdomain(page, "Calcul numérique", "Addition de fractions");
            await chooseSubdomain(page, "Calcul numérique", "Soustraction de fractions");
          }
          await range(page, "dnb-count", "max");
          await page.locator(".dnb-generate").click();
          await start(page, mode, presentation);
          for (let round = 0; round < 3; round++) {
            const { questions: selection } = await readSession(page);
            const count = selection.length;
            assert.equal(count, { fixed: 1, random: 2, all: 5 }[kind]);
            assert.deepEqual(selection.filter(q => q.dataNature === "random").map(q => q.id).sort(), kind === "fixed" ? []
              : ["dnb.fraction-addition", "dnb.fraction-subtraction"]);
            for (let position = 0; position < count; position++) {
              const { questions, index, mode } = await readSession(page);
              assert.equal(index, position);
              if (presentation === "response") {
                await answer(page, questions[index], mode);
                assert.equal((await readSession(page)).score, position + 1,
                  `${kind} / ${mode} / ${presentation} / essai ${round + 1} / ${questions[index].id}`);
                if (position + 1 < count) {
                  await page.evaluate(() => document.activeElement.blur());
                  await page.keyboard.press("Enter");
                }
              } else await page.keyboard.press("Shift+Enter");
            }
            if (presentation === "slideshow") {
              const { questions, history } = await readSession(page);
              assert.equal(history.length, count);
              await progressSlideshow(page, questions);
            }
            if (round < 2) await restart(page);
          }
        }
      }
    }
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("« Aucun de ces critères » est exclusif et seul un choix volontaire rapporte un point", options, async () => {
  const { context, page, errors } = await openReader(320);
  try {
    for (const [mode, presentation, submit] of [
      ["direct", "response", true], ["qcm", "response", false], ["mixed", "slideshow", false]
    ]) {
      await reset(page);
      await nature(page, "random");
      await chooseSubdomain(page, "Arithmétique", "Critères de divisibilité");
      await page.evaluate(async () => {
        const { createDnbBank, generateDnbSeries } = await import("/core/dnbGenerator.js");
        const { customDnbQuestionGenerators } = await import("/exercices/generators/dnbCustomQuestionGenerators.js");
        const bank = createDnbBank([], customDnbQuestionGenerators);
        const criteria = {
          sources: new Set(["Générale"]), domains: new Map([["Arithmétique", new Set()]]), nature: "random", count: 1
        };
        for (let seed = 0; seed < 100; seed++) {
          const random = () => seed / 100;
          if (generateDnbSeries(bank, criteria, random).questions[0].answerCheckboxes[0] === "none") {
            Math.random = random;
            return;
          }
        }
        throw Error("Témoin « Aucun de ces critères » introuvable");
      });
      await page.locator(".dnb-generate").click();
      await start(page, mode, presentation);
      const boxes = page.locator("#question .answer-checkboxes");
      const none = boxes.getByRole("checkbox", { name: "Aucun de ces critères" });
      const other = boxes.locator('input[value="2"]');
      assert.deepEqual((await readSession(page)).questions[0].answerCheckboxes, ["none"]);
      if (presentation === "response") {
        await boxes.locator('label:has(input[value="2"]) mjx-container').click();
        assert.ok(await other.isChecked());
        await boxes.locator('label:has(input[value="none"])').click();
        assert.ok(await none.isChecked());
        assert.equal(await other.isChecked(), false);
        await other.check();
        assert.equal(await none.isChecked(), false);
        await other.uncheck();
        if (submit) {
          await none.check();
          await none.press("Enter");
          assert.equal((await readSession(page)).score, 1);
        } else {
          await page.evaluate(() => window.expirePilotQuestion());
          assert.equal((await readSession(page)).score, 0);
          assert.match(await page.locator("#feedback").innerText(), /Réponse non saisie/);
        }
      } else {
        assert.ok(await none.isDisabled());
        await page.evaluate(() => window.expirePilotQuestion());
        const { history, score } = await readSession(page);
        assert.equal(score, 0);
        assert.equal(history[0].userAnswer, "Pas de réponse");
        assert.equal(history[0].isCorrect, false);
      }
    }
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

async function pdfOutput() {
  const output = resolve(process.env.DNB_CUSTOM_PDF_OUTPUT || await realpath(tmpdir()));
  for (const directory of [root, process.env.OneDrive, process.env.OneDriveConsumer, process.env.OneDriveCommercial].filter(Boolean)) {
    const path = relative(await realpath(directory), output);
    assert.ok(path.startsWith(".." + sep) || isAbsolute(path), "Dossier de test dans un dossier synchronisé ou dans le dépôt");
  }
  if (!process.env.DNB_CUSTOM_PDF_OUTPUT) return mkdtemp(join(output, "dnb-pilotes-"));
  await mkdir(output, { recursive: true });
  return output;
}

async function renderedQuestion(locator) {
  return locator.evaluate(node => ({
    math: MathJax.startup.document.getMathItemsWithin([node]).map(item => item.math),
    boxes: [...node.querySelectorAll(".answer-checkboxes input")].map(input => input.value),
    triangle: node.querySelector(".dnb-training-triangle svg")?.outerHTML ?? null,
    scratch: (node.closest(".evaluation-question") ?? node).querySelector("pre.blocks svg")?.textContent ?? null
  }));
}

test("neuf PDF A4 de la série personnalisée, exactement les questions et l’ordre QCM de la session", {
  ...options, timeout: 300000
}, async () => {
  const output = await pdfOutput();
  const { context, page, errors } = await openReader(1440);
  try {
    for (const mode of modes) {
      await reset(page);
      await draw(page, true);
      const drawn = (await readSession(page)).drawn;
      assert.equal(drawn.filter(q => q.dataNature === "random").length, 29);
      assert.ok(drawn.some(q => q.dataNature !== "random"));
      await start(page, mode, "slideshow");
      for (let round = 0; round < 2; round++) {
        const { questions } = await readSession(page);
        for (let i = 0; i < questions.length; i++) await page.keyboard.press("Shift+Enter");
        await progressSlideshow(page, questions);
        await restart(page);
      }
      const initial = await readSession(page);
      const seen = [];
      for (const question of initial.questions) {
        await checkLayout(page);
        const currentMode = (await readSession(page)).mode;
        seen.push({
          subject: await renderedQuestion(page.locator("#question")),
          choices: await page.locator("#qcm-buttons button:visible").allInnerTexts(),
          answerSpace: currentMode === "direct" && !question.answerCheckboxes
        });
        await page.keyboard.press("Shift+Enter");
      }
      await progressSlideshow(page, initial.questions);
      await page.locator("#mode-" + (mode === "qcm" ? "direct" : "qcm")).click();
      for (const variant of ["archive", "statement", "correction"]) {
        await page.locator("#export-evaluation").click();
        if (variant !== "archive") {
          await page.locator('[name="export-type"][value="evaluation"]').check();
          await page.locator('[name="evaluation-mode"][value="' + variant + '"]').check();
        }
        const [popup] = await Promise.all([page.waitForEvent("popup"), page.locator('[data-action="export"]').click()]);
        try {
          await popup.waitForFunction(() => document.documentElement.hasAttribute("data-export-ready"));
          await checkLayout(popup, ".evaluation-question");
          const sections = popup.locator(".evaluation-question");
          assert.equal(await sections.count(), seen.length);
          assert.equal(await popup.locator(".evaluation-student-identity").count(), Number(variant === "statement"));
          for (const [index, expected] of seen.entries()) {
            const section = sections.nth(index);
            const { subject, choices, answerSpace } = expected;
            const printed = await renderedQuestion(section.locator(":scope > div").first());
            assert.deepEqual(printed, subject, [mode, variant, index + 1].join(" "));
            if (subject.boxes.length) assert.match(await renderedMathJaxProse(section), /Indiquer toutes les bonnes réponses\./);
            const exportedChoices = await section.locator(".archive-qcm > div").allInnerTexts();
            assert.deepEqual(exportedChoices.map(text => text.replace(/^[A-Z]\.\s*/, "")), choices);
            assert.equal(await section.locator(".evaluation-response-space").count(), Number(variant === "statement" && answerSpace));
            const correction = section.locator(".evaluation-answer");
            assert.equal(await correction.count(), Number(variant !== "statement"));
            if (variant !== "statement" && initial.questions[index].dataNature === "random") {
              assert.match(await correction.innerText(), /Réponse :/);
              assert.equal(await correction.evaluate(node => getComputedStyle(node).color), "rgb(255, 138, 128)");
              const expectedMath = [...initial.questions[index].display_answer.direct.matchAll(/\\\(([\s\S]*?)\\\)/g)]
                .map(match => match[1]);
              assert.deepEqual((await renderedQuestion(correction)).math, expectedMath);
            }
          }
          const pdf = join(output, ["pilotes", mode, variant].join("-") + ".pdf");
          await popup.pdf({ path: pdf, preferCSSPageSize: true, printBackground: true });
          const info = execFileSync("pdfinfo", [pdf], { encoding: "utf8" });
          assert.match(info, /^Page size:.*\(A4\)/m);
          const python = process.env.DNB_CUSTOM_PDF_PYTHON;
          const pdfText = python
            ? execFileSync(python, ["-X", "utf8", "-c",
              "from pypdf import PdfReader; import sys; print('\\f'.join(p.extract_text() for p in PdfReader(sys.argv[1]).pages))",
              pdf], { encoding: "utf8" })
            : execFileSync("pdftotext", ["-enc", "UTF-8", pdf, "-"], { encoding: "utf8" });
          assert.deepEqual([...pdfText.matchAll(/Question\s+(\d+)/g)].map(match => Number(match[1])), seen.map((_, i) => i + 1));
          for (const printedPage of pdfText.split("\f").filter(page => page.trim())) {
            const numbers = [...printedPage.matchAll(/Question\s+(\d+)/g)].map(match => Number(match[1]));
            const expectedPrograms = numbers.filter(number => seen[number - 1].subject.scratch).length;
            const programs = [...printedPage.matchAll(/quand\s+est\s+cliqué|définir\s+carré/g)].length;
            assert.equal(programs, expectedPrograms, "Programme Scratch séparé de son énoncé : " + pdf);
          }
        } finally { await popup.close(); }
      }
      await page.getByRole("button", { name: "Nouvelle série" }).click();
      const renewed = await readSession(page);
      assert.deepEqual(renewed.questions, []);
      assert.notDeepEqual(pilotInstances(renewed.drawn), pilotInstances(drawn));
      assert.deepEqual(renewed.drawn.map(q => q.id).sort(), drawn.map(q => q.id).sort());
    }
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
