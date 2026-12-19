import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { linearEquationSteps } from '../core/linearEquationArithmetic.js';
import { readProofRational } from '../core/proofRational.js';
import { createLinearEquationGenerator } from '../exercices/generators/linearEquation.js';
import { renderLinearQuestion } from '../exercices/generators/linearEquationPresentation.js';
import { customDnbQuestionGenerators } from '../exercices/generators/dnbCustomQuestionGenerators.js';
import { buildCase, parameterCases, seeded } from './fixtures/mathJaxCases.mjs';

const types = ['translation', 'scaling', 'affine', 'both-sides', 'factored', 'factored-both-sides', 'distributed-both-sides'];
const profiles = ['mental', 'written-easy', 'written-intermediate', 'written-hard', 'calculator'];
const asPair = value => {
  const { numerator, denominator } = typeof value === 'string' ? readProofRational(value) : value;
  return [numerator, denominator];
};
const plus = ([a, b], [c, d]) => [a * d + c * b, b * d];
const times = ([a, b], [c, d]) => [a * c, b * d];
const equals = ([a, b], [c, d]) => a * d === b * c;

function valueAt(side, x) {
  return side.reduce((total, item) => plus(total, item.terms
    ? times(asPair(item.factor), valueAt(item.terms, x))
    : times(asPair(item.value), item.degree ? x : [1n, 1n])), [0n, 1n]);
}

function assertUnique(data) {
  assert.ok(equals(valueAt(data.left, asPair(data.solution)), valueAt(data.right, asPair(data.solution))));
  const delta = side => plus(valueAt(side, [1n, 1n]), times(valueAt(side, [0n, 1n]), [-1n, 1n]));
  assert.ok(!equals(delta(data.left), delta(data.right)), 'coefficients réduits distincts');
}

const hydrate = side => side.map(item => item.terms
  ? { factor: readProofRational(item.factor), terms: hydrate(item.terms) }
  : { degree: item.degree, value: readProofRational(item.value) });

test('les sept familles rappellent l’équation sans étape jumelle et concluent par son ensemble solution', async () => {
  const fixture = parameterCases.find(item => item.id === 'equations-lineaires');
  const zeroMember = { left: [{ degree: 1, value: '2' }, { degree: 0, value: '2' }],
    right: [{ degree: 0, value: '0' }], variable: 'x', solution: '-1' };
  for (const seed of [17, 2026, 98765]) {
    const { questions } = await buildCase(fixture, seed);
    for (const data of [zeroMember, ...questions.map(question => question.sourceData)]) {
      for (const correctionStyle of ['concise', 'detailed']) {
        const { left, right, solution, variable } = data;
        const question = renderLinearQuestion(seeded(seed), {
          left: hydrate(left), right: hydrate(right), solution: readProofRational(solution), variable
        }, { correctionStyle, allowDecimalCoefficients: true, decimalPlaces: 2 });
        const html = question.progressiveCorrection.steps.map(step => step.html);
        assert.equal(html.join(''), question.display_answer.direct);
        const visible = step => step.replace(/\\class\{[^}]+\}/g, '').replace(/[{}]/g, '');
        assert.ok(html.slice(1).every((step, index) => visible(step) !== visible(html[index])));
        assert.match(html.at(-1), /S=\\\{.+\\\}/);
        if (data === zeroMember) {
          assert.match(visible(html[0]), /2x\+2=0/);
          assert.equal(html.filter(step => /2x\+2=0/.test(visible(step))).length, 1);
          assert.match(html.at(-1), /S=\\\{-1\\\}/);
        }
      }
    }
  }
});

test('import et préparation sans tirage global', () => {
  const code = `Math.random = () => { throw Error('Tirage global') };
  const { createLinearEquationGenerator } = await import('./exercices/generators/linearEquation.js');
  createLinearEquationGenerator()(() => 0.1);`;
  execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: new URL('../', import.meta.url) });
});

test('chaque rang retrouve une construction différente des catalogues exhaustifs de l’audit', () => {
  // Référence obtenue avant l’indexation, en parcourant les tuples complets de l’ancienne implémentation.
  const { dnb, witnesses } = JSON.parse(readFileSync(new URL('./fixtures/equations-reference-exhaustive.json', import.meta.url)));
  for (const { options, reference } of [...dnb, ...witnesses]) {
    const generator = createLinearEquationGenerator(options);
    for (const [index, { solution, count, sha256 }] of reference.entries()) {
      const label = [options.calculationProfile, options.equationTypes, solution].join(' / ');
      assert.equal(generator.countConstructions(options.equationTypes, solution), count, label);
      const entries = [];
      for (let rank = 0; rank < count; rank++) {
        const values = [0, (index + .5) / reference.length, (rank + .5) / count, 0];
        const data = generator.drawData(() => values.shift());
        assert.equal(data.solution, solution, label);
        assertUnique(data);
        entries.push(JSON.stringify([data.left, data.right]));
      }
      assert.equal(new Set(entries).size, count, label);
      assert.equal(createHash('sha256').update(entries.sort().join('\n')).digest('hex'), sha256, label);
    }
  }
  // À x=0 les deux constantes coïncident. Quatre pentes signées donnent 12
  // couples ordonnés. Zéro doit être compté une seule fois quand il est autorisé.
  const options = { equationTypes: 'both-sides', allowedSolutions: [0], coefficientRange: [1, 2],
    constantRange: [0, 1], allowNegativeCoefficients: true };
  for (const [allowTrivialTerms, expected] of [[false, 24], [true, 36]]) {
    const generator = createLinearEquationGenerator({ ...options, allowTrivialTerms });
    assert.equal(generator.countConstructions('both-sides', 0), expected);
    assert.equal(generator.countConstructions('both-sides', 1), 0);
    assert.equal(generator.countConstructions('affine', 0), 0);
  }
});

