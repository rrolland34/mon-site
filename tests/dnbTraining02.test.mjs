import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { sourceManifest } from './helpers/mathJaxConformity.mjs';
import { mathJaxProse } from './helpers/dnbMathJaxProse.mjs';
import { checkAnswerSmart } from '../core/correcteur.js';
import { evaluateAnswerCheckboxes } from '../core/answerCheckboxes.js';
import { createMixedModeDistribution } from '../core/mixedMode.js';
import { validateProbability } from '../core/validators/probabilityValidator.js';
import { createDivisibilityGenerator } from '../exercices/generators/divisibilityCriteria.js';
import { createFractionMultiplicationQuestion } from '../exercices/generators/fractionMultiplication.js';
import { validatePythagorasEquality } from '../exercices/generators/pythagorasEquality.js';
import { drawSession } from '../exercices/dnb/automatismes_dnb_entrainement_02.js';

const accepts = (question, userInput) => checkAnswerSmart({
  userInput, validAnswers: question.answers, answerRule: question.answerRule
}).correct;
const reverse = side => [...side].reverse().join('');
const seed = i => Math.imul(i + 1, 2654435761);

test('1 600 graines : données, formes de réponse, options et répartition de la série', () => {
  const signs = new Set();
  const profiles = new Map();
  for (let i = 0; i < 1600; i++) {
    const { questions, mixedRandom } = drawSession(seed(i));
    assert.equal(new Set(questions.map(q => q.id)).size, 9);
    assert.ok(questions.slice(0, 5).some(q => q.id === 'q7'));
    assert.ok(questions.slice(5).some(q => q.id === 'q9'));
    assert.equal(createMixedModeDistribution(9, i % 10, mixedRandom).filter(mode => mode === 'qcm').length, i % 10);
    const [q1, q2, q3, q4, q5, q6, q7, q8, q9] = [...questions].sort((a, b) => a.id.localeCompare(b.id));
    const { angle } = q1.sourceData;
    assert.ok(Number.isInteger(angle) && angle >= 20 && angle <= 160 && angle !== 90);
    assert.ok(accepts(q1, (180 - angle) + '°'));
    assert.ok(!accepts(q1, String(180 - angle)));

    const { girls, boys, target } = q2.sourceData;
    assert.ok([20, 25].includes(girls + boys) && girls > 0 && boys > 0);
    const percent = 100 * (target === 'filles' ? girls : boys) / (girls + boys);
    assert.ok(accepts(q2, percent + '%'));
    assert.ok(!accepts(q2, String(percent)));

    const { n, divisors, checked } = q3.sourceData;
    assert.ok(Number.isInteger(n) && n >= 1000 && n <= 999999);
    assert.deepEqual(divisors, [2, 3, 5, 9]);
    assert.deepEqual(checked, divisors.filter(d => n % d === 0));
    assert.deepEqual(q3.answerCheckboxes, checked.map(String));
    assert.match(mathJaxProse(sourceManifest(q3.question).tex), /Indiquer toutes les bonnes réponses\./);
    assert.ok(checked.length > 0);
    assert.equal(q3.progressiveCorrection.steps.length, 4);
    const key = checked.join('/');
    profiles.set(key, (profiles.get(key) ?? 0) + 1);

    const { counts, colorIndex } = q4.sourceData;
    assert.ok(counts.every(count => Number.isInteger(count) && count >= 2 && count <= 8));
    const total = counts.reduce((a, b) => a + b, 0);
    assert.ok(accepts(q4, (2 * counts[colorIndex]) + '/' + (2 * total)));
    assert.ok(!accepts(q4, String(counts[colorIndex] / total)));

    const { a, b, c, d } = q5.sourceData;
    assert.equal(b, d);
    assert.notEqual(a, b);
    assert.notEqual(c, d);
    assert.ok(accepts(q5, (2 * a * c) + '/' + (2 * b * d)));
    assert.ok(!accepts(q5, (a * c) + '/' + b));

    const { a: coefficient, b: constant, x } = q6.sourceData;
    assert.ok([2, 3, 4].includes(coefficient) && [-2, -3, -4].includes(x));
    assert.ok(Number.isInteger(constant) && Math.abs(constant) <= 20);
    const quadratic = coefficient * x ** 2 + constant;
    signs.add(Math.sign(quadratic));
    assert.ok(accepts(q6, String(quadratic)));
    assert.ok(q6.display_answer.direct.includes('(' + x + ')^2'));

    const { vertices, sideNames } = q7.sourceData;
    assert.equal(new Set(vertices).size, 3);
    const { leg1, leg2, hypotenuse } = sideNames;
    assert.ok(accepts(q7, reverse(leg2) + '²+' + reverse(leg1) + '²=' + reverse(hypotenuse) + '²'));
    assert.ok(!accepts(q7, leg1 + '^2=' + hypotenuse + '^2-' + leg2 + '^2'));
    assert.ok(!accepts(q7, hypotenuse + '^2^\\circ=' + leg1 + '^2+' + leg2 + '^2'));
    assert.ok(!accepts(q7, hypotenuse + '^2=' + leg2 + '^2+' + leg2 + '^2'));

    const { edge, unit } = q8.sourceData;
    assert.ok([2, 3, 4, 5].includes(edge));
    assert.ok(accepts(q8, edge ** 3 + ' ' + unit + '³'));
    assert.ok(!accepts(q8, String(edge ** 3)));
    assert.ok(!accepts(q8, edge ** 3 + ' ' + unit + '²'));

    const { start, multiplier, subtract } = q9.sourceData;
    assert.ok(start < 0 && multiplier < 0 && subtract > 0);
    assert.ok([start, multiplier, subtract].every(Number.isInteger));
    assert.ok(accepts(q9, String(start ** 2 * multiplier - subtract)));
    assert.deepEqual(q9.progressiveCorrection.blockIds, ['flag', 'ask', 'input', 'square', 'multiply', 'subtract', 'say']);

    for (const q of questions.filter(q => q !== q3)) {
      assert.equal(q.qcmOptions.length, 4);
      const values = q.qcmOptions.map(option => option.value);
      assert.equal(new Set(values.map(value => String(value))).size, 4);
      const correct = q.qcmOptions.find(option => option.id === q.qcmAnswer).value;
      const isEquivalent = value => {
        if (q === q4) return validateProbability({ userInput: value, validAnswers: [correct] }).valid;
        if (q === q5) return accepts(q, value.join('/'));
        if (q === q7) return validatePythagorasEquality(value, sideNames);
        return value === correct;
      };
      assert.equal(values.filter(isEquivalent).length, 1, q.id);
    }
  }
  assert.ok(signs.has(-1) && signs.has(1));
  assert.equal(profiles.size, 11);
  const average = 1600 / profiles.size;
  assert.ok([...profiles.values()].every(count => Math.abs(count - average) < average * 0.3));
  const snapshot = () => JSON.stringify(drawSession(2026).questions);
  assert.equal(snapshot(), snapshot());
});

