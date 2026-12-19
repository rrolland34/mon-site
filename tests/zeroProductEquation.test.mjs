import assert from 'node:assert/strict';
import test from 'node:test';
import { createRationalSetAnswerRule } from '../core/rationalSetAnswerRule.js';
import { customDnbQuestionGenerators } from '../exercices/generators/dnbCustomQuestionGenerators.js';
import { createZeroProductEquationGenerator } from '../exercices/generators/zeroProductEquation.js';
import { rational } from '../core/rationalArithmetic.js';
import { solveAffineProduct } from '../core/zeroProductArithmetic.js';
import { renderZeroProductQuestion } from '../exercices/generators/zeroProductEquationPresentation.js';
import { seeded } from './fixtures/mathJaxCases.mjs';

const signed = { allowNegativeCoefficients: true };
const pair = entry => [entry.slope, entry.constant].join(',');
const tuple = data => data.factors.map(pair).join('|');

test('la progression synchronise les résolutions et répète les branches terminées', () => {
  for (const style of ['concise', 'detailed']) for (const values of [
    [[1, -1], [2, 1]], [[1, 0], [2, 5]], [[3, 0], [2, -7]], [[2, -6], [3, -9]],
    [[1, 0], [1, -3], [2, 5]], [[2, -5], [2, -5]]
  ]) {
    const factors = values.map(([a, b]) => ({ slope: rational(BigInt(a)), constant: rational(BigInt(b)) }));
    const square = values.every(([a, b]) => a === 2 && b === -5);
    const solutionData = solveAffineProduct(factors);
    const question = renderZeroProductQuestion(seeded(17), { ...solutionData, factors, variable: 'x',
      equationType: square ? 'square' : 'test' }, { correctionStyle: style, decimals: 0 });
    const steps = question.progressiveCorrection.steps.map(step => step.html);
    const lines = steps.slice(1, -1).map(html => html.split(String.raw`\class{zero-product-branch}`).slice(1)
      .map(fragment => fragment.split(String.raw`\class{zero-product-or}`)[0].replace(/[}\)]+$/, '')));
    assert.equal(question.display_answer.direct, steps.join(''));
    assert.match(steps[0], square ? /Un carré est nul/ : /Un produit de facteurs est nul/);
    assert.ok(lines.every(row => row.length === (square ? 1 : values.length)));
    if (values[0][0] === 1 && values[0][1] === 0) assert.ok(lines.every(row => row[0] === lines[0][0]));
    if (style === 'concise' && values[0][1] === -1) {
      assert.equal(lines.length, 3);
      assert.equal(lines[1][0], lines[2][0]);
    }
    if (values[0][1] === -6) assert.deepEqual(question.answers, ['3']);
    assert.doesNotMatch(question.question.direct, /point-virgule/);
    assert.doesNotMatch(question.question.qcm, /point-virgule/);
    assert.match(question.directInputHelp, /point-virgule/);
  }
});

function exactCheck(data) {
  const parts = value => value.split('/').map(BigInt);
  const vanishes = ({ slope, constant }, root) => {
    const [a, d = 1n] = parts(slope);
    const [b, e = 1n] = parts(constant);
    const [n, m = 1n] = parts(root);
    assert.notEqual(a, 0n);
    return a * n * e + b * d * m === 0n;
  };
  assert.equal(data.factors.length, data.roots.length);
  for (const [i, factor] of data.factors.entries()) assert.ok(vanishes(factor, data.roots[i]));
  assert.deepEqual(new Set(data.solutions), new Set(data.roots));
  assert.equal(data.solutions.length, new Set(data.solutions).size);
  assert.deepEqual(JSON.parse(JSON.stringify(data)), data);
}

for (const equationTypes of ['two-simple', 'one-affine', 'two-affines', 'factor-x', 'factor-ax', 'proportional', 'square']) {
  test(`racines exactes, styles et QCM : ${equationTypes}`, () => {
    const options = { ...signed, equationTypes };
    const detailed = createZeroProductEquationGenerator(options);
    const concise = createZeroProductEquationGenerator({ ...options, correctionStyle: 'concise' });
    for (const seed of [17, 2026, 98765]) {
      const random = seeded(seed);
      for (let i = 0; i < 50; i++) exactCheck(detailed.drawData(random));
      const question = detailed(seeded(seed));
      const short = concise(seeded(seed));
      assert.deepEqual(question.sourceData, short.sourceData);
      assert.deepEqual(question.sourceData, detailed.drawData(seeded(seed)));
      assert.equal(new Set(question.qcmOptions.map(choice => choice.value)).size, 4);
      assert.equal(question.qcmOptions.find(choice => choice.id === question.qcmAnswer).value, question.answers[0]);
      assert.ok(question.progressiveCorrection.steps.length >= 2);
      assert.match(question.display_answer.direct, equationTypes === 'square' ? /Un carré est nul/ : /Un produit de facteurs est nul/);
      assert.match(question.display_answer.direct, /S=/);
      if (equationTypes === 'proportional') {
        assert.equal(question.sourceData.solutions.length, 1);
        assert.notEqual(question.sourceData.factors[0].slope, question.sourceData.factors[1].slope);
      }
      if (equationTypes === 'square') {
        assert.equal(question.sourceData.displayedFactorCount, 1);
        assert.deepEqual(...question.sourceData.factors);
      }
    }
  });
}

