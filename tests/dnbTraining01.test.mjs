import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { checkAnswerSmart } from '../core/correcteur.js';
import { createMixedModeDistribution } from '../core/mixedMode.js';
import { getDnbSources, loadExercise } from '../core/exerciseLoader.js';
import { validateIntegerPlusDecimalFraction } from '../core/validators/decompositionValidator.js';
import { drawSession } from '../exercices/dnb/automatismes_dnb_entrainement_01.js';
import { translationPoints } from '../exercices/figures/entrainement01Figures.js';

const trainingId = 'automatismes_dnb_entrainement_01';
const axisSteps = [10, 20, 25, 50, 100];
const cylinderHeights = {
  2: [3, 4, 5, 6, 7, 8, 9, 10],
  3: [2, 3, 4, 5, 6, 7, 8, 9, 10],
  4: [2, 3, 4, 5, 10],
  5: [2, 3, 4, 6, 8, 10]
};
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const points = Object.fromEntries(translationPoints.map(([label, x, y]) => [label, [x, y]]));
const luaPoints = {
  A: [0, 1], B: [0, 2], C: [1, 2], D: [1, 1], E: [1, 0], F: [0, 0],
  G: [2, 2], H: [3, 2], I: [3, 1], J: [2, 1], K: [3, 0], L: [2, 0]
};
const correct = (question, userInput, mode = 'direct') => checkAnswerSmart({
  userInput,
  validAnswers: mode === 'direct' ? question.answers : [question.qcmAnswer],
  answerRule: mode === 'direct' ? question.answerRule : question.qcmAnswerRule
}).correct;
const snapshot = ({ questions, mixedRandom }) => ({
  questions: JSON.parse(JSON.stringify(questions)),
  modes: createMixedModeDistribution(questions.length, 4, mixedRandom)
});

test('Catalogue, capacité et métadonnées sans tirage, banque DNB fixe inchangée', () => {
  const training = loadExercise(trainingId);
  assert.equal(training.title, 'Entraînement n° 1');
  assert.equal(training.questionCapacity, 9);
  assert.equal(training.questions, undefined);
  assert.equal(getDnbSources().length, 17);
  assert.ok(!getDnbSources().some(source => source.sourceId === trainingId));
  const module = new URL('../exercices/dnb/automatismes_dnb_entrainement_01.js', import.meta.url).href;
  const script = `
    Math.random = () => { throw Error('Tirage global'); };
    crypto.getRandomValues = () => { throw Error('Tirage prématuré'); };
    const {default:exercise} = await import(${JSON.stringify(module)});
    for (const key of Object.keys(exercise)) void exercise[key];
    exercise.drawSession(1234);
  `;
  execFileSync(process.execPath, ['--input-type=module', '-e', script]);
});

test('Les banques historiques sont identiques avec et sans import préalable de l’entraînement', () => {
  const training = new URL('../exercices/dnb/automatismes_dnb_entrainement_01.js', import.meta.url).href;
  const loader = new URL('../core/exerciseLoader.js', import.meta.url).href;
  for (const seed of [17, 2026, 98765]) {
    const run = extraImport => execFileSync(process.execPath, ['--input-type=module', '-e', `
      let state = ${seed}, count = 0;
      Math.random = () => { count++; return (state = (Math.imul(state,1664525)+1013904223) >>> 0) / 2**32; };
      ${extraImport ? 'await import(' + JSON.stringify(training) + ');' : ''}
      const {loadExercise,getDnbSources} = await import(${JSON.stringify(loader)});
      const historic = ['statistiques','decomposition_decimale','comprendre_programme_scratch','fractions_decimales'];
      console.log(JSON.stringify([count,state,historic.map(id => loadExercise(id).questions),getDnbSources()]));
    `], { encoding: 'utf8', maxBuffer: 12 * 1024 * 1024 });
    assert.equal(run(true), run(false));
  }
});

