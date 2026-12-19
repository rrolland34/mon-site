import { compareRational, rational } from '../../core/rationalArithmetic.js';
import { linearValueKey } from '../../core/linearEquationArithmetic.js';
import { affineFactorFromRoot, solveAffineProduct } from '../../core/zeroProductArithmetic.js';
import { getCalculationPreset } from './calculationProfiles.js';
import { pick } from './generatedQuestion.js';
import { absoluteValue, inRange, linearCalculationPresets, rangeOf, readValue, solutionKind,
  unique, vocabulary, withinMagnitude } from './linearEquationDomains.js';
import { prepareZeroProductFamily } from './zeroProductEquationIndex.js';
import { renderZeroProductQuestion } from './zeroProductEquationPresentation.js';

const one = rational(1n);
const kinds = ['integer', 'decimal', 'non-terminating'];
const families = {
  'two-simple': { roles: ['simple', 'simple'] },
  'one-affine': { roles: ['affine', 'simple'] },
  'two-affines': { roles: ['affine', 'affine'] },
  'factor-x': { roles: ['x', 'affine'], roles3: ['x', 'scaled', 'any'] },
  'factor-ax': { roles: ['ax', 'affine'], roles3: ['ax', 'scaled', 'any'] },
  proportional: { roles: ['any', 'any'], common: true, distinct: true },
  square: { roles: ['any', 'any'], common: true, square: true }
};

function factorDomains(root, implicitAllowed, explicit) {
  const zero = !root.numerator;
  const implicit = implicitAllowed ? [affineFactorFromRoot(one, root)] : [];
  return {
    x: zero ? implicit : [],
    ax: zero ? explicit : [],
    simple: zero ? [] : implicit,
    affine: zero ? [] : explicit,
    scaled: explicit,
    any: [...implicit, ...explicit]
  };
}

function familyOptions(equationTypes, familyWeights, count) {
  const types = [...new Set(Array.isArray(equationTypes) ? equationTypes : [equationTypes])];
  if (!types.length || !types.every(type => Object.hasOwn(families, type))) throw new RangeError('equationTypes : famille inconnue.');
  if (familyWeights !== undefined && (!familyWeights || Object.keys(familyWeights).length !== types.length ||
    !types.every(type => Object.hasOwn(familyWeights, type) && Number.isSafeInteger(familyWeights[type]) && familyWeights[type] > 0) ||
    !Number.isSafeInteger(types.reduce((sum, type) => sum + familyWeights[type], 0)))) {
    throw new RangeError('familyWeights : un poids entier positif par famille sélectionnée est attendu.');
  }
  return types.map(type => {
    const family = families[type];
    if (family.square && count !== 2) throw new RangeError('Le carré représente exactement deux facteurs mathématiques.');
    return { ...family, type, count, weight: familyWeights?.[type] ?? 1,
      roles: count === 2 ? family.roles : family.roles3 ?? [...family.roles, 'any'] };
  });
}