test('les familles ont la même probabilité et les équations complexes gardent leur structure', () => {
  const generator = createLinearEquationGenerator({ equationTypes: types, allowNegativeCoefficients: true,
    shuffleTerms: true, shuffleMembers: true, allowedVariables: ['x', 'u', 't'] });
  const random = seeded(24681);
  const counts = {};
  const sample = [];
  for (let i = 0; i < 2100; i++) {
    const data = generator.drawData(random);
    assertUnique(data);
    const { equationType, swapped } = data;
    counts[equationType] = (counts[equationType] ?? 0) + 1;
    const initialLeft = swapped ? data.right : data.left;
    const initialRight = swapped ? data.left : data.right;
    assert.equal(initialLeft.some(item => item.terms), types.indexOf(equationType) >= 4);
    assert.equal(initialRight.some(item => item.degree === 1), [types[3], types[5], types[6]].includes(equationType));
    if (equationType === types[6]) assert.equal(initialLeft.length, 2);
    if (i < 25) sample.push(data);
  }
  assert.ok(types.every(type => counts[type] > 240 && counts[type] < 360), JSON.stringify(counts));
  const replay = seeded(24681);
  assert.deepEqual(sample, sample.map(() => generator.drawData(replay)));
  assert.equal(new Set(sample.map(data => data.variable)).size, 3);
  assert.equal(new Set(sample.map(data => data.swapped)).size, 2);
});