test('Graine reproductible, permutation Lua et répartition Mixte libre', () => {
  const first = snapshot(drawSession(1234));
  assert.deepEqual(snapshot(drawSession(1234)), first);
  assert.notDeepEqual(snapshot(drawSession(2345)), first);
  const fromModes = new Map();
  for (let seed = 0; seed < 100; seed++) {
    const { questions, modes } = snapshot(drawSession(seed));
    assert.equal(new Set(questions.map(q => q.id)).size, 9);
    assert.ok(questions.slice(0, 5).some(q => q.id === 'q3'));
    assert.ok(['q6', 'q8', 'q9'].every(id => questions.slice(5).some(q => q.id === id)));
    assert.equal(modes.filter(mode => mode === 'qcm').length, 4);
    for (const [index, question] of questions.entries()) {
      if (!fromModes.has(question.id)) fromModes.set(question.id, new Set());
      fromModes.get(question.id).add(modes[index]);
      const html = typeof question.question === 'string' ? question.question : question.question.direct;
      assert.equal(html.includes('dnb-training-page-two'), index === 5);
    }
  }
  assert.ok([...fromModes.values()].every(modes => modes.size === 2));
});

test('1000 tirages valides, toutes les fractions Q4 et toutes les dimensions Q8', () => {
  assert.deepEqual(points, luaPoints);
  const pairs = new Set();
  const dimensions = new Set();
  const graphScales = new Set();
  const scratchInputs = new Set();
  for (let seed = 0; seed < 1000; seed++) {
    const byId = Object.fromEntries(drawSession(seed).questions.map(q => [q.id, q]));
    for (const q of Object.values(byId)) {
      assert.ok(correct(q, q.answers[0]), q.id);
      assert.equal(q.qcmOptions.length, 4);
      assert.equal(new Set(q.qcmOptions.map(o => o.value)).size, 4);
      assert.deepEqual(q.qcmOptions.filter(o => correct(q, o.id, 'qcm')).map(o => o.id), [q.qcmAnswer]);
    }

    const { denominator, whole, remainder, numerator } = byId.q1.sourceData;
    assert.ok([10, 100, 1000].includes(denominator) && whole >= 1 && whole <= 9);
    assert.ok(remainder >= 1 && remainder < denominator && remainder % 10 !== 0);
    assert.equal(numerator, whole * denominator + remainder);
    const common = gcd(remainder, denominator);
    assert.ok(correct(byId.q1, `${remainder / common}/${denominator / common}+${whole}`));

    const { notes, result: med } = byId.q2.sourceData;
    assert.equal(notes.length, 6);
    assert.ok(notes.every(n => Number.isInteger(n) && n >= 0 && n <= 20));
    const ordered = [...notes].sort((a, b) => a - b);
    assert.equal(med, (ordered[2] + ordered[3]) / 2);
    assert.ok(correct(byId.q2, med.toFixed(2).replace('.', ',')));

    const { xStep, yStep, duration } = byId.q3.sourceData;
    assert.ok(axisSteps.includes(xStep) && axisSteps.includes(yStep));
    assert.equal(duration, 26 * (xStep / 5));
    assert.ok(!correct(byId.q3, `${duration + 1} min`));
    graphScales.add(`${xStep},${yStep}`);

    const { a, b } = byId.q4.sourceData;
    assert.ok(a >= 2 && a <= 9 && b >= 2 && b <= 9 && a !== b);
    pairs.add(`${a},${b}`);
    const fractionValues = byId.q4.qcmOptions.map(o => o.value.split('/').map(Number));
    for (const [index, [n, d]] of fractionValues.entries()) {
      assert.ok(fractionValues.every(([p, q], other) => other === index || n * q !== p * d));
      assert.equal(n * a * b === d * (a + b), byId.q4.qcmOptions[index].id === byId.q4.qcmAnswer);
    }

    const { a: leading, b: linear } = byId.q5.sourceData;
    assert.ok([leading, linear].every(n => Math.abs(n) >= 2 && Math.abs(n) <= 9));
    assert.equal(Math.abs(gcd(leading, linear)), 1);
    assert.ok(!correct(byId.q5, `${leading}x^2+(${linear}x)`));
    assert.equal(byId.q5.qcmOptions.filter(option => correct(byId.q5, option.value)).length, 1);

    const { from, to, object, image, dx, dy } = byId.q6.sourceData;
    assert.equal(new Set([from, to, object]).size, 3);
    assert.deepEqual([points[to][0] - points[from][0], points[to][1] - points[from][1]], [dx, dy]);
    assert.deepEqual(points[image], [points[object][0] + dx, points[object][1] + dy]);
    assert.ok(byId.q6.qcmOptions.every(o => Object.hasOwn(points, o.value)));
    const [x, y] = points[object];
    const alternatives = [[x - dx, y - dy], [x + dx, y], [x, y + dy]]
      .map(([targetX, targetY]) => translationPoints.find(([, x, y]) => x === targetX && y === targetY)?.[0])
      .filter(Boolean);
    assert.ok(alternatives.every(label => byId.q6.qcmOptions.some(option => option.value === label)));

    const { original, result: converted } = byId.q7.sourceData;
    assert.ok(original >= 1000 && original <= 999000 && original % 1000 === 0);
    const [wholePart, decimalPart] = converted.split('.');
    assert.equal(wholePart, '0');
    assert.equal(Number(decimalPart.padEnd(3, '0')) * 1000, original);

    const { radius, height, result: volume } = byId.q8.sourceData;
    assert.ok(cylinderHeights[radius].includes(height));
    assert.equal(volume, radius * radius * height);
    dimensions.add(`${radius},${height}`);

    const { start, result: scratch } = byId.q9.sourceData;
    assert.ok(Number.isInteger(start) && start !== 0 && Math.abs(start) <= 5);
    assert.equal(scratch, 16 * start * start - 150);
    scratchInputs.add(start);
  }
  assert.equal(pairs.size, 56);
  assert.equal(dimensions.size, 28);
  assert.equal(graphScales.size, 25);
  assert.equal(scratchInputs.size, 10);
});