test('domaines de deux et trois facteurs comparés à un produit cartésien indépendant', () => {
  const cases = [
    { equationTypes: 'two-simple', roles: [[1], [1]], roots: [-2, -1, 1] },
    { equationTypes: 'two-affines', roles: [[2, 3], [2, 3]], roots: [-2, -1, 1] },
    { equationTypes: 'two-affines', roles: [[2, 3], [2, 3], [1, 2, 3]], roots: [-2, -1, 1], solutionCount: 3 },
    { equationTypes: 'two-affines', roles: [[2, 3], [2, 3], [1, 2, 3]], roots: [-2, -1, 1], solutionCount: 2 },
    { equationTypes: 'proportional', roles: [[1, 2, 3], [1, 2, 3], [1, 2, 3]], roots: [-2, -1, 1], solutionCount: 2 },
    { equationTypes: 'factor-x', roles: [[1], [2, 3], [1, 2, 3]], roots: [0], solutionCount: 1 }
  ];
  for (const { roles, roots, ...options } of cases) {
    const factorCount = roles.length;
    const domains = roles.map((slopes, i) => slopes.flatMap(a => a === 1 ? [a] : [a, -a]).flatMap(a => roots.flatMap(r =>
      (options.equationTypes === 'factor-x' && i === 0 && r !== 0) ? [] : [{ a, b: -a * r, r }])));
    const expected = new Set(domains.reduce((prefixes, values) => prefixes.flatMap(prefix =>
      values.map(value => [...prefix, value])), [[]]).filter(factors =>
      (!options.solutionCount || new Set(factors.map(f => f.r)).size === options.solutionCount) &&
      (options.equationTypes !== 'proportional' || (factors[0].r === factors[1].r && factors[0].a !== factors[1].a)))
      .map(factors => factors.map(({ a, b }) => `${a},${b}`).join('|')));
    const generate = createZeroProductEquationGenerator({ ...signed, ...options, factorCount,
      allowedSolutions: roots, coefficientRange: [2, 3] });
    const random = seeded(2026);
    const seen = new Set();
    for (let i = 0; i < 16000; i++) {
      const value = tuple(generate.drawData(random));
      assert.ok(expected.has(value), `${JSON.stringify(options)} : ${value}`);
      seen.add(value);
    }
    assert.deepEqual(seen, expected, JSON.stringify(options));
  }
});

test('facteurs rationnels, trois natures de racines et permutations de présentation', () => {
  const options = { ...signed, equationTypes: 'factor-ax', factorCount: 3, solutionCount: 3,
    coefficientRange: ['2/3', '2/3'], allowFractionalCoefficients: true, calculationProfile: 'written-hard',
    allowedSolutions: [0, '-5/7', '3/2'], allowDecimalSolution: true, allowNonTerminatingFractionSolution: true,
    requiredSolutionKinds: ['integer', 'decimal', 'non-terminating'] };
  const generate = createZeroProductEquationGenerator({ ...options, shuffleFactors: true, shuffleTerms: true, allowedVariables: ['t', 'y'] });
  const random = seeded(17);
  const orders = new Set(), letters = new Set();
  for (let i = 0; i < 70; i++) {
    const data = generate.drawData(random);
    exactCheck(data);
    assert.deepEqual(data.solutions, ['-5/7', '0', '3/2']);
    orders.add(data.roots.join(','));
    letters.add(data.variable);
  }
  assert.equal(orders.size, 6);
  assert.deepEqual(letters, new Set(['t', 'y']));
  const decimal = createZeroProductEquationGenerator({ ...signed, equationTypes: 'one-affine',
    coefficientRange: ['1,5', '1,5'], allowedSolutions: [-2, 1], allowDecimalCoefficients: true, solutionCount: 2 })(seeded(17));
  assert.match(decimal.question.direct, /1\{,\}5/);
  const squared = createZeroProductEquationGenerator({ equationTypes: 'square', shuffleTerms: true,
    allowedSolutions: [-3] })(seeded(17));
  assert.deepEqual(...squared.sourceData.factors);
});

test('configurations impossibles explicites, sans consommation aléatoire pendant la préparation', () => {
  const saved = Math.random;
  Math.random = () => { throw new Error('appel aléatoire prématuré'); };
  try {
    createZeroProductEquationGenerator();
    for (const options of [
      { equationTypes: 'factor-x', allowZeroSolution: false },
      { equationTypes: 'factor-ax', constantRange: [1, 4] },
      { equationTypes: 'square', allowRepeatedRoot: false },
      { equationTypes: 'square', factorCount: 3 },
      { equationTypes: 'proportional', coefficientRange: [2, 2], constantRange: [2, 2], allowedSolutions: [-2] },
      { equationTypes: 'factor-x', factorCount: 3, solutionCount: 2, allowedSolutions: [0] },
      { solutionCount: 0 }, { factorCount: 4 }, { allowedSolutions: [1] },
      { requiredSolutionKinds: ['decimal'] }, { familyWeights: { 'two-simple': 0 } }
    ]) assert.throws(() => createZeroProductEquationGenerator(options), RangeError);
  } finally { Math.random = saved; }
});

