import { createGeneratedQuestion, math, pick } from './generatedQuestion.js';
import { addRational, compareRational, invertRational, multiplyRational, rational, readExactDecimal, reduceRational, toExactDecimal } from '../../core/rationalArithmetic.js';
import { getCalculationPreset } from './calculationProfiles.js';
import { remediationMathPresentation } from '../remediationMathPresentation.js';

const negate = value => rational(-value.numerator, value.denominator);
const operations = {
  add: { scratch: '+', tex: '+', verb: 'On ajoute', apply: addRational },
  subtract: { scratch: '-', tex: '-', verb: 'On soustrait', apply: (a, b) => addRational(a, negate(b)) },
  multiply: { scratch: '*', tex: '\\times', verb: 'On multiplie', apply: multiplyRational },
  divide: { scratch: '/', tex: '\\div', verb: 'On divise', apply: (a, b) => multiplyRational(a, invertRational(b)) },
  square: { power: 2, verb: 'On calcule le carré', apply: a => multiplyRational(a, a) },
  cube: { power: 3, verb: 'On calcule le cube', apply: a => multiplyRational(multiplyRational(a, a), a) }
};

function evaluateStep(input, { operation, operand }) {
  return reduceRational(operations[operation].apply(input, operand));
}

export function traceScratchProgram({ initial, steps }) {
  let value = initial;
  return steps.map(step => {
    const input = value;
    value = evaluateStep(input, step);
    return { ...step, input, result: value };
  });
}

function scratchSource({ steps }) {
  const assignments = steps.map(({ operation, operand }, index) => {
    const input = index === 0 ? '(variable)' : '(résultat)';
    const { scratch, power } = operations[operation];
    const product = `(${input} * ${input})`;
    const expression = power === 3 ? `(${product} * ${input})` :
      power === 2 ? product : `(${input} ${scratch} (${toExactDecimal(operand)}))`;
    return `mettre [résultat v] à ${expression}`;
  });
  return [
    'quand @greenFlag est cliqué', 'demander [Choisir un nombre] et attendre',
    'mettre [variable v] à (réponse)', ...assignments, 'dire (regrouper [Le résultat est ] et (résultat))'
  ].join('\n');
}

export function createScratchSquareProductQuestion(random) {
  const start = pick([-2, -3, -4], random);
  const multiplier = pick([-2, -3, -4], random);
  const subtract = pick([2, 3, 4, 5, 6], random);
  const program = {
    initial: readExactDecimal(start),
    steps: [
      { operation: 'square' },
      { operation: 'multiply', operand: readExactDecimal(multiplier) },
      { operation: 'subtract', operand: readExactDecimal(subtract) }
    ]
  };
  const [square, product, result] = traceScratchProgram(program).map(step => Number(step.result.numerator));
  const source = scratchSource(program);
  const blockIds = ['flag', 'ask', 'input', 'square', 'multiply', 'subtract', 'say'];
  const calculateSquare = math(`(${start})^2=${square}`);
  const calculateProduct = math(String.raw`${square}\times(${multiplier})=${product}`);
  const calculateResult = math(`${product}-${subtract}=${result}`);
  const steps = [
    { active: ['ask', 'input'], html: `On choisit ${math(start)}.` },
    { active: ['square'], html: `On calcule le carré ${calculateSquare}.` },
    { active: ['multiply'], html: `On multiplie ${calculateProduct}.` },
    { active: ['subtract'], html: `On soustrait ${calculateResult}.` },
    { active: ['say'], html: `Le lutin affiche ${math(result)}.` }
  ];
  const choices = [...new Set([result, product, product + subtract, (start * multiplier) ** 2 - subtract, square - subtract])].slice(0, 4);
  return createGeneratedQuestion(random, {
    title: 'Algorithmique et programmation', subtitle: 'Programme Scratch',
    questionText: scratchPrompt(start),
    figure: `<div class="dnb-training-scratch"><pre class="blocks">${source}</pre></div>`,
    answer: result, answerRule: { type: 'integer', numberOnly: true },
    choices,
    correction: remediationMathPresentation(`${calculateSquare}, puis ${calculateProduct}.<br>Le lutin affiche ${calculateResult}.`),
    progressiveCorrection: { kind: 'scratch-reasoning', source, blockIds, steps: presentScratchSteps(steps) },
    sourceData: { start, multiplier, subtract, square, product, result }
  });
}