test('fixtures indépendantes, fractions et transformations équivalentes dans les deux styles', async () => {
  const fixture = parameterCases.find(item => item.id === 'equations-lineaires');
  const { questions } = await buildCase(fixture, 17);
  assert.deepEqual(questions.map(({ answers }) => answers[0]), ['0', '2/3', '5/4', '-3', '3/2', '2/3', '-5/7']);
  const fixed = questions[2];
  assert.deepEqual(fixed.sourceData.left, [{ degree: 1, value: '4' }, { degree: 0, value: '5' }]);
  assert.deepEqual(fixed.sourceData.right, [{ degree: 0, value: '10' }]);
  assert.match(fixed.display_answer.direct, /4x.*\{\{\}\+5\}.*\{\{\}-5\}/);
  assert.match(fixed.display_answer.direct, /\\dfrac\{\\class\{dnb-linear-equation-term\}\{4x\}\}\{4\}/);
  const concise = createLinearEquationGenerator({ coefficientRange: [4, 4], constantRange: [5, 10],
    allowedSolutions: ['5/4'], allowDecimalSolution: true, correctionStyle: 'concise' })(seeded(17));
  assert.deepEqual(concise.sourceData, fixed.sourceData);
  assert.match(concise.display_answer.direct, /\{10\}\\class\{dnb-linear-equation-term\}\{\{\}-5\}/);
  assert.ok(concise.progressiveCorrection.steps.length < fixed.progressiveCorrection.steps.length);
  assert.match(questions[4].question, /1\{,\}5/);
  assert.match(questions[6].question, /\\dfrac\{/);
  assert.match(questions[6].display_answer.direct, /\\times \(-\\dfrac\{4\}\{5\}\)/);
  for (const { sourceData, qcmOptions, answers, progressiveCorrection, display_answer } of questions) {
    assertUnique(sourceData);
    assert.equal(new Set(qcmOptions.map(option => option.value)).size, 4);
    assert.equal(qcmOptions.filter(option => option.value === answers[0]).length, 1);
    assert.equal(progressiveCorrection.steps.map(step => step.html).join(''), display_answer.direct);
    const solution = asPair(sourceData.solution);
    for (const detailed of [false, true]) for (const swapped of [false, true]) {
      const rows = linearEquationSteps(hydrate(sourceData.left), hydrate(sourceData.right), { detailed, swapped });
      for (const { left, right, divisor } of rows) {
        assertUnique({ left, right, solution: sourceData.solution });
        if (divisor) assert.notEqual(divisor.numerator, 0n);
      }
      assert.ok(equals(valueAt(rows.at(-1).right, [0n, 1n]), solution));
    }
  }
});

test('les cinq profils, les bornes par rôle et les formes de solution se combinent', () => {
  for (const calculationProfile of profiles) {
    const draw = createLinearEquationGenerator({ equationTypes: types, calculationProfile, allowedSolutions: [2] });
    const random = seeded(8744);
    for (let i = 0; i < 140; i++) assertUnique(draw.drawData(random));
  }
  const generator = createLinearEquationGenerator({ equationTypes: 'affine', calculationProfile: 'written-hard',
    allowedSolutions: [5, -3, 0, '1,5', '-2,75', '2/3', '-5/7'], allowNegativeCoefficients: true,
    allowDecimalSolution: true, allowNonTerminatingFractionSolution: true, allowFractionalCoefficients: true });
  const random = seeded(17);
  const solutions = new Set(Array.from({ length: 250 }, () => generator.drawData(random).solution));
  assert.deepEqual(solutions, new Set(['5', '-3', '0', '3/2', '-11/4', '2/3', '-5/7']));
  const ordered = createLinearEquationGenerator({ allowedSolutions: [3], shuffleMembers: true, shuffleTerms: true });
  const drawAt = p => { const draws = [0, 0, 0, p, p, 0]; return ordered.drawData(() => draws.shift()); };
  const changed = drawAt(0), plain = drawAt(.99);
  assert.deepEqual(plain.left, [...changed.right].reverse());
  assert.deepEqual(plain.right, changed.left);
  assert.equal(plain.solution, changed.solution);
});

test('les configurations impossibles échouent à la préparation et les solutions équivalentes sont exactes', () => {
  for (const options of [{ equationTypes: 'unknown' }, { allowedVariables: ['xx'] }, { allowedSolutions: ['2/3'] },
    { allowZeroSolution: false, allowedSolutions: [0] }, { allowNegativeSolution: false, allowedSolutions: [-2] },
    { equationTypes: 'both-sides', coefficientRange: [2, 2] }, { equationTypes: 'factored', factorRange: [1, 1] },
    { equationTypes: 'scaling', coefficientRange: [15, 20], calculationProfile: 'mental' },
    { equationTypes: 'translation', allowedSolutions: ['2/3'], allowNonTerminatingFractionSolution: true }
  ]) assert.throws(() => createLinearEquationGenerator(options), RangeError);
  const options = { allowedVariables: ['y'], allowedSolutions: ['5/4'], allowDecimalSolution: true };
  const valid = (q, userInput) => q.answerRule.validate({ userInput, validAnswers: q.answers }).valid;
  const question = createLinearEquationGenerator(options)(() => 0);
  for (const input of ['5/4', 'y=5/4', '5/4=y', '1,25', 'y = 1,25', '10/8', String.raw`y=\dfrac{5}{4}`]) assert.equal(valid(question, input), true, input);
  for (const input of ['x=5/4', 'y=y=5/4', '1+1/4', '1.2499', '5/0']) assert.equal(valid(question, input), false, input);
  const irreducible = createLinearEquationGenerator({ ...options, requireIrreducible: true })(() => 0);
  assert.ok(valid(irreducible, '5/4=y'));
  assert.equal(valid(irreducible, '10/8'), false);
  assert.equal(valid(irreducible, '1,25'), false);
  const third = createLinearEquationGenerator({ equationTypes: 'scaling', allowedSolutions: ['2/3'],
    allowNonTerminatingFractionSolution: true })(() => 0);
  assert.equal(valid(third, '0,6667'), false);
  assert.ok(valid(third, '4/6'));
});

test('10 000 tirages de la configuration DNB commune', t => {
  const model = customDnbQuestionGenerators.find(model => model.id === 'dnb.linear-equation');
  const random = seeded(2026);
  const count = { types: {}, profiles: {}, signs: {}, kinds: {} };
  for (let draw = 0; draw < 10000; draw++) {
    const question = model.generate(random);
    const data = question.sourceData;
    assertUnique(data);
    assert.ok([...data.left, ...data.right].every(term => /^-?\d+$/.test(term.value)));
    assert.equal(new Set(question.qcmOptions.map(option => option.value)).size, 4);
    const value = asPair(data.solution)[0];
    for (const [table, key] of [[count.types, data.equationType], [count.profiles, data.calculationProfile],
      [count.signs, value === 0n ? 'nul' : value < 0n ? 'négatif' : 'positif'], [count.kinds, data.solutionKind]]) {
      table[key] = (table[key] ?? 0) + 1;
    }
  }
  assert.deepEqual(Object.keys(count.types).sort(), types.slice(0, 3).sort());
  assert.ok(count.types.affine > 4700 && count.types.affine < 5300);
  assert.ok(count.types.translation > 2200 && count.types.translation < 2800);
  assert.ok(count.profiles.mental > 4700 && count.profiles.mental < 5300);
  assert.equal(Object.keys(count.signs).length, 3);
  assert.equal(Object.keys(count.kinds).length, 3);
  t.diagnostic(JSON.stringify(count));
});
