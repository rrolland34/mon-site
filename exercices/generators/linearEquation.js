import { normalizeAnswer } from '../../core/answerParser.js';
import { readProofRational } from '../../core/proofRational.js';
import { compareRational, rational, reduceRational } from '../../core/rationalArithmetic.js';
import { negateRational, linearValueKey } from '../../core/linearEquationArithmetic.js';
import { getCalculationPreset } from './calculationProfiles.js';
import { pick } from './generatedQuestion.js';
import { renderLinearQuestion } from './linearEquationPresentation.js';
import { prepareLinearFamily, withinMagnitude } from './linearEquationIndex.js';

const one = rational(1n);

// Valeurs libres, valeurs dérivées, taille des calculs et complexité des quotients.
const presets = {
  mental: { coefficient: 6, factor: 4, offset: 9, constant: 36, product: 36, reduced: 48, denominator: 12, division: 72, solution: 10, solutionDenominator: 6, decimals: 1 },
  'written-easy': { coefficient: 9, factor: 5, offset: 12, constant: 60, product: 60, reduced: 90, denominator: 24, division: 144, solution: 15, solutionDenominator: 9, decimals: 2 },
  'written-intermediate': { coefficient: 12, factor: 6, offset: 15, constant: 100, product: 100, reduced: 150, denominator: 48, division: 360, solution: 20, solutionDenominator: 12, decimals: 2 },
  'written-hard': { coefficient: 16, factor: 7, offset: 18, constant: 160, product: 160, reduced: 240, denominator: 100, division: 900, solution: 30, solutionDenominator: 18, decimals: 2 },
  calculator: { coefficient: 20, factor: 8, offset: 20, constant: 250, product: 240, reduced: 400, denominator: 200, division: 2000, solution: 40, solutionDenominator: 25, decimals: 2 }
};

const term = (degree, value) => ({ degree, value });
const variableTerm = value => term(1, value);
const constantTerm = value => term(0, value);
const affine = (a, b) => [variableTerm(a), constantTerm(b)];
const group = (factor, a, b) => ({ factor, terms: affine(a, b) });

const families = {
  translation: { outside: true, left: ({ outside }) => affine(one, outside) },
  scaling: { slope: 'scale', left: ({ leftSlope }) => [variableTerm(leftSlope)] },
  affine: { slope: 'scale', outside: true, left: ({ leftSlope, outside }) => affine(leftSlope, outside) },
  'both-sides': { slope: 'coefficient', outside: true, rightSlope: true,
    left: ({ leftSlope, outside }) => affine(leftSlope, outside) },
  factored: { factored: true, inside: true, left: ({ factor, inside }) => [group(factor, one, inside)] },
  'factored-both-sides': { factored: true, inside: true, rightSlope: true,
    left: ({ factor, inside }) => [group(factor, one, inside)] },
  'distributed-both-sides': { factored: true, slope: 'coefficient', inside: true, outside: true, rightSlope: true,
    left: ({ factor, leftSlope, inside, outside }) => [group(factor, leftSlope, inside), constantTerm(outside)] }
};

function readValue(raw, name) {
  const text = normalizeAnswer(raw);
  const value = /^-?\d+(?:\.\d+|\/-?\d+)?$/.test(text) && !String(raw).includes('^') && readProofRational(text);
  if (!value) throw new RangeError(`${name} : une valeur rationnelle exacte est attendue.`);
  return reduceRational(value);
}

function rangeOf(raw, fallback, name, magnitude = false) {
  if (raw === undefined) return fallback.map(value => rational(BigInt(value)));
  if (!Array.isArray(raw) || raw.length !== 2) throw new RangeError(`${name} : deux bornes sont attendues.`);
  const bounds = raw.map(value => readValue(value, name));
  if (compareRational(...bounds) > 0 || (magnitude && bounds[0].numerator < 0n)) {
    throw new RangeError(`${name} : bornes croissantes${magnitude ? ' et positives ou nulles' : ''} attendues.`);
  }
  return bounds;
}

const absoluteValue = value => value.numerator < 0n ? negateRational(value) : value;
const inRange = (value, [min, max]) => compareRational(value, min) >= 0 && compareRational(value, max) <= 0;

function solutionKind(value) {
  if (value.denominator === 1n) return 'integer';
  let rest = value.denominator;
  for (const factor of [2n, 5n]) while (rest % factor === 0n) rest /= factor;
  return rest === 1n ? 'decimal' : 'non-terminating';
}

