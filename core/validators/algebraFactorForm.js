import { parseAlgebraExpression as parse, astToExactPolynomial as polynomial,
  parseMonomialKey, createMonomialKey, checkedCoefficient, algebraFailure, unresolved } from './algebraValidator.js';
import { factorAlgebra, factorRules, checkFactorOptions, polynomialContent,
  polynomialFactorRatio } from '../algebraFactorization.js';
import { product } from '../algebraTransformations.js';
import { compareRational, rational, invertRational, multiplyRational, reduceRational } from '../rationalArithmetic.js';

const flags = ['requireFactorized', 'requireNonTrivialFactorization', 'requireMaximalNumericFactor',
  'requireMaximalLiteralFactor', 'requireFullyFactorized', 'requireLinearFactors', 'requirePositiveNumericFactor'];
const one = rational(1n);
const abs = q => q.numerator < 0n ? rational(-q.numerator, q.denominator) : q;
const unit = q => abs(q).numerator === q.denominator;
const times = (a, b) => checkedCoefficient(reduceRational(multiplyRational(a, b)));
const degree = p => Math.max(0, ...Array.from(p.keys(), key =>
  Object.values(parseMonomialKey(key)).reduce((a, b) => a + b, 0)));

function configure(options) {
  const { minNonConstantFactors: min, maxNonConstantFactors: max, requiredCommonFactor: required,
    factorSearch, requireFullyFactorized: full } = options;
  const needsProduct = flags.some(key => options[key]) || required !== undefined;
  const invalid = () => { throw new RangeError('INVALID_FACTORIZATION_REQUIREMENTS'); };
  if (flags.some(key => options[key] !== undefined && typeof options[key] !== 'boolean') ||
      [min, max].some(n => n !== undefined && (!Number.isSafeInteger(n) || n < 0)) ||
      min > max || (needsProduct && max === 0)) invalid();
  if (factorSearch !== undefined) {
    if (!full || !factorSearch || typeof factorSearch !== 'object' || Array.isArray(factorSearch) ||
        Object.keys(factorSearch).some(k => !['rules', 'maxWork', 'maxResults'].includes(k))) invalid();
    const { rules = factorRules } = factorSearch;
    if (!Array.isArray(rules) || !rules.length || Array.from(rules).some(r => !r)) invalid();
    checkFactorOptions(factorSearch);
  }
  let target;
  if (required !== undefined) {
    if (typeof required !== 'string') invalid();
    target = polynomial(parse(required));
    if (!target.size || (!degree(target) && unit(target.get('')))) invalid();
  }
  return needsProduct || min !== undefined || max !== undefined ? { needsProduct, target } : null;
}

// Descendre uniquement dans la partie multiplicative. Les sommes restent atomiques.
// Pour un facteur imposé, garder chaque moins unaire lié à son opérande.
// Les autres exigences continuent de regrouper les signes dans le scalaire.
function decompose(ast, p, preserveSigns = false) {
  const factors = [], numbers = [], powers = {};
  let numeric = one, count = 0, visible = false;
  function scale(value, copies) {
    for (let i = 0; i < copies; i++) {
      numeric = times(numeric, value);
      if (preserveSigns) {
        if (compareRational(value, one)) numbers.push(value);
      } else if (!unit(value)) numbers.push(abs(value));
    }
  }
  function visit(n, copies) {
    if (n.type === 'parentheses') return visit(n.expression, copies);
    if (n.type === 'unaryPlus') return visit(n.operand, copies);
    if (!preserveSigns && n.type === 'unaryMinus') {
      visible = true;
      scale(rational(-1n), copies);
      return visit(n.operand, copies);
    }
    if (n.type === 'multiply') {
      visible = true;
      visit(n.left, copies);
      visit(n.right, copies);
      return;
    }
    const value = polynomial(n);
    const total = degree(value);
    if (!total) return scale(value.get(''), copies);
    if (n.type === 'divide') {
      visit(n.left, copies);
      scale(invertRational(polynomial(n.right).get('')), copies);
    } else if (n.type === 'power') {
      const exponent = Number(polynomial(n.exponent).get('').numerator);
      if (exponent >= 2) visible = true;
      visit(n.base, copies * exponent);
    } else {
      factors.push({ ast: n, polynomial: value, degree: total, multiplicity: copies });
      count += copies;
      if (n.type === 'variable') powers[n.name] = (powers[n.name] ?? 0) + copies;
    }
  }
  if (degree(p)) visit(ast, 1);
  return { visible, factors, count, numeric, numbers, powers };
}

export function inspectFactorization(input) {
  const ast = typeof input === 'string' ? parse(input) : input;
  const result = decompose(ast, polynomial(ast));
  const classes = [];
  for (const factor of result.factors) {
    const group = classes.find(c => polynomialFactorRatio(c.polynomial, factor.polynomial));
    if (group) group.multiplicity += factor.multiplicity;
    else classes.push({ ...factor });
  }
  return { ...result, classes };
}