test('Formes exigées, exactitude des valeurs et règles historiques', () => {
  const q = Object.fromEntries(drawSession(1234).questions.map(question => [question.id, question]));
  const { whole, remainder, denominator } = q.q1.sourceData;
  const shifted = `${whole - 1}+${denominator + remainder}/${denominator}`;
  assert.ok(!correct(q.q1, shifted));
  assert.ok(!correct(q.q1, String(whole + remainder / denominator)));
  assert.ok(!correct(q.q1, `${whole}+${remainder}0000000000000000001/${denominator}0000000000000000000`));
  assert.ok(!validateIntegerPlusDecimalFraction('2+1/2').valid);
  assert.ok(validateIntegerPlusDecimalFraction('2+50/100').valid);
  assert.ok(!correct(q.q2, q.q2.answers[0] + '.0000000001'));
  const { a, b } = q.q4.sourceData;
  assert.ok(correct(q.q4, `${2 * (a + b)}/${2 * a * b}`));
  assert.ok(!correct(q.q4, `1/${a}+1/${b}`));
  assert.ok(!correct(q.q4, String((a + b) / (a * b))));
  assert.ok(!correct(q.q4, `${a + b}/0`));
  assert.ok(!correct(q.q7, q.q7.sourceData.result));
  assert.ok(!correct(q.q7, `${q.q7.sourceData.result}0000000000000000001 m³`));
  assert.ok(correct(q.q7, `${q.q7.sourceData.result.replace('.', ',')}0 m^3`));
  assert.ok(!correct(q.q7, `${q.q7.sourceData.original} cm³`));
  const { result } = q.q8.sourceData;
  assert.ok(correct(q.q8, `π*${result} cm³`));
  assert.ok(!correct(q.q8, `${result}*1*pi cm3`));
  assert.ok(!correct(q.q8, `${result * Math.PI} cm³`));
});