const fractionalVocabulary = ['1/2', '3/2', '5/2', '7/2', '1/3', '2/3', '4/3', '5/3', '5/7',
  '1/4', '3/4', '5/4', '7/4', '11/4', '1/5', '2/5', '3/5', '1/10', '7/10'];

function unique(values) {
  return [...new Map(values.map(value => [linearValueKey(value), value])).values()];
}

function vocabulary(cap, bounds, signed) {
  const positives = [...Array.from({ length: cap + 1 }, (_, index) => rational(BigInt(index))),
    ...fractionalVocabulary.map(value => readValue(value, 'vocabulaire')), ...bounds.map(absoluteValue)];
  return unique(signed ? [...positives, ...positives.map(negateRational)] : positives);
}

function terminalIntervals([min, max], cap, signed, allowZero) {
  const ceiling = rational(BigInt(cap));
  const upper = compareRational(max, ceiling) > 0 ? ceiling : max;
  if (compareRational(min, upper) > 0) return [];
  if (signed && min.numerator === 0n) return [{ min: negateRational(upper), max: upper, excludeZero: !allowZero }];
  const intervals = [{ min, max: upper, openMin: !allowZero && min.numerator === 0n }];
  if (signed) intervals.push({ min: negateRational(upper), max: negateRational(min) });
  return intervals;
}

const serializeSide = side => side.map(item => item.terms
  ? { factor: linearValueKey(item.factor), terms: serializeSide(item.terms) }
  : { degree: item.degree, value: linearValueKey(item.value) });