export function createZeroProductEquationGenerator({
  equationTypes = 'two-simple', familyWeights, factorCount = 2, solutionCount, coefficientRange, constantRange,
  solutionRange, allowedSolutions, requiredSolutionKinds = [], allowedVariables = ['x'],
  allowNegativeCoefficients = false, allowDecimalCoefficients = false, allowFractionalCoefficients = false,
  allowNegativeSolution = true, allowZeroSolution = true, allowIntegerSolution = true, allowDecimalSolution = false,
  allowNonTerminatingFractionSolution = false, allowRepeatedRoot = true, shuffleFactors = false, shuffleTerms = false,
  requireIrreducible = false, calculationProfile = 'written-easy', correctionStyle = 'detailed'
} = {}) {
  const preset = getCalculationPreset(linearCalculationPresets, calculationProfile);
  if (![2, 3].includes(factorCount)) throw new RangeError('factorCount : deux ou trois facteurs sont disponibles.');
  if (solutionCount !== undefined && (!Number.isInteger(solutionCount) || solutionCount < 1 || solutionCount > factorCount)) {
    throw new RangeError('solutionCount : choisir de 1 à factorCount solutions distinctes.');
  }
  if (!['detailed', 'concise'].includes(correctionStyle)) throw new RangeError('correctionStyle : choisir detailed ou concise.');
  if (!Array.isArray(allowedVariables) || !allowedVariables.length ||
      !allowedVariables.every(letter => typeof letter === 'string' && /^[a-z]$/.test(letter))) {
    throw new RangeError('allowedVariables : choisir des lettres minuscules de a à z.');
  }
  const variables = [...new Set(allowedVariables)];
  for (const flag of [allowNegativeCoefficients, allowDecimalCoefficients, allowFractionalCoefficients,
    allowNegativeSolution, allowZeroSolution, allowIntegerSolution, allowDecimalSolution, allowNonTerminatingFractionSolution,
    allowRepeatedRoot, shuffleFactors, shuffleTerms, requireIrreducible]) {
    if (typeof flag !== 'boolean') throw new RangeError('Les options allow…, shuffle… et requireIrreducible sont booléennes.');
  }
  const enabled = kinds.filter((_, i) => [allowIntegerSolution, allowDecimalSolution, allowNonTerminatingFractionSolution][i]);
  if (!Array.isArray(requiredSolutionKinds) || !requiredSolutionKinds.every(kind => enabled.includes(kind))) {
    throw new RangeError('requiredSolutionKinds : choisir parmi les natures de solutions autorisées.');
  }
  const choices = familyOptions(equationTypes, familyWeights, factorCount);
  const coefficientBounds = rangeOf(coefficientRange, [1, preset.coefficient], 'coefficientRange', true);
  const constantBounds = rangeOf(constantRange, [0, preset.constant], 'constantRange', true);
  const solutionBounds = rangeOf(solutionRange, [-preset.solution, preset.solution], 'solutionRange');
  const decimalScale = 10n ** BigInt(preset.decimals);
  const admissible = (value, cap, bounds) => (allowNegativeCoefficients || value.numerator >= 0n) &&
    withinMagnitude(value, cap, preset.denominator) && inRange(absoluteValue(value), bounds) &&
    (value.denominator === 1n || allowFractionalCoefficients || (allowDecimalCoefficients && decimalScale % value.denominator === 0n));
  const slopes = vocabulary(preset.coefficient, coefficientBounds, allowNegativeCoefficients)
    .filter(value => value.numerator && compareRational(value, one) && admissible(value, preset.coefficient, coefficientBounds));
  const division = BigInt(Math.floor(preset.division * 2 / factorCount));
  const fits = ({ slope, constant }) => admissible(constant, preset.constant, constantBounds) &&
    absoluteValue(constant).numerator * slope.denominator <= division &&
    absoluteValue(slope).numerator * constant.denominator <= division;

  const validSolution = value => (value.numerator || allowZeroSolution) && (value.numerator >= 0n || allowNegativeSolution) &&
    withinMagnitude(value, preset.solution, preset.solutionDenominator) && inRange(value, solutionBounds) && enabled.includes(solutionKind(value));
  if (allowedSolutions !== undefined && (!Array.isArray(allowedSolutions) || !allowedSolutions.length)) {
    throw new RangeError('allowedSolutions : liste non vide attendue.');
  }
  const solutions = allowedSolutions === undefined
    ? vocabulary(preset.solution, solutionBounds, allowNegativeSolution).filter(validSolution)
    : unique(allowedSolutions.map(raw => readValue(raw, 'allowedSolutions')));
  if (!solutions.length || !solutions.every(validSolution)) throw new RangeError('Solutions incompatibles avec les bornes, le profil ou les formes autorisées.');
  const roots = solutions.map(value => ({
    kind: solutionKind(value),
    factors: factorDomains(value, fits(affineFactorFromRoot(one, value)),
      slopes.map(slope => affineFactorFromRoot(slope, value)).filter(fits))
  }));
  const reachable = new Set();
  let weight = 0;
  for (const family of choices) {
    family.end = weight += family.weight;
    family.catalogues = prepareZeroProductFamily(family, roots, solutionCount, allowRepeatedRoot, requiredSolutionKinds);
    if (!family.catalogues.length) throw new RangeError(`Aucun produit admissible pour la famille ${family.type} et le profil ${calculationProfile}.`);
    for (const catalogue of family.catalogues) for (const root of catalogue.used) reachable.add(root);
  }
  if (allowedSolutions && roots.some(root => !reachable.has(root))) {
    throw new RangeError('Une solution imposée ne figure dans aucun produit admissible.');
  }
  function draw(random) {
    const rank = Math.floor(random() * weight);
    const family = choices.find(entry => rank < entry.end);
    const factors = pick(family.catalogues, random).draw(random, pick).map(factor => ({
      ...factor, reversed: false
    }));
    if (shuffleFactors && !family.square) for (let i = factors.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [factors[i], factors[j]] = [factors[j], factors[i]];
    }
    if (shuffleTerms) {
      if (family.square) factors[0].reversed = factors[1].reversed = Boolean(factors[0].constant.numerator && random() < 0.5);
      else for (const factor of factors) factor.reversed = Boolean(factor.constant.numerator && random() < 0.5);
    }
    return { factors, ...solveAffineProduct(factors), variable: pick(variables, random),
      equationType: family.type, calculationProfile, displayedFactorCount: family.square ? 1 : factorCount };
  }
  function serialize(data) {
    const { factors, roots, solutions, ...properties } = data;
    return { ...properties, factors: factors.map(({ slope, constant, reversed }) =>
      ({ slope: linearValueKey(slope), constant: linearValueKey(constant), reversed })),
      roots: roots.map(linearValueKey), solutions: solutions.map(linearValueKey), solutionKinds: solutions.map(solutionKind) };
  }
  const options = { correctionStyle, requireIrreducible, decimals: allowDecimalCoefficients ? preset.decimals : 0 };
  return Object.assign(random => {
    const data = draw(random);
    return renderZeroProductQuestion(random, data, options, serialize(data));
  }, { drawData: random => serialize(draw(random)) });
}
