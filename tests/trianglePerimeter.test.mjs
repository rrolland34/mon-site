import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { formatAnswer } from '../core/answerFormatting.js';
import { presentMeasureHTML, presentMeasureQuestion } from '../exercices/measurePresentation.js';
import { checkAnswerSmart } from '../core/correcteur.js';
import { evaluateCurrentAnswer } from '../core/answerEvaluation.js';
import { getDisplayAnswer } from '../core/answerDisplay.js';

const source = await readFile(new URL('../exercices/perimetres_et_longueurs.js', import.meta.url), 'utf8');
const fixtures = JSON.parse(await readFile(new URL('./fixtures/trianglePerimeter.before.json', import.meta.url), 'utf8'));
const units = ['km', 'hm', 'dam', 'm', 'dm', 'cm', 'mm'];
const script = new vm.Script('(() => {' + source.replace(/^import[\s\S]*?;\s*/gm, '')
  .split('export default {')[0] + 'return createTrianglePerimeterQuestion;})()');
const randomMath = Object.create(Math);
const generateTriangle = script.runInNewContext({ Math: randomMath, formatAnswer, presentMeasureHTML, presentMeasureQuestion });

function generate(draw) {
  randomMath.random = draw;
  return generateTriangle();
}

function randomFromSeed(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}

function inspect(question) {
  const [answerValue, referenceUnit] = question.answers[0].split(' ');
  const referenceIndex = units.indexOf(referenceUnit);
  assert.ok(referenceIndex >= 1 && referenceIndex <= 5);
  assert.ok(question.question.includes(String.raw`\(\mathrm{${referenceUnit}}\)`));
  const measures = [...question.question.matchAll(/\\\((\d+(?:\{,\}[1-9])?)~\\mathrm\{([^}]+)\}\\\)/g)]
    .map(([, number, unit]) => ({ number, unit, value: Number(number.replace('{,}', '.')) }));
  assert.equal(measures.length, 3);
  assert.deepEqual(measures.map(({ unit }) => units.indexOf(unit)).sort(),
    [referenceIndex - 1, referenceIndex, referenceIndex + 1]);

  // Reconstruire les longueurs dans l'unité de référence en arithmétique entière.
  const sides = measures.map(({ number, unit }) => {
    const [whole, fraction = '0'] = number.split('{,}');
    const tenths = Number(whole) * 10 + Number(fraction);
    return tenths * 10 ** (referenceIndex + 1 - units.indexOf(unit)) / 100;
  });
  assert.ok(sides.every(side => Number.isInteger(side) && side >= 3 && side <= 10));
  assert.equal(new Set(sides).size, 3);
  const [a, b, c] = sides;
  assert.ok(a + b > c && a + c > b && b + c > a);
  assert.equal(answerValue, String(a + b + c));

  assert.equal(question.possible_answers.length, 4);
  assert.equal(new Set(question.possible_answers).size, 4);
  assert.equal(question.answerRule.type, 'length');
  const [higher, lower, addition] = question.progressiveCorrection.steps.map(step => step.html);
  for (const [index, conversion] of [[referenceIndex - 1, higher], [referenceIndex + 1, lower]]) {
    const measureIndex = measures.findIndex(({ unit }) => units.indexOf(unit) === index);
    const { number, unit } = measures[measureIndex];
    assert.ok(conversion.includes(String.raw`${number}~\mathrm{${unit}} = ${sides[measureIndex]}~\mathrm{${referenceUnit}}`));
  }
  assert.ok(addition.includes(String.raw`\(${sides.join(' + ')} = ${answerValue}\)`));
  assert.ok(addition.includes(String.raw`\(P = ${answerValue}~\mathrm{${referenceUnit}}\)`));
  const equations = html => [...html.matchAll(/\\\([^)]*=[^)]*\\\)/g)].map(([equation]) => equation);
  for (const mode of ['direct', 'qcm']) {
    assert.deepEqual(equations(getDisplayAnswer(question, mode)), [higher, lower, addition].flatMap(equations));
  }
  return { referenceUnit, measures, sides };
}

for (const fixture of fixtures) {
  test(`Graine ${fixture.seed} : quatre autres questions et état aléatoire identiques au témoin`, async () => {
    let state = fixture.seed;
    const saved = Math.random;
    let exercise;
    Math.random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    try {
      ({ default: exercise } = await import(`../exercices/perimetres_et_longueurs.js?triangle=${fixture.seed}`));
    } finally {
      Math.random = saved;
    }
    assert.equal(state, fixture.randomState);
    assert.deepEqual(JSON.parse(JSON.stringify(exercise.questions.slice(0, 4))), fixture.questions.slice(0, 4));
    const question = exercise.questions[4];
    assert.equal(question.question.match(/<svg\b[\s\S]*?<\/svg>/)?.[0],
      fixture.questions[4].question.match(/<svg\b[\s\S]*?<\/svg>/)?.[0]);
    assert.equal(exercise.correctionMode, 'progressive');
    inspect(question);
  });
}

test('Cinq unités, tous les triplets valides et les six ordres possibles', () => {
  const orderedTriangles = [];
  for (let a = 3; a <= 8; a++) {
    for (let b = a + 1; b <= 9; b++) {
      for (let c = b + 1; c <= 10 && c < a + b; c++) {
        orderedTriangles.push([a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]);
      }
    }
  }

  for (const [unitIndex, unit] of units.slice(1, -1).entries()) {
    const actualTriangles = new Set();
    for (let index = 0; index < orderedTriangles.length; index++) {
      const orders = new Set();
      for (const secondSwap of [1 / 6, 1 / 2, 5 / 6]) {
        for (const firstSwap of [1 / 4, 3 / 4]) {
          const draws = [(unitIndex + 0.5) / 5, (index + 0.5) / orderedTriangles.length, secondSwap, firstSwap];
          let calls = 0;
          const question = generate(() => { calls++; return draws.shift(); });
          assert.equal(calls, 4);
          const { referenceUnit, measures, sides } = inspect(question);
          assert.equal(referenceUnit, unit);
          orders.add(measures.map(measure => measure.unit).join(','));
          actualTriangles.add([unitIndex + 1, unitIndex, unitIndex + 2]
            .map(index => sides[measures.findIndex(measure => measure.unit === units[index])]).join(','));
        }
      }
      assert.equal(orders.size, 6);
    }
    assert.deepEqual(actualTriangles, new Set(orderedTriangles.map(triangle => triangle.join(','))));
  }
});

test('1 000 graines reproductibles : validations Direct et QCM', () => {
  for (let seed = 0; seed < 1000; seed++) {
    const question = generate(randomFromSeed(seed));
    inspect(question);
    const [answer] = question.answers;
    const direct = userInput => checkAnswerSmart({
      userInput, validAnswers: question.answers, answerRule: question.answerRule
    }).correct;
    assert.equal(direct(answer), true);
    assert.equal(direct(answer.split(' ')[0]), false);
    assert.equal(direct(answer.replace(/\S+$/, 'kg')), false);
    question.possible_answers.forEach((value, index) => {
      assert.equal(evaluateCurrentAnswer({ question, answerMode: 'qcm', selectedQCMAnswer: value }).isCorrect, index === 0);
    });
    const replay = generate(randomFromSeed(seed));
    assert.deepEqual(JSON.parse(JSON.stringify(replay)), JSON.parse(JSON.stringify(question)));
  }
});