test('Critère 10, taille et profils autorisés, sélection exacte des cases', () => {
  const generate = createDivisibilityGenerator({
    divisors: [2, 3, 5, 9, 10], minDigits: 2, maxDigits: 2, combinations: [[2, 5, 10], [2, 3, 5, 10]]
  });
  const result = generate(() => 0).sourceData;
  assert.equal(String(result.n).length, 2);
  assert.deepEqual(result.checked, [2, 5, 10]);
  assert.deepEqual(generate(() => 0.99).sourceData.checked, [2, 3, 5, 10]);
  assert.throws(() => createDivisibilityGenerator({ combinations: [[9]] }), RangeError);
  assert.throws(() => createDivisibilityGenerator({ divisors: [2, 5, 10], combinations: [[10]] }), RangeError);
  const evaluate = (...values) => evaluateAnswerCheckboxes(['2', '5'], {
    querySelectorAll: () => values.map(value => ({ value }))
  });
  assert.equal(evaluate('2', '5').isCorrect, true);
  assert.equal(evaluate('2', '3', '5').isCorrect, false);
  assert.equal(evaluate('2').isCorrect, false);
  assert.equal(evaluate().isCorrect, false);
});

test('Produit de fractions à dénominateurs différents', () => {
  const inputs = [0.2, 0.1, 0.5, 0.9];
  const q = createFractionMultiplicationQuestion(() => inputs.shift() ?? 0, { sameDenominator: false });
  assert.notEqual(q.sourceData.b, q.sourceData.d);
  assert.equal(q.qcmOptions.length, 4);
  assert.ok(accepts(q, q.answers[0]));
});

test('Exclusion de 1 facultative pour chacun des deux facteurs', () => {
  const draws = () => {
    const values = [0.2, 0.3, 0, 0];
    return () => values.shift() ?? 0;
  };
  const ordinary = createFractionMultiplicationQuestion(draws(), { sameDenominator: false });
  assert.deepEqual([ordinary.sourceData.a, ordinary.sourceData.b], [3, 3]);
  assert.deepEqual([ordinary.sourceData.c, ordinary.sourceData.d], [2, 2]);
  const excluded = createFractionMultiplicationQuestion(draws(), { sameDenominator: false, excludeUnitFractions: true });
  assert.notEqual(excluded.sourceData.a, excluded.sourceData.b);
  assert.ok(excluded.sourceData.c > excluded.sourceData.d);
});

test('Import autonome et état aléatoire intact pour les banques déjà publiées', () => {
  const script = `
    let calls = 0;
    let state = 17;
    Math.random = () => {
      calls++;
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 2 ** 32;
    };
    if (process.argv[1] === 'new') {
      const exercise = (await import('./exercices/dnb/automatismes_dnb_entrainement_02.js')).default;
      if (exercise.questions !== undefined || exercise.questionCapacity !== 9) throw Error('Série générée trop tôt');
      exercise.drawSession(17);
      if (calls) throw Error('Le générateur global a été utilisé');
    }
    await import('./core/exerciseLoader.js');
    const first = await import('./exercices/dnb/automatismes_dnb_entrainement_01.js');
    const pro = await import('./exercices/dnb/automatismes_dnb_entrainement_01_pro.js');
    console.log(JSON.stringify([calls, state, first.drawSession(17).questions, pro.drawSession(17).questions]));
  `;
  const run = name => execFileSync(process.execPath, ['--input-type=module', '-e', script, name], { encoding: 'utf8' });
  assert.equal(run('new'), run('control'));
});