test('trois facteurs simples restent compatibles avec les cinq profils de calcul', () => {
  for (const calculationProfile of ['mental', 'written-easy', 'written-intermediate', 'written-hard', 'calculator']) {
    const generate = createZeroProductEquationGenerator({ calculationProfile, factorCount: 3, solutionCount: 3,
      coefficientRange: [1, 1], allowedSolutions: [-5, -2, -1] });
    const data = generate.drawData(seeded(2026));
    exactCheck(data);
    assert.deepEqual(data.solutions, ['-5', '-2', '-1']);
    assert.ok(data.factors.every(({ slope }) => slope === '1'));
  }
});

test('distracteurs pour le facteur x et pour un produit de monômes à racine commune', () => {
  const options = { equationTypes: 'factor-x', coefficientRange: [2, 2] };
  const witness = createZeroProductEquationGenerator({ ...options, allowedSolutions: [0, '-5/2'],
    allowDecimalSolution: true })(seeded(17));
  assert.deepEqual(new Set(witness.qcmOptions.map(choice => choice.value)),
    new Set(['-5/2 ; 0', '-5/2', '0', '0 ; 5/2']));
  const common = createZeroProductEquationGenerator({ ...options, allowedSolutions: [0], factorCount: 3 })(seeded(17));
  assert.deepEqual(new Set(common.qcmOptions.map(choice => choice.value)), new Set(['0', '2', '0 ; 2', '-2']));
});

test('validation des ensembles exacts dans un seul champ', () => {
  const { validate } = createRationalSetAnswerRule({ variable: 't' });
  const valid = userInput => validate({ userInput, validAnswers: ['-5/2 ; 0'] }).valid;
  for (const input of ['0 ; -5/2', '-5/2 ; 0', '0 ; -2,5', 't=0 ou t=−5/2',
    'S={0 ; -5/2}', '{0;-10/4;−2,50}', '0;5/-2', String.raw`0;\dfrac{-5}{2}`]) assert.equal(valid(input), true, input);
  for (const input of ['0', '0;-5/2;1', '0, -5/2', '0;;-5/2', '0 ou ', 's=0;-5/2',
    'x=0 ou x=-5/2', '{0;-5/2', '0;-5/0', '0;1+(-7/2)', '0;10^-1']) assert.equal(valid(input), false, input);
  assert.equal(validate({ userInput: '0,6666666666666666', validAnswers: ['2/3'] }).valid, false);
  const strict = createRationalSetAnswerRule({ variable: 't', requireIrreducible: true });
  for (const input of ['0;-2,5', '0;-10/4', '0;5/-2', '0;-5/2;-10/4']) {
    assert.equal(strict.validate({ userInput: input, validAnswers: ['-5/2;0'] }).valid, false, input);
  }
  assert.equal(strict.validate({ userInput: 't=0 ou t=-5/2', validAnswers: ['-5/2;0'] }).valid, true);
});

test('10 000 tirages du modèle DNB sans calculatrice, à deux racines, QCM exact et stable', () => {
  const pilot = customDnbQuestionGenerators.find(model => model.id === 'dnb.zero-product-equation');
  const random = seeded(2026);
  const families = new Map(), profiles = new Map();
  for (let i = 0; i < 10000; i++) {
    const question = pilot.generate(random);
    const { sourceData: data } = question;
    exactCheck(data);
    assert.equal(data.solutions.length, 2);
    assert.equal(new Set(question.qcmOptions.map(choice => choice.value)).size, 4);
    assert.equal(question.qcmOptions.find(choice => choice.id === question.qcmAnswer).value, question.answers[0]);
    assert.equal(data.solutions.includes('0'), ['factor-x', 'factor-ax'].includes(data.equationType));
    families.set(data.equationType, (families.get(data.equationType) ?? 0) + 1);
    profiles.set(data.calculationProfile, (profiles.get(data.calculationProfile) ?? 0) + 1);
  }
  for (const [family, expected] of [['two-simple', 2000], ['one-affine', 2000], ['two-affines', 2000],
    ['factor-x', 2500], ['factor-ax', 1500]]) assert.ok(Math.abs(families.get(family) - expected) < 160, family);
  assert.equal(profiles.size, 2);
  assert.ok(Math.abs(profiles.get('mental') - 5000) < 200);
  assert.deepEqual(JSON.parse(JSON.stringify(pilot.generate(seeded(2026)))), JSON.parse(JSON.stringify(pilot.generate(seeded(2026)))));
});