export function createLinearEquationGenerator({
  equationTypes = 'affine', coefficientRange, constantRange, factorRange, solutionRange, allowedSolutions,
  allowedVariables = ['x'], allowNegativeCoefficients = false, allowDecimalCoefficients = false,
  allowFractionalCoefficients = false, allowNegativeSolution = true, allowZeroSolution = true,
  allowIntegerSolution = true, allowDecimalSolution = false, allowNonTerminatingFractionSolution = false,
  allowTrivialTerms = false, shuffleMembers = false, shuffleTerms = false, requireIrreducible = false,
  calculationProfile = 'written-easy', correctionStyle = 'detailed'
} = {}) {
  const preset = getCalculationPreset(presets, calculationProfile);
  const types = [...new Set(Array.isArray(equationTypes) ? equationTypes : [equationTypes])];
  if (!types.length || !types.every(type => Object.hasOwn(families, type))) throw new RangeError('equationTypes : famille inconnue.');
  if (!['detailed', 'concise'].includes(correctionStyle)) throw new RangeError('correctionStyle : choisir detailed ou concise.');
  if (!Array.isArray(allowedVariables) || !allowedVariables.length ||
      !allowedVariables.every(letter => typeof letter === 'string' && /^[a-z]$/.test(letter))) {
    throw new RangeError('allowedVariables : choisir des lettres minuscules de a à z.');
  }
  const variables = [...new Set(allowedVariables)];
  for (const flag of [allowNegativeCoefficients, allowDecimalCoefficients, allowFractionalCoefficients,
    allowNegativeSolution, allowZeroSolution, allowIntegerSolution, allowDecimalSolution, allowNonTerminatingFractionSolution,
    allowTrivialTerms, shuffleMembers, shuffleTerms, requireIrreducible]) {
    if (typeof flag !== 'boolean') throw new RangeError('Les options allow…, shuffle… et requireIrreducible sont booléennes.');
  }
  const coefficientBounds = rangeOf(coefficientRange, [1, preset.coefficient], 'coefficientRange', true);
  const factorBounds = rangeOf(factorRange, [1, preset.factor], 'factorRange', true);
  const constantBounds = rangeOf(constantRange, [0, preset.constant], 'constantRange', true);
  const solutionBounds = rangeOf(solutionRange, [-preset.solution, preset.solution], 'solutionRange');
  const decimalScale = 10n ** BigInt(preset.decimals);
  const hasAllowedForm = denominator => denominator === 1n || allowFractionalCoefficients ||
    (allowDecimalCoefficients && decimalScale % denominator === 0n);
  const admissible = (value, cap, bounds) => (allowNegativeCoefficients || value.numerator >= 0n) &&
    withinMagnitude(value, cap, preset.denominator) && inRange(absoluteValue(value), bounds) && hasAllowedForm(value.denominator);
  const domain = (cap, bounds) => vocabulary(cap, bounds, allowNegativeCoefficients).filter(value => admissible(value, cap, bounds));
  const coefficient = domain(preset.coefficient, coefficientBounds).filter(value => value.numerator !== 0n);
  const nontrivial = value => allowTrivialTerms || compareRational(value, one) !== 0;
  const domains = { coefficient, scale: coefficient.filter(nontrivial),
    factor: domain(preset.factor, factorBounds).filter(value => value.numerator !== 0n && nontrivial(value)),
    offset: domain(preset.offset, constantBounds).filter(value => allowTrivialTerms || value.numerator !== 0n) };
  const enabledKinds = { integer: allowIntegerSolution, decimal: allowDecimalSolution, 'non-terminating': allowNonTerminatingFractionSolution };
  const validSolution = value => (value.numerator !== 0n || allowZeroSolution) && (value.numerator >= 0n || allowNegativeSolution) &&
    withinMagnitude(value, preset.solution, preset.solutionDenominator) && inRange(value, solutionBounds) && enabledKinds[solutionKind(value)];
  if (allowedSolutions !== undefined && (!Array.isArray(allowedSolutions) || !allowedSolutions.length)) {
    throw new RangeError('allowedSolutions : liste non vide attendue.');
  }
  const solutions = allowedSolutions === undefined
    ? vocabulary(preset.solution, solutionBounds, allowNegativeSolution).filter(validSolution)
    : unique(allowedSolutions.map(raw => readValue(raw, 'allowedSolutions')));
  if (!solutions.length || !solutions.every(validSolution)) throw new RangeError('Solutions incompatibles avec les bornes, le profil ou les formes autorisées.');
  const catalogues = types.map(type => {
    const family = families[type];
    const catalogue = prepareLinearFamily(family, solutions, domains, {
      intervals: terminalIntervals(constantBounds, preset.constant, allowNegativeCoefficients, !family.rightSlope || allowTrivialTerms),
      allowsDenominator: denominator => denominator <= BigInt(preset.denominator) && hasAllowedForm(denominator)
    }, preset);
    if (!catalogue.length) throw new RangeError(`Aucune équation admissible pour la famille ${type} et le profil ${calculationProfile}.`);
    return catalogue;
  });
  if (allowedSolutions && solutions.some(solution => !catalogues.some(catalogue => catalogue.some(entry => entry.solution === solution)))) {
    throw new RangeError('Une solution imposée ne donne aucune équation admissible.');
  }

  function draw(random) {
    const index = Math.floor(random() * types.length);
    const family = families[types[index]];
    const parameters = pick(catalogues[index], random).draw(random);
    const { rightSlope, rightConstant, solution } = parameters;
    const left = family.left(parameters);
    const right = family.rightSlope ? affine(rightSlope, rightConstant) : [constantTerm(rightConstant)];
    const permute = side => shuffleTerms && side.length > 1 && random() < 0.5 ? [...side].reverse() : side;
    const reorder = side => permute(side.map(item => item.terms && shuffleTerms ? { ...item, terms: permute(item.terms) } : item));
    const leftDraw = reorder(left), rightDraw = reorder(right);
    const swapped = shuffleMembers && random() < 0.5;
    return { left: leftDraw, right: rightDraw, solution, variable: pick(variables, random), swapped, type: types[index] };
  }

  function serialize({ left, right, solution, variable, swapped, type }) {
    return { left: serializeSide(swapped ? right : left), right: serializeSide(swapped ? left : right),
      solution: linearValueKey(solution), variable, swapped, equationType: type, calculationProfile, solutionKind: solutionKind(solution) };
  }
  const options = { correctionStyle, requireIrreducible, allowDecimalCoefficients, decimalPlaces: preset.decimals };
  return Object.assign(random => {
    const data = draw(random);
    return renderLinearQuestion(random, data, options, serialize(data));
  }, { drawData: random => serialize(draw(random)),
    countConstructions(type, rawSolution) {
      const solution = readValue(rawSolution, 'solution');
      return catalogues[types.indexOf(type)]?.find(entry => compareRational(entry.solution, solution) === 0)?.count() ?? 0;
    } });
}
