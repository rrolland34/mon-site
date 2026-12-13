import test from 'node:test';
import { renderedMathJaxProse } from './helpers/dnbMathJaxProse.mjs';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { execFileSync, spawnSync } from 'node:child_process';
import { extname, join, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')); } catch {}
const root = resolve(import.meta.dirname, '..');
const origin = 'http://training.test';
const modes = ['direct', 'qcm', 'mixed'];
const presentations = ['response', 'slideshow'];
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff': 'font/woff' };

async function routeFiles(context) {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    const pathname = url.origin === 'https://cdn.jsdelivr.net' && url.pathname.startsWith('/npm/mathjax@3/es5/')
      ? url.pathname.replace('/npm/mathjax@3/es5/', '/assets/vendor/mathjax-3.2.2/es5/') : url.pathname;
    if (url.origin !== origin && !pathname.startsWith('/assets/vendor/')) return route.abort();
    const file = resolve(root, decodeURIComponent(pathname).slice(1));
    if (!file.startsWith(root + sep)) return route.abort();
    try {
      let body = await readFile(file);
      if (pathname === '/main.js') body = body.toString() + `
        window.trainingTest = () => ({
          questions: tableauSelectionne.map(({id, qcmAnswersOrder, possible_answers, answers, qcmAnswer, sourceData, answerCheckboxes}) =>
            ({id, qcmAnswersOrder, possible_answers, answers, qcmAnswer, sourceData, answerCheckboxes})),
          modes: mixedModeDistribution, currentQuestionIndex, currentCorrectionIndex, currentQuestionAnswerMode,
          score, correctionStep, selectedQuestionCount,
          history: userAnswers.map(({qcmAnswersOrder, answerMode}) => ({qcmAnswersOrder, answerMode}))
        });
      `;
      await route.fulfill({ body, contentType: type[extname(file)] ?? 'application/octet-stream' });
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      await route.fulfill({ status: 404 });
    }
  });
}

function launch() {
  const executablePath = process.env.CHROMIUM_TEST_EXECUTABLE;
  return chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
}

async function readState(page) {
  return page.evaluate(() => window.trainingTest());
}