function scratchPrompt(start) {
  return remediationMathPresentation(`Quel résultat le lutin affiche-t-il si on choisit ${math(start)} comme nombre de départ\u00a0?`);
}

function presentScratchSteps(steps) {
  return steps.map(step => ({ ...step, html: remediationMathPresentation(step.html) }));
}

const profiles = {
  mental: { initial: [-5, -4, -3, -2, 2, 3, 4, 5], operands: [-5, -3, -2, 2, 3, 5], bound: 100, maxDecimals: 0 },
  'written-easy': { initial: [-5, -4, -3, -2, 2, 3, 4, 5, 6], operands: [-4, -3, -2, 2, 3, 4, 5, 6], bound: 300, maxDecimals: 0 },
  'written-intermediate': { initial: [-7, -3.5, -2, 2.5, 3, 5, 6, 8], operands: [-5, -3, -2.5, 2, 2.5, 4, 6, 8], bound: 1500, maxDecimals: 2 },
  'written-hard': { initial: [-12.5, -9, -3.5, 2.25, 4, 6.5, 11], operands: [-11, -7, -2.5, 2.5, 4, 8, 12.5], bound: 12000, maxDecimals: 4 },
  calculator: { initial: [-23.75, -16.3, -8.17, 5.34, 17.45, 28.5], operands: [-14.75, -5.31, 2.75, 4, 16, 23.8], bound: 1000000, maxDecimals: 8 }
};

function valuesFrom(specification, maxDecimals) {
  if (Array.isArray(specification)) {
    return [...new Map(specification.map(item => {
      const value = readExactDecimal(item);
      const key = toExactDecimal(value, maxDecimals);
      if (key === null) throw new RangeError('Une valeur Scratch dépasse la précision autorisée.');
      return [key, value];
    })).values()];
  }
  const { min, max, step = 1 } = specification;
  const first = readExactDecimal(min), last = readExactDecimal(max), increment = readExactDecimal(step);
  if (increment.numerator <= 0n || compareRational(first, last) > 0) throw new RangeError('Intervalle Scratch invalide.');
  const values = [];
  for (let value = first; compareRational(value, last) <= 0; value = addRational(value, increment)) {
    if (values.length === 256 || toExactDecimal(value, maxDecimals) === null) {
      throw new RangeError('Intervalle Scratch trop large ou trop précis. Utiliser une liste explicite.');
    }
    values.push(value);
  }
  return values;
}