// Recherche bornée d'un sous-produit exact, signe compris.
// La divisibilité du polynôme de la réponse ne suffit jamais.
function extracted({ factors, numbers, numeric }, target) {
  let remaining = 2048;
  function spend() {
    if (--remaining < 0) throw new RangeError('COMMON_FACTOR_LIMIT');
  }
  function scalarMatch(q) {
    if (!compareRational(q, one) || !compareRational(q, numeric)) return true;
    const values = new Map([['1/1', one]]);
    for (const number of numbers) {
      for (const value of [...values.values()]) {
        spend();
        const next = times(value, number);
        if (!compareRational(next, q)) return true;
        values.set(next.numerator + '/' + next.denominator, next);
      }
    }
    return false;
  }
  function search(start, left, ast, depth = 0) {
    if (depth > 128) throw new RangeError('COMMON_FACTOR_LIMIT');
    if (!left) {
      const ratio = polynomialFactorRatio(target, polynomial(ast));
      return ratio && scalarMatch(ratio);
    }
    for (let i = start; i < factors.length; i++) {
      const factor = factors[i];
      let candidate = ast;
      for (let j = 1; j <= factor.multiplicity && j * factor.degree <= left; j++) {
        spend();
        candidate = candidate ? product(candidate, factor.ast) : factor.ast;
        if (search(i + 1, left - j * factor.degree, candidate, depth + 1)) return true;
      }
    }
    return false;
  }
  const total = degree(target);
  if (!total) return scalarMatch(target.get(''));
  // Tester les facteurs isolés avant les combinaisons potentiellement coûteuses.
  for (const factor of factors) {
    if (factor.degree !== total) continue;
    const ratio = polynomialFactorRatio(target, factor.polynomial);
    if (ratio && scalarMatch(ratio)) return true;
  }
  return search(0, total, null);
}

function completion(factors, options) {
  let limited;
  for (const factor of factors) {
    const { status, steps, reason } = factorAlgebra(factor.ast, options);
    if (status === 'limited') limited = reason;
    for (const step of steps) {
      const result = decompose(step.ast, factor.polynomial);
      if (result.count > 1 || (!unit(result.numeric) &&
          !compareRational(abs(result.numeric), polynomialContent(factor.polynomial).numeric))) {
        return 'FACTORIZATION_CAN_CONTINUE';
      }
    }
  }
  return limited ? unresolved('FACTORIZATION_UNDETERMINED', 'search-limit', limited) : null;
}

function diagnose(ast, p, options, { needsProduct, target }) {
  const shape = decompose(ast, p);
  if (needsProduct && !shape.visible) return 'NOT_FACTORIZED';
  if (options.requireNonTrivialFactorization && shape.count < 2 && unit(shape.numeric)) {
    return 'TRIVIAL_FACTORIZATION';
  }
  if (options.requireMaximalNumericFactor || options.requireMaximalLiteralFactor) {
    const content = polynomialContent(p);
    if (options.requireMaximalNumericFactor && compareRational(abs(shape.numeric), content.numeric)) {
      return 'NOT_MAXIMAL_NUMERIC_FACTOR';
    }
    if (options.requireMaximalLiteralFactor && createMonomialKey(shape.powers) !== createMonomialKey(content.powers)) {
      return 'NOT_MAXIMAL_LITERAL_FACTOR';
    }
  }
  if (options.requirePositiveNumericFactor && shape.numeric.numerator < 0n) return 'NEGATIVE_NUMERIC_FACTOR';
  let pending;
  try {
    if (target && !extracted(decompose(ast, p, true), target)) return 'MISSING_COMMON_FACTOR';
  } catch (error) {
    pending = factorLimit(error);
  }
  if (shape.count < options.minNonConstantFactors || shape.count > options.maxNonConstantFactors) {
    return 'WRONG_FACTOR_COUNT';
  }
  if (options.requireLinearFactors && shape.factors.some(f => f.degree !== 1)) return 'NON_LINEAR_FACTOR';
  const full = options.requireFullyFactorized ? completion(shape.factors, options.factorSearch) : null;
  return full ?? pending ?? null;
}

function factorLimit(error) {
  if (error instanceof RangeError && error.message === 'COMMON_FACTOR_LIMIT') {
    return unresolved('FACTORIZATION_UNDETERMINED', 'factor-selection-limit', error.message);
  }
  const cause = algebraFailure(error);
  if (!cause) throw error;
  return unresolved('FACTORIZATION_UNDETERMINED', 'exact-limit', cause);
}

export function checkFactorForm(ast, p, options) {
  let config;
  try {
    config = configure(options);
  } catch (error) {
    if (!(error instanceof RangeError && ['INVALID_FACTOR_OPTIONS', 'INVALID_FACTORIZATION_REQUIREMENTS'].includes(error.message))) {
      const cause = algebraFailure(error);
      if (cause) return unresolved('FACTORIZATION_UNDETERMINED', 'reference-limit', cause);
    }
    return unresolved('INVALID_FACTORIZATION_REQUIREMENTS', 'configuration');
  }
  if (!config) return null;
  let errorCode;
  try {
    errorCode = diagnose(ast, p, options, config);
  } catch (error) {
    return factorLimit(error);
  }
  if (errorCode?.indeterminate) return errorCode;
  return errorCode ? { valid: false, errorCode } : null;
}