async function start(page, { id, seed, mode, presentation, count = 9 }) {
  await page.addInitScript(initialSeed => {
    let seed = initialSeed;
    const original = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = array => {
      if (!(array instanceof Uint32Array) || array.length !== 1) return original(array);
      array[0] = seed++;
      return array;
    };
  }, seed);
  await page.goto(`${origin}/questions_flash.html?table=${id}`);
  assert.equal(await page.locator('#question-count-slider').getAttribute('max'), '9');
  assert.deepEqual((await readState(page)).questions, []);
  await page.locator('#mode-' + mode).click();
  await page.locator('#mode-' + presentation).click();
  for (const [selector, value] of [['#time-slider', 'max'], ['#question-count-slider', count]]) {
    await page.locator(selector).evaluate((input, value) => {
      input.value = value === 'max' ? input.max : value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
  }
  if (mode === 'mixed') await page.locator('#mixed-qcm-slider').evaluate(input => {
    input.value = Math.min(4, Number(input.max));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('#start').click();
  await page.evaluate(() => document.activeElement.blur());
}

async function composed(page, scope = '#question,#qcm-buttons,#feedback') {
  await page.waitForFunction(() => window.MathJax?.startup?.document);
  await page.evaluate(() => MathJax.startup.promise);
  await page.waitForFunction(selector => [...document.querySelectorAll(selector)]
    .every(node => !/\\[()[\]]/.test(node.textContent)), scope);
  assert.equal(await page.locator('mjx-merror,[data-mjx-error]').count(), 0);
}

async function checkLayout(page) {
  await composed(page);
  const metrics = await page.evaluate(() => {
    const visible = [...document.querySelectorAll('#question mjx-container,#qcm-buttons button,#feedback mjx-container,#question svg,#feedback svg')]
      .map(node => ({ box: node.getBoundingClientRect(), text: node.textContent.slice(0, 110), tag: node.tagName }))
      .filter(({ box }) => box.width && box.height);
    return { width: innerWidth, document: document.documentElement.scrollWidth,
      question: document.querySelector('#question').innerText.slice(0, 140),
      overflow: visible.filter(({ box }) => box.left < -1 || box.right > innerWidth + 1)
        .map(({ box, text, tag }) => [tag, box.left, box.right, text]) };
  });
  assert.equal(metrics.document, metrics.width, JSON.stringify(metrics));
  assert.deepEqual(metrics.overflow, []);
}

async function checkTrainingReader({ id, section, scratchSteps, professional, second }) {
  const browser = await launch();
  try {
    const catalog = await browser.newContext();
    try {
      await routeFiles(catalog);
      const page = await catalog.newPage();
      await page.goto(origin + '/automatismes_dnb.html');
      const training = page.locator(`section[aria-labelledby="${section}"]`);
      await training.getByRole('heading', { name: "Séries d'entraînement" }).waitFor();
      await training.getByRole('button', { name: second ? 'Entraînement n° 2' : 'Entraînement n° 1' }).click();
      await page.waitForURL(`${origin}/questions_flash.html?table=${id}`);
    } finally { await catalog.close(); }
    for (const width of [320, 375, 1440]) {
      for (const presentation of presentations) {
        await Promise.all(modes.map(async mode => {
          const context = await browser.newContext({ viewport: { width, height: 950 } });
          try {
            await routeFiles(context);
            const page = await context.newPage();
            const errors = [];
            page.on('pageerror', error => errors.push(error.message));
            const seed = professional ? { 320: 1234, 375: 3456, 1440: 2345 }[width]
              : second && width === 320 ? 8 : 1234;
            await start(page, { id, seed, mode, presentation });
            const original = await readState(page);
            assert.equal(original.selectedQuestionCount, 9);
            for (let index = 0; index < 9; index++) {
              const state = await readState(page);
              assert.equal(state.currentQuestionIndex, index);
              assert.deepEqual(state.questions, original.questions);
              const question = state.questions[index];
              await checkLayout(page);
              if (professional && question.id === 'q1') {
                const point = page.locator('#question svg.cartesian-plane .selected-cartesian-point');
                assert.equal(await point.getAttribute('data-x'), String(question.sourceData.x));
                assert.equal(await point.getAttribute('data-y'), String(question.sourceData.y));
              }
              if (question.id === 'q9') {
                assert.equal(await page.locator('#question pre.blocks svg').count(), 1);
                assert.match(await page.locator('#question pre.blocks svg').textContent(), /Choisir un nombre/);
              }
              if (question.answerCheckboxes) {
                assert.match(await renderedMathJaxProse(page.locator("#question")), /Indiquer toutes les bonnes réponses\./);
                const boxes = page.locator('#question .answer-checkboxes input');
                assert.deepEqual(await boxes.evaluateAll(nodes => nodes.map(node => node.value)), ['2', '3', '5', '9']);
                assert.ok(await boxes.evaluateAll(nodes => nodes.every(node => {
                  const box = node.getBoundingClientRect();
                  const math = node.parentElement.querySelector('mjx-container');
                  const number = math.getBoundingClientRect();
                  return box.width >= 22 && box.width === box.height &&
                    parseFloat(getComputedStyle(math).fontSize) <= 0.8 * parseFloat(getComputedStyle(node.parentElement).fontSize) &&
                    Math.abs((box.top + box.bottom) - (number.top + number.bottom)) < 2;
                })));
                const screenshots = process.env.DNB_TRAINING_SCREENSHOTS;
                if (screenshots && mode === 'direct' && presentation === 'response') {
                  await mkdir(screenshots, { recursive: true });
                  await page.locator('#question').screenshot({ path: join(screenshots, `divisibilite-${width}.png`) });
                }
                assert.equal(await page.locator('#user-answer').isVisible(), false);
                assert.equal(await page.locator('#qcm-buttons button:visible').count(), 0);
                if (presentation === 'response') {
                  for (const [i, value] of ['2', '3', '5', '9'].entries()) {
                    if (question.answerCheckboxes.includes(value)) {
                      await page.locator('#question .answer-checkboxes label mjx-container').nth(i).click();
                      assert.ok(await boxes.nth(i).isChecked());
                      assert.equal(await boxes.nth(i).evaluate(node => getComputedStyle(node, '::after').borderBottomWidth), '2px');
                    }
                  }
                  await boxes.last().press('Enter');
                  for (const box of await boxes.all()) assert.equal(await box.isDisabled(), true);
                } else {
                  for (const box of await boxes.all()) assert.equal(await box.isDisabled(), true);
                }
              } else if (state.currentQuestionAnswerMode === 'qcm') {
                const options = page.locator('#qcm-buttons button');
                assert.deepEqual(await options.evaluateAll(nodes => nodes.map(node => node.dataset.answer)), question.possible_answers);
                if (presentation === 'response') {
                  await options.nth(question.possible_answers.indexOf(question.qcmAnswer)).press('Space');
                  await page.locator('#submit').click();
                }
              } else if (presentation === 'response') {
                const field = page.locator('#user-answer');
                await field.fill(second && question.id === 'q1' ? question.answers[0] + '°' : question.answers[0]);
                await field.press('Enter');
              }
              if (presentation === 'response') {
                assert.equal((await readState(page)).score, index + 1, `${width} ${mode} ${question.id}`);
                await checkLayout(page);
                if (second && ['q2', 'q5', 'q6'].includes(question.id)) await checkSingleCalculation(page);
                if (index < 8) {
                  await page.evaluate(() => document.activeElement.blur());
                  await page.keyboard.press('Enter');
                }
              } else await page.keyboard.press('Shift+Enter');
            }
            if (presentation === 'slideshow') {
              await page.keyboard.press('Enter');
              for (const [index, question] of original.questions.entries()) {
                assert.equal((await readState(page)).currentCorrectionIndex, index);
                const palette = nodes => [...new Set(nodes.map(node => getComputedStyle(node).fill))].sort();
                const originalPalette = question.id === 'q9'
                  ? await page.locator('#question pre.blocks svg').locator('path, text').evaluateAll(palette)
                  : null;
                await page.keyboard.press('Enter');
                await checkLayout(page);
                if (second && ['q2', 'q5', 'q6'].includes(question.id)) {
                  await checkSingleCalculation(page);
                  assert.equal(await page.locator('#feedback .progressive-correction-counter').count(), 0);
                }
                if (second && ['q3', 'q7'].includes(question.id)) {
                  const stepCount = question.id === 'q3' ? 4 : 2;
                  const counter = page.locator('#feedback .progressive-correction-counter');
                  assert.match(await counter.innerText(), new RegExp(`1/${stepCount}`));
                  assert.equal(await page.locator('#feedback .step-correction-content')
                    .evaluate(node => getComputedStyle(node).color), 'rgb(255, 138, 128)');
                  const sides = page.locator('#question [data-triangle-side]');
                  const highlighted = nodes => nodes.filter(node => getComputedStyle(node).stroke === 'rgb(255, 138, 128)')
                    .map(node => node.dataset.triangleSide);
                  if (question.id === 'q7') {
                    assert.deepEqual(await sides.evaluateAll(highlighted), ['hypotenuse']);
                    await page.keyboard.press('Enter');
                    assert.equal((await sides.evaluateAll(highlighted)).length, 3);
                    await page.keyboard.press('ArrowUp');
                    assert.deepEqual(await sides.evaluateAll(highlighted), ['hypotenuse']);
                  }
                  await page.keyboard.press('Shift+Enter');
                  assert.match(await counter.innerText(), /Correction complète/);
                  if (question.id === 'q7') {
                    assert.equal((await sides.evaluateAll(highlighted)).length, 3);
                    assert.equal(await page.locator('#feedback svg').count(), 0);
                    assert.equal(await page.locator('#feedback .dnb-pythagoras-equality mjx-container')
                      .evaluate(node => getComputedStyle(node).color), 'rgb(255, 138, 128)');
                  }
                  await checkLayout(page);
                }
                if (question.id === 'q9') {
                  const program = page.locator('#feedback .scratch-reasoning-program svg');
                  await program.waitFor();
                  const explanation = page.locator('#feedback .scratch-reasoning-text .step-correction-content');
                  const color = node => getComputedStyle(node).color;
                  const correctionRed = 'rgb(255, 138, 128)';
                  assert.equal(await explanation.evaluate(color), correctionRed);
                  assert.ok(originalPalette.length > 1);
                  assert.deepEqual(await program.locator('path, text').evaluateAll(palette), originalPalette);
                  await page.keyboard.press('Enter');
                  assert.match(await page.locator('#feedback .progressive-correction-counter').innerText(), new RegExp(`2/${scratchSteps}`));
                  await page.keyboard.press('ArrowUp');
                  assert.match(await page.locator('#feedback .progressive-correction-counter').innerText(), new RegExp(`1/${scratchSteps}`));
                  await page.keyboard.press('Shift+Enter');
                  assert.match(await page.locator('#feedback .progressive-correction-counter').innerText(), /Correction complète/);
                  assert.equal(await explanation.evaluate(color), correctionRed);
                }
                assert.doesNotMatch(await page.locator('#feedback').innerText(), /Bonne réponse|Réponse incorrecte|Pas de réponse/);
                await page.keyboard.press('Enter');
              }
              assert.equal((await readState(page)).score, 0);
            }
            const final = await readState(page);
            assert.deepEqual(final.questions, original.questions);
            if (presentation === 'slideshow') {
              const expectedModes = mode === 'mixed' ? original.modes : original.questions.map(() => mode);
              assert.deepEqual(final.history.map(entry => entry.answerMode), expectedModes);
              for (const [index, entry] of final.history.entries()) {
                assert.deepEqual(entry.qcmAnswersOrder, original.questions[index].possible_answers ?? null);
              }
            }
            const shorterSession = width === 320 && mode === 'mixed' && presentation === 'response';
            if (shorterSession) {
              for (const [selector, value] of [['#question-count-slider', '6'], ['#mixed-qcm-slider', '2']]) {
                await page.locator(selector).evaluate((input, value) => {
                  input.value = value;
                  input.dispatchEvent(new Event('input', { bubbles: true }));
                }, value);
              }
            }
            await page.locator('#restart').click();
            const renewed = await readState(page);
            assert.notDeepEqual(renewed.questions, original.questions);
            if (shorterSession) {
              assert.equal(renewed.selectedQuestionCount, 6);
              assert.equal(renewed.modes.length, 6);
              assert.equal(renewed.modes.filter(mode => mode === 'qcm').length, 2);
            }
            assert.deepEqual(errors, []);
          } catch (error) {
            error.message = `${width}px ${mode} ${presentation} — ${error.message}`;
            throw error;
          } finally { await context.close(); }
        }));
      }
    }
  } finally { await browser.close(); }
}

async function checkSingleCalculation(page) {
  const formula = page.locator('#feedback .fraction-calculation mjx-container');
  assert.equal(await formula.count(), 1);
  assert.equal(await formula.locator('mjx-mtable').count(), 0);
  assert.equal(await formula.evaluate(node => getComputedStyle(node).color), 'rgb(255, 138, 128)');
}

function pdfQuestions(path, page) {
  const python = process.env.DNB_TRAINING_PDF_PYTHON;
  const script = 'import sys; from pypdf import PdfReader; print(PdfReader(sys.argv[1]).pages[int(sys.argv[2])-1].extract_text())';
  const result = python
    ? spawnSync(python, ['-X', 'utf8', '-c', script, path, String(page)], { encoding: 'utf8' })
    : spawnSync('pdftotext', ['-f', String(page), '-l', String(page), path, '-'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.error?.message ?? result.stderr);
  const text = result.stdout;
  return [...text.matchAll(/Question\s+(\d+)/g)].map(match => Number(match[1]));
}

async function checkTrainingPdf({ id, professional, second }) {
  const requestedOutput = process.env.DNB_TRAINING_PDF_OUTPUT;
  const output = requestedOutput ?? await mkdtemp(join(tmpdir(), 'dnb-training-pdf-'));
  await mkdir(output, { recursive: true });
  const browser = await launch();
  const defaultSeeds = professional ? '17,2026,1234,2345,3456,4567' : '1234,2345,3456,4567';
  const seeds = (process.env.DNB_TRAINING_PDF_SEEDS ?? defaultSeeds).split(',').map(Number);
  try {
    for (const seed of seeds) {
      await Promise.all(modes.map(async mode => {
        const context = await browser.newContext();
        try {
          await routeFiles(context);
          const page = await context.newPage();
          await start(page, { id, seed, mode, presentation: 'slideshow' });
          const state = await readState(page);
          for (let index = 0; index < 9; index++) await page.keyboard.press('Shift+Enter');
          await page.keyboard.press('Enter');
          for (const question of state.questions) {
            await page.keyboard.press('Enter');
            if (question.id === 'q9' || (second && ['q3', 'q7'].includes(question.id))) {
              await page.keyboard.press('Shift+Enter');
            }
            await page.keyboard.press('Enter');
          }
          assert.deepEqual((await readState(page)).questions, state.questions);
          // Le réglage de la prochaine séance ne modifie pas le document de celle qui vient de finir.
          await page.locator('#mode-' + (mode === 'qcm' ? 'direct' : 'qcm')).click();
          await page.locator('#question-count-slider').evaluate(input => {
            input.value = '6';
            input.dispatchEvent(new Event('input', { bubbles: true }));
          });
          for (const variant of ['statement', 'correction', 'archive']) {
            await page.locator('#export-evaluation').click();
            if (variant !== 'archive') {
              await page.locator('input[name="export-type"][value="evaluation"]').check();
              await page.locator(`input[name="evaluation-mode"][value="${variant}"]`).check();
            }
            const [popup] = await Promise.all([
              page.waitForEvent('popup'),
              page.locator('[data-action="export"]').click()
            ]);
            await popup.waitForFunction(() => document.documentElement.hasAttribute('data-export-ready'));
            await composed(popup, '.evaluation-question');
            const sections = await popup.locator('.evaluation-question').evaluateAll(nodes => nodes.map(section => ({
              ordered: [...section.querySelectorAll('.archive-qcm > div')].flatMap(item =>
                MathJax.startup.document.getMathItemsWithin([item]).map(math => math.math)),
              correction: !!section.querySelector('.evaluation-answer'),
              answerSpace: !!section.querySelector('.evaluation-response-space'),
              boxes: [...section.querySelectorAll('.answer-checkboxes input')].map(input => input.value),
              scratch: !!section.querySelector('pre.blocks svg')
            })));
            assert.equal(sections.length, 9);
            assert.equal(await popup.locator('pre.blocks svg').count(), 1);
            assert.equal(await popup.locator('.evaluation-student-identity').count(), variant === 'statement' ? 1 : 0);
            for (const [index, section] of sections.entries()) {
              const questionMode = mode === 'mixed' ? state.modes[index] : mode;
              assert.equal(section.correction, variant !== 'statement');
              const isCheckboxQuestion = Boolean(state.questions[index].answerCheckboxes);
              assert.equal(section.answerSpace, variant === 'statement' && questionMode === 'direct' && !isCheckboxQuestion);
              assert.deepEqual(section.boxes, isCheckboxQuestion ? ['2', '3', '5', '9'] : []);
              if (isCheckboxQuestion) {
                assert.match(await renderedMathJaxProse(popup.locator(".evaluation-question").nth(index)), /Indiquer toutes les bonnes réponses\./);
              }
              if (second && section.scratch) assert.ok(index >= 5);
              if (!professional && !second && variant !== 'statement') {
                const question = state.questions[index];
                if (question.id === 'q3' || question.id === 'q6') {
                  const annotation = question.id === 'q3' ? '.training-pool' : '.training-translation';
                  const answer = popup.locator('.evaluation-question').nth(index).locator('.evaluation-answer');
                  assert.ok(await answer.locator(`${annotation}.training-annotated svg`).isVisible());
                  assert.match(await renderedMathJaxProse(answer),
                    question.id === 'q3' ? /La droite coupe l’axe du temps à/ : /Le déplacement de/);
                }
              }
              if (professional && state.questions[index].id === 'q1') {
                assert.equal(await popup.locator('.evaluation-question').nth(index)
                  .locator('svg.cartesian-plane .selected-cartesian-point').getAttribute('data-x'), String(state.questions[index].sourceData.x));
              }
              const optionText = questionMode === 'qcm' && !isCheckboxQuestion ? await page.evaluate(async ({ id, seed, index }) => {
                const { drawSession } = await import(`/exercices/dnb/${id}.js`);
                return drawSession(seed).questions[index].qcmOptions.flatMap(option =>
                  option.text.split(String.raw`\(`).slice(1).map(part => part.split(String.raw`\)`)[0]));
              }, { id, seed, index }) : [];
              assert.deepEqual(section.ordered, optionText, `Ordre des propositions ${seed} ${mode} ${variant} q${index + 1}`);
            }
            const path = join(output, `${id}-${seed}-${mode}-${variant}.pdf`);
            await popup.pdf({ path, preferCSSPageSize: true, printBackground: true });
            const info = execFileSync('pdfinfo', [path], { encoding: 'utf8' });
            assert.match(info, /^Page size:.*\(A4\)/m);
            if (variant !== 'archive' || second) {
              assert.match(info, /^Pages:\s+2\s*$/m, path + '\n' + info);
              assert.deepEqual(pdfQuestions(path, 1), [1, 2, 3, 4, 5]);
              assert.deepEqual(pdfQuestions(path, 2), [6, 7, 8, 9]);
            } else {
              // L’archive historique du premier entraînement est paginée différemment du sujet et du corrigé.
              const pages = Number(/^Pages:\s+(\d+)$/m.exec(info)[1]);
              const questions = Array.from({ length: pages }, (_, index) => pdfQuestions(path, index + 1)).flat();
              assert.deepEqual(questions, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
            }
            await popup.close();
          }
        } finally { await context.close(); }
      }));
    }
  } finally {
    await browser.close();
    if (!requestedOutput) await rm(output, { recursive: true, force: true });
  }
}

for (const profile of [
  { id: 'automatismes_dnb_entrainement_01', label: 'Générale', section: 'dnb-training', scratchSteps: 5 },
  { id: 'automatismes_dnb_entrainement_02', label: 'Générale n° 2', section: 'dnb-training', scratchSteps: 5, second: true },
  { id: 'automatismes_dnb_entrainement_01_pro', label: 'Professionnelle', section: 'dnb-training-pro', scratchSteps: 4, professional: true }
]) {
  const options = { skip: !chromium && 'Playwright requis', timeout: 240000 };
  test(`${profile.label} — lecteur aux trois largeurs et dans les six modes`, options, () => checkTrainingReader(profile));
  test(`${profile.label} — PDF A4 Sujet, Correction et Archive dans les trois modes`, options, () => checkTrainingPdf(profile));
}