export function createScratchNumberGenerator({
  calculationProfile = 'written-easy', sequence, allowedOperations, minOperations, maxOperations,
  initial, operands = {}, defaultOperands, maxDecimals, allowNegative = true, allowZero = false,
  allowOne = false, allowMinusOne = false, intermediateNature, finalNature,
  minIntermediate, maxIntermediate, minFinal, maxFinal,
  allowNegativeResult = true, allowZeroResult = true
} = {}) {
  const preset = getCalculationPreset(profiles, calculationProfile);
  maxDecimals ??= preset.maxDecimals;
  allowedOperations ??= sequence ?? ['add', 'subtract', 'multiply', 'square'];
  minOperations ??= sequence?.length ?? 2;
  maxOperations ??= sequence?.length ?? 3;
  intermediateNature ??= maxDecimals ? 'decimal' : 'integer';
  finalNature ??= intermediateNature;
  if (!Number.isInteger(maxDecimals) || maxDecimals < 0 || maxDecimals > 12 ||
      !Number.isInteger(minOperations) || !Number.isInteger(maxOperations) ||
      minOperations < 1 || maxOperations > 8 || minOperations > maxOperations || !allowedOperations.length ||
      allowedOperations.some(operation => !Object.hasOwn(operations, operation)) ||
      Object.keys(operands).some(operation => !Object.hasOwn(operations, operation) || operations[operation].power) ||
      (sequence && (sequence.length < minOperations || sequence.length > maxOperations ||
        sequence.some(operation => !allowedOperations.includes(operation)))) ||
      ![intermediateNature, finalNature].every(nature => ['integer', 'decimal'].includes(nature))) {
    throw new RangeError('Configuration du programme Scratch invalide.');
  }
  const admissibleValue = ({ numerator, denominator }) =>
    (allowNegative || numerator >= 0n) && (allowZero || numerator !== 0n) &&
    (allowOne || numerator !== denominator) && (allowMinusOne || numerator !== -denominator);
  const starts = valuesFrom(initial ?? preset.initial, maxDecimals).filter(admissibleValue);
  const choices = new Map([...new Set(allowedOperations)].map(operation => [
    operation, operations[operation].power ? [{ operation }] :
      valuesFrom(operands[operation] ?? defaultOperands ?? preset.operands, maxDecimals)
        .filter(value => admissibleValue(value) && (operation !== 'divide' || value.numerator !== 0n))
        .map(operand => ({ operation, operand }))
  ]));
  const allSteps = [...choices.values()].flat();
  const bounds = (min, max) => {
    const low = readExactDecimal(min ?? -preset.bound), high = readExactDecimal(max ?? preset.bound);
    if (compareRational(low, high) > 0) throw new RangeError('Bornes de résultats Scratch inversées.');
    return [low, high];
  };
  const intermediateBounds = bounds(minIntermediate, maxIntermediate);
  const finalBounds = bounds(minFinal, maxFinal);
  const fits = (value, [low, high], nature) => compareRational(value, low) >= 0 && compareRational(value, high) <= 0 &&
    (nature === 'integer' ? value.denominator === 1n : toExactDecimal(value, maxDecimals) !== null);
  const possible = new Map();
  const candidates = (value, index, length) => {
    const last = index === length - 1;
    const eligible = sequence ? choices.get(sequence[index]) : allSteps;
    return eligible.map(step => ({ step, result: evaluateStep(value, step) })).filter(({ result }) => last
      ? fits(result, finalBounds, finalNature) && (allowNegativeResult || result.numerator >= 0n) &&
        (allowZeroResult || result.numerator !== 0n)
      : fits(result, intermediateBounds, intermediateNature));
  };
  function canFinish(value, index, length) {
    if (index === length) return true;
    const key = `${length}/${index}/${value.numerator}/${value.denominator}`;
    if (!possible.has(key)) {
      if (possible.size >= 100000) throw new RangeError('Recherche Scratch trop vaste. Réduire les listes ou la longueur.');
      possible.set(key, candidates(value, index, length).some(({ result }) => canFinish(result, index + 1, length)));
    }
    return possible.get(key);
  }
  const lengths = sequence ? [sequence.length] : Array.from({ length: maxOperations - minOperations + 1 }, (_, index) => minOperations + index);
  const configurations = lengths.map(length => ({ length, starts: starts.filter(value => canFinish(value, 0, length)) }))
    .filter(configuration => configuration.starts.length);
  if (!configurations.length) throw new RangeError('Aucun programme Scratch ne satisfait les contraintes.');

  function drawProgram(random) {
    const selected = pick(configurations, random);
    const initial = pick(selected.starts, random);
    const steps = [];
    let value = initial;
    for (let index = 0; index < selected.length; index++) {
      const choice = pick(candidates(value, index, selected.length)
        .filter(({ result }) => canFinish(result, index + 1, selected.length)), random);
      steps.push(choice.step);
      value = choice.result;
    }
    return {
      initial: { ...initial },
      steps: steps.map(({ operation, operand }) => ({ operation, ...(operand ? { operand: { ...operand } } : {}) }))
    };
  }
  const generate = random => renderScratchQuestion(random, drawProgram(random), { finalNature, maxDecimals });
  return Object.assign(generate, { drawProgram });
}

