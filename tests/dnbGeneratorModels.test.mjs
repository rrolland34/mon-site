import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { sourceManifest } from './helpers/mathJaxConformity.mjs';
import { mathJaxProse } from './helpers/dnbMathJaxProse.mjs';
import { checkAnswerSmart } from '../core/correcteur.js';
import { normalizeAnswer } from '../core/answerParser.js';
import { readProofRational, sameProofRational } from '../core/proofRational.js';
import { evaluateAnswerCheckboxes } from '../core/answerCheckboxes.js';
import { createAngleGenerator } from '../exercices/generators/supplementaryAngle.js';
import { createDivisibilityGenerator } from '../exercices/generators/divisibilityCriteria.js';
import { createFractionOperationGenerator } from '../exercices/generators/fractionMultiplication.js';
import { createPythagorasGenerator } from '../exercices/generators/pythagorasEquality.js';
import { createScratchNumberGenerator, traceScratchProgram } from '../exercices/generators/scratchSquareProduct.js';
import { calculationProfiles } from '../exercices/generators/calculationProfiles.js';

const constant = () => 0.99;
const accept = (question, userInput) => checkAnswerSmart({ userInput, validAnswers: question.answers, answerRule: question.answerRule }).correct;
const rationalValue = option => readProofRational(normalizeAnswer(option.value));

test('angles : limites, pas exact, exclusions, unités et propositions distinctes', () => {
  for (const [calculationProfile, angle, result] of [
    ['mental', 70, 110], ['written-easy', 137, 43],
    ['written-intermediate', 127.6, 52.4], ['written-hard', '83,47', 96.53]
  ]) {
    const question = createAngleGenerator('supplementary', { calculationProfile, measures: [angle] })(constant);
    assert.equal(question.sourceData.result, result);
    assert.ok(accept(question, String(result).replace('.', ',') + '°'));
    assert.equal(accept(question, String(result)), false);
  }
  const supplementary = createAngleGenerator('supplementary');
  const support = Array.from({ length: 141 }, (_, index) => supplementary(() => (index + 0.5) / 141));
  assert.equal(support.filter(q => q.sourceData.angle === 90).length, 1);
  for (const question of support) assert.equal(new Set(question.qcmOptions.map(option => option.value)).size, 4);
  const complementary = createAngleGenerator('complementary', {
    min: 20.25, max: 21, step: 0.25, excluded: [20.5, 21], requireDegree: false, explain: false
  });
  const question = complementary(constant);
  assert.equal(question.sourceData.angle, 20.75);
  assert.ok(accept(question, '69,25'));
  assert.ok(accept(question, '69,25 °'));
  assert.equal(accept(question, '69,25 rad'), false);
  const decimalAngle = createAngleGenerator('supplementary', { measures: [90], allowDecimals: true })(constant);
  assert.ok(accept(decimalAngle, '90,0°'));
  assert.doesNotMatch(question.display_answer.direct, /ont une somme/);
  assert.throws(() => createAngleGenerator('complementary', { min: 0, max: 0 }), RangeError);
  assert.throws(() => createAngleGenerator('supplementary', { maxDecimals: 1, step: 0.01 }), RangeError);
  assert.throws(() => createAngleGenerator('supplementary', { calculationProfile: 'calculator' }), RangeError);
});