function programDistractors(program, trace, result, { finalNature, maxDecimals }) {
  const choices = [result];
  const add = value => {
    if (value && toExactDecimal(value, finalNature === 'integer' ? 0 : maxDecimals) !== null &&
        choices.every(existing => compareRational(existing, value) !== 0)) choices.push(value);
  };
  const replay = steps => traceScratchProgram({ ...program, steps }).at(-1)?.result ?? program.initial;
  for (const [index, step] of program.steps.entries()) {
    add(replay(program.steps.filter((_, position) => position !== index)));
    if (step.operand) {
      add(replay(program.steps.map((item, position) => position === index ? { ...step, operand: negate(step.operand) } : item)));
    }
    if (operations[step.operation].power) {
      const operand = rational(BigInt(operations[step.operation].power));
      add(replay(program.steps.map((item, position) => position === index ? { operation: 'multiply', operand } : item)));
    }
    if (index + 1 < trace.length) {
      const swapped = [...program.steps];
      [swapped[index], swapped[index + 1]] = [swapped[index + 1], swapped[index]];
      add(replay(swapped));
    }
    if (choices.length >= 4) return choices.slice(0, 4);
  }
  add(negate(result));
  for (const offset of [1n, -1n, 2n, -2n]) add(addRational(result, rational(offset)));
  return choices.slice(0, 4);
}

function renderScratchQuestion(random, program, settings) {
  const trace = traceScratchProgram(program);
  const result = trace.at(-1).result;
  const format = value => toExactDecimal(value).replace('.', '{,}');
  const parenthesized = value => value.numerator < 0n ? `(${format(value)})` : format(value);
  const source = scratchSource(program);
  const blockIds = ['flag', 'ask', 'input', ...trace.map((_, index) => `operation-${index + 1}`), 'say'];
  const steps = presentScratchSteps([
    { active: ['ask', 'input'], html: `On choisit ${math(format(program.initial))}.` },
    ...trace.map(({ operation, operand, input, result }, index) => {
      const { tex, power, verb } = operations[operation];
      const formula = power ? `${parenthesized(input)}^${power}` : `${format(input)}${tex}${parenthesized(operand)}`;
      return { active: [blockIds[index + 3]], html: `${verb} ${math(`${formula}=${format(result)}`)}.` };
    }),
    { active: ['say'], html: `Le lutin affiche ${math(format(result))}.` }
  ]);
  return createGeneratedQuestion(random, {
    title: 'Algorithmique et programmation', subtitle: 'Programme Scratch',
    questionText: scratchPrompt(format(program.initial)),
    figure: `<div class="dnb-training-scratch"><pre class="blocks">${source}</pre></div>`,
    answer: toExactDecimal(result),
    answerRule: { type: settings.finalNature === 'integer' ? 'integer' : 'decimal', numberOnly: true },
    choices: programDistractors(program, trace, result, settings).map(value => toExactDecimal(value)),
    formatChoice: value => math(value.replace('.', '{,}')),
    correction: steps.map(({ html }) => html).join('<br>'),
    progressiveCorrection: { kind: 'scratch-reasoning', source, blockIds, steps },
    sourceData: {
      start: toExactDecimal(program.initial),
      steps: trace.map(({ operation, operand, input, result }) => ({
        operation, ...(operand ? { operand: toExactDecimal(operand) } : {}),
        input: toExactDecimal(input), result: toExactDecimal(result)
      })),
      result: toExactDecimal(result)
    }
  });
}