test('divisibilité : énumération naturelle, équilibrée et pondérée sur neuf entiers', () => {
  const config = { divisors: [2, 3], minDigits: 1, maxDigits: 1, min: 1, max: 9, allowNone: true };
  const natural = createDivisibilityGenerator({ ...config, distribution: 'natural' }).drawData;
  const values = Array.from({ length: 9 }, (_, i) => natural(() => (i + 0.5) / 9));
  assert.deepEqual(values.map(({ n }) => n).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const countProfiles = (draw, bins) => {
    const counts = {};
    for (let i = 0; i < bins; i++) {
      const { checked } = draw(() => (i + 0.5) / bins);
      const key = checked.join('/');
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  };
  assert.deepEqual(countProfiles(natural, 9), { '': 3, 2: 3, 3: 2, '2/3': 1 });
  assert.deepEqual(countProfiles(createDivisibilityGenerator(config).drawData, 16), { '': 4, 2: 4, 3: 4, '2/3': 4 });
  const weighted = createDivisibilityGenerator({ ...config, distribution: 'weighted', weights: { '': 5, 2: 3, 3: 0, '2/3': 2 } });
  assert.deepEqual(countProfiles(weighted.drawData, 10), { '': 5, 2: 3, '2/3': 2 });
  assert.throws(() => createDivisibilityGenerator({ divisors: [2, 5, 10], combinations: [[10]] }), RangeError);
  assert.throws(() => createDivisibilityGenerator({ divisors: [3, 9], combinations: [[9]] }), RangeError);
  const restricted = createDivisibilityGenerator({ divisors: [2, 3, 5, 9, 10], min: 1998, max: 2005, minMatches: 3, maxMatches: 3 });
  assert.deepEqual(new Set([restricted.drawData(() => 0).n, restricted.drawData(constant).n]), new Set([1998, 2000]));
});

test('divisibilité : la réponse « Aucun » diffère d’une absence ou d’une sélection de critère', () => {
  const question = createDivisibilityGenerator({
    divisors: [2], minDigits: 1, maxDigits: 1, min: 3, max: 3, allowNone: true
  })(constant);
  assert.match(mathJaxProse(sourceManifest(question.question).tex), /Indiquer toutes les bonnes réponses\./);
  assert.match(question.question, /Aucun de ces critères/);
  assert.equal(question.exclusiveAnswerCheckbox, 'none');
  const evaluate = (...values) => evaluateAnswerCheckboxes(question.answerCheckboxes, {
    querySelectorAll: () => values.map(value => ({ value }))
  }).isCorrect;
  assert.equal(evaluate(), false);
  assert.equal(evaluate('2'), false);
  assert.equal(evaluate('none', '2'), false);
  assert.equal(evaluate('none'), true);
});

test('Pythagore : désignation, figure paramétrée, texte et transpositions facultatives', () => {
  const options = { letters: 'ABC', rightAnglePosition: 1, configuration: 0, orientation: 30, dimensions: { leg1: 280, leg2: 140 } };
  const figure = createPythagorasGenerator(options)(constant);
  const text = createPythagorasGenerator({ ...options, showFigure: false, allowTransposedEquality: true })(constant);
  assert.deepEqual(figure.sourceData.vertices, ['B', 'A', 'C']);
  assert.equal(figure.sourceData.rotation, 30);
  assert.equal((figure.question.match(/<svg\b/g) ?? []).length, 1);
  assert.equal(figure.progressiveCorrection.steps.length, 2);
  assert.doesNotMatch(text.question, /<svg/);
  const statement = sourceManifest(text.question).tex;
  assert.equal(statement[0], String.raw`\mathrm{ABC}`);
  assert.ok(statement.includes(String.raw`\mathrm{B}.`));
  assert.match(mathJaxProse(statement), /est un triangle rectangle en/);
  for (const equivalent of ['AC²=AB²+BC²', 'BC²+AB²=AC²', 'CA²=CB²+BA²']) {
    assert.ok(accept(figure, equivalent));
    assert.ok(accept(text, equivalent));
  }
  assert.equal(accept(figure, 'AB²=AC²−BC²'), false);
  assert.ok(accept(text, 'AB²=AC²−BC²'));
  assert.ok(accept(text, 'AC²−AB²=BC²'));
  assert.equal(accept(text, 'AB²=BC²−AC²'), false);
  assert.equal(accept(text, 'AB²=AC²−AB²'), false);
  assert.throws(() => createPythagorasGenerator({ letters: 'AAB' }), RangeError);
});

test('fractions : seuils exacts après contraintes et fréquences sur 4 096 graines', () => {
  function seeded(seed) {
    let state = (Math.imul(seed, 0x9e3779b1) + 17) >>> 0;
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 2 ** 32;
    };
  }
  for (const [operation, p] of [['multiply', 0.10], ['divide', 0.05]]) {
    const generate = createFractionOperationGenerator({
      allowedOperations: [operation], numerators: [2, 4, 5], denominators: [5, 10],
      irreducibleOperands: false, relations: { denominators: 'forbidden' }
    });
    const equal = ({ sourceData: { left, right } }) => left[0] * right[1] === left[1] * right[0];
    const at = point => {
      const values = [0, point, 0];
      return generate(() => values.shift() ?? 0);
    };
    assert.ok(equal(at(p - Number.EPSILON)));
    assert.equal(equal(at(p)), false);
    assert.notDeepEqual(at(0).sourceData.left, at(0).sourceData.right);
    const count = Array.from({ length: 4096 }, (_, index) => generate(seeded(index))).filter(equal).length;
    assert.ok(Math.abs(count / 4096 - p) < 0.007, `${operation}: ${count}/4096`);
  }
  assert.throws(() => createFractionOperationGenerator({ allowedOperations: ['divide'], allowIntegerResult: false }), RangeError);
  const nonInteger = createFractionOperationGenerator({
    allowedOperations: ['divide'], allowIntegerResult: false, equalProbabilities: { divide: 0 }
  })(constant);
  assert.notEqual(nonInteger.sourceData.result[1], '1');
  assert.throws(() => createFractionOperationGenerator({
    allowedOperations: ['divide'], numerators: [0], denominators: [2], allowZeroOperands: true, irreducibleOperands: false
  }), RangeError);
});

test('fractions : simplifications croisées, calcul exact, formes, signe, zéro et distracteurs', () => {
  const generate = createFractionOperationGenerator({
    calculationProfile: 'mental', numerators: [125, 37], denominators: [37, 25],
    relations: { crossSimplification: 'required' }, equalProbabilities: { multiply: 0 }
  });
  const data = generate.drawData(() => 0);
  assert.deepEqual(data.answer, { numerator: 5n, denominator: 1n });
  data.left.numerator = 0n;
  const question = generate(() => 0);
  assert.deepEqual(question.sourceData.result, ['5', '1']);
  assert.ok(accept(question, '5'));
  assert.ok(accept(question, '5/1'));
  assert.equal(accept(question, '10/2'), false);
  const exact = createFractionOperationGenerator({
    allowedOperations: ['divide'], numerators: [2, 3], denominators: [4],
    irreducibleOperands: false, equalProbabilities: { divide: 0 }, acceptIntegerAnswer: false,
    requireIrreducible: false, simplifiableResult: true, relations: { crossSimplification: 'required' }
  })(() => 0);
  assert.deepEqual(exact.sourceData.raw, ['8', '12']);
  assert.ok(accept(exact, '20/30'));
  assert.equal(accept(exact, '0,6667'), false);
  assert.equal(accept(exact, '2/0'), false);
  assert.equal(accept(exact, String.raw`\dfrac{3}{2}`), false);
  assert.match(exact.display_answer.direct, /\\dfrac\{2\}\{4\}\\times\\dfrac\{4\}\{3\}/);
  const signed = createFractionOperationGenerator({
    numerators: [-3, 0, 3], denominators: [2], allowNegativeOperands: true, allowZeroOperands: true,
    allowZeroResult: true, irreducibleOperands: false, equalProbabilities: { multiply: 0 }
  });
  const outputs = [0, 0.2, 0.4, 0.6, 0.8, 0.99].map(value => signed(() => value));
  assert.ok(outputs.some(q => q.answers[0].startsWith('-') && accept(q, q.answers[0].replace('-', '−'))));
  assert.ok(outputs.some(q => q.answers[0] === '0' && accept(q, '0/1')));
  const negatives = createFractionOperationGenerator({
    allowNegativeOperands: true, minNumerator: -5, maxNumerator: -2
  }).drawData(constant);
  assert.ok([negatives.left, negatives.right].every(({ numerator }) => numerator >= -5n && numerator <= -2n));
  const integerFraction = createFractionOperationGenerator({
    allowedOperations: ['divide'], equalProbabilities: { divide: 1 }, acceptIntegerAnswer: false
  })(constant);
  assert.equal(accept(integerFraction, '1'), false);
  assert.ok(accept(integerFraction, '1/1'));
  for (const calculationProfile of calculationProfiles) {
    const question = createFractionOperationGenerator({ calculationProfile })(constant);
    assert.ok(accept(question, question.answers[0]));
    const options = question.qcmOptions.map(rationalValue);
    assert.ok(options.every(Boolean));
    assert.ok(options.every((value, i) => options.slice(i + 1).every(other => !sameProofRational(value, other))));
  }
});

test('Scratch : trace exacte, opérations, garde-fous et source progressive commune', () => {
  const generate = createScratchNumberGenerator({
    calculationProfile: 'written-intermediate', initial: { min: '2,5', max: '2,5' },
    sequence: ['add', 'divide', 'cube'], operands: { add: ['2,5'], divide: [0, 2] },
    allowZero: true, maxDecimals: 3
  });
  const program = generate.drawProgram(constant);
  assert.deepEqual(traceScratchProgram(program).at(-1).result, { numerator: 125n, denominator: 8n });
  program.steps[0].operand.numerator = 10n;
  const scratch = generate(constant);
  assert.deepEqual(scratch.sourceData.steps.map(({ result }) => result), ['5', '2.5', '15.625']);
  assert.match(scratch.progressiveCorrection.source, /\(\(\(résultat\) \* \(résultat\)\) \* \(résultat\)\)/);
  assert.match(scratch.progressiveCorrection.source, /\(2\.5\)/);
  assert.match(scratch.progressiveCorrection.steps[1].html, /2\{,\}5/);
  assert.equal(scratch.progressiveCorrection.steps.length, 5);
  assert.equal(new Set(scratch.qcmOptions.map(option => option.value)).size, 4);
  assert.ok(accept(scratch, '15,625'));
  assert.equal(accept(scratch, '15,625 cm'), false);
  assert.throws(() => createScratchNumberGenerator({
    initial: [2], sequence: ['divide'], operands: { divide: [0] }, allowZero: true
  }), RangeError);
  assert.throws(() => createScratchNumberGenerator({
    initial: [2], sequence: ['divide'], operands: { divide: [3] }, finalNature: 'integer'
  }), RangeError);
  assert.throws(() => createScratchNumberGenerator({ initial: [2], sequence: ['square'], maxFinal: 3 }), RangeError);
  const zero = createScratchNumberGenerator({
    initial: [1], sequence: ['add'], operands: { add: [-1] }, allowOne: true, allowMinusOne: true
  })(constant);
  assert.equal(zero.answers[0], '0');
  const randomSequence = createScratchNumberGenerator({ allowedOperations: ['square', 'subtract'], minOperations: 1, maxOperations: 3 });
  assert.equal(randomSequence(() => 0).sourceData.steps.length, 1);
  assert.equal(randomSequence(constant).sourceData.steps.length, 3);
  for (const calculationProfile of calculationProfiles) {
    const q = createScratchNumberGenerator({ calculationProfile, sequence: ['square', 'multiply', 'subtract'] })(constant);
    assert.ok(accept(q, q.answers[0]));
  }
});

function trainingOneWitness(question) {
  const { question: statement, display_answer: correction, qcmOptions, progressiveCorrection, ...data } = question;
  const figures = html => (html?.match(/<svg\b[\s\S]*?<\/svg>|<pre class="blocks">[\s\S]*?<\/pre>/g) ?? []);
  return {
    ...data,
    choices: qcmOptions.map(({ id, value }) => ({ id, value })),
    questionFigures: (typeof statement === 'string' ? [statement] : Object.values(statement)).map(figures),
    correctionFigures: Object.values(correction).map(figures),
    progressive: progressiveCorrection && {
      ...progressiveCorrection, steps: progressiveCorrection.steps.map(({ html, ...step }) => step)
    }
  };
}
test('entraînements général et professionnel n° 1 : données, figures, choix et tirages du témoin M1', async () => {
  const witnesses = {
    '01': '804fcb7936329162686ece3cf13ad9631a2329407529501e6cbb9a9e03aa8bf5',
    '01_pro': 'e1d01ea6f04568c3bea4b01cb1ae082c3d4698fadf48294293e9446cc3d46138'
  };
  for (const [name, expected] of Object.entries(witnesses)) {
    const { drawSession } = await import('../exercices/dnb/automatismes_dnb_entrainement_' + name + '.js');
    const result = [0, 17, 2026, 1234, 3456, 98765, 4294967295].map(seed => {
      const draw = drawSession(seed);
      return [seed, draw.questions.map(trainingOneWitness),
        Array.from({ length: 5 }, () => draw.mixedRandom())];
    });
    const snapshot = JSON.stringify(result, (_, value) => typeof value === 'function' ? String(value) : value);
    assert.equal(createHash('sha256').update(snapshot).digest('hex'), expected, name);
  }
});

test('entraînement général n° 2 : données, figures, options et flux aléatoire du témoin avant le lot M1', async () => {
  const { drawSession } = await import('../exercices/dnb/automatismes_dnb_entrainement_02.js');
  const result = [0, 17, 2026, 98765, 4294967295].map(seed => {
    const draw = drawSession(seed);
    const questions = draw.questions.map(q => ({
      id: q.id, title: q.title, subtitle: q.subtitle, answers: q.answers, answerRule: q.answerRule,
      qcmOptions: q.qcmOptions, possible_answers: q.possible_answers, qcmAnswer: q.qcmAnswer,
      answerCheckboxes: q.answerCheckboxes, exclusiveAnswerCheckbox: q.exclusiveAnswerCheckbox,
      inputTools: q.inputTools, sourceData: q.sourceData, source: q.progressiveCorrection?.source,
      kind: q.progressiveCorrection?.kind,
      steps: q.progressiveCorrection?.steps?.map(({ html, ...metadata }) => metadata),
      figures: JSON.stringify(q.question).match(/<svg[\s\S]*?<\/svg>|<pre class=\\"blocks\\">[\s\S]*?<\/pre>/g)
    }));
    return [seed, questions, Array.from({ length: 5 }, () => draw.mixedRandom())];
  });
  assert.equal(createHash('sha256').update(JSON.stringify(result, null, 2)).digest('hex'),
    '4318dfba034a4f47355b1b8c2ac78401bac81f9704ddbf6d164d93c9dd9b69e0');
});
