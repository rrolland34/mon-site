import { algebraFocus, signedAlgebraTerms, binary, minus, parens, product, square, additive, unwrap, sum, coefficient,
  withLiteral, structure, signature, checkSize } from './algebraTransformations.js';
import { astToExactPolynomial as polynomial, parseAlgebraExpression as parse,
  createMonomialKey as keyOf, parseMonomialKey as powersOf, positiveIntegerRoot,
  checkedCoefficient, algebraFailure } from './validators/algebraValidator.js';
import { rational as q, gcd, compareRational } from './rationalArithmetic.js';
import { divideRational as divide } from './linearEquationArithmetic.js';

export { content as polynomialContent, ratio as polynomialFactorRatio };
const scalar = value => coefficient(checkedCoefficient(value), false);
const monomial = (value, powers) => withLiteral(scalar(value), keyOf(powers));
const one = value => value.numerator === value.denominator;
const group = node => additive(node) ? parens(node) : node;
const times = (a, b) => product(group(a), group(b));
const nonconstant = p => p.size > 1 || (p.size === 1 && !p.has(''));

function ratio(left, right) {
  if (!left.size || left.size !== right.size) return null;
  let result;
  for (const [key, value] of left) {
    if (!right.has(key)) return null;
    const c = checkedCoefficient(divide(value, right.get(key)));
    if (result && compareRational(c, result)) return null;
    result = c;
  }
  return result;
}

// left = k * right. Zéro est exclu des deux côtés.
export function algebraFactorRatio(left, right) {
  return ratio(polynomial(algebraFocus(left).target), polynomial(algebraFocus(right).target));
}

function content(p) {
  if (!p.size) return null;
  let numerator = 0n, denominator = 1n, powers;
  for (const [key, value] of p) {
    numerator = gcd(numerator, value.numerator);
    denominator *= value.denominator / gcd(denominator, value.denominator);
    checkedCoefficient(q(1n, denominator));
    const current = powersOf(key);
    powers ??= { ...current };
    for (const name of Object.keys(powers)) {
      if (!current[name]) delete powers[name];
      else powers[name] = Math.min(powers[name], current[name]);
    }
  }
  return { numeric: q(numerator, denominator), powers };
}

function* extractions(p) {
  const { numeric, powers } = content(p);
  const literal = !!keyOf(powers);
  if (!one(numeric)) yield { kind: 'numeric', numeric, powers: {} };
  if (literal) yield { kind: 'literal', numeric: q(1n), powers };
  if (literal && !one(numeric)) yield { kind: 'combined', numeric, powers };
}

// Une consigne peut demander un diviseur strict du contenu, signe compris.
function requestedContent(p, requested) {
  if (!requested || requested.size !== 1) return;
  const [[key,numeric]] = requested;
  const powers = powersOf(key), common = content(p);
  if (!numeric.numerator || (!key && (one(numeric) || numeric.numerator === -numeric.denominator)) ||
      Object.keys(powers).some(name => (common.powers[name] ?? 0) < powers[name]) ||
      divide(common.numeric,numeric).denominator !== 1n) return;
  return {numeric,powers,kind:!key ? 'numeric' : one(numeric) ? 'literal' : 'combined'};
}

function extract(p, { numeric, powers }) {
  const terms = [];
  for (const [key, value] of p) {
    const rest = powersOf(key);
    for (const name of Object.keys(powers)) rest[name] -= powers[name];
    terms.push(monomial(divide(value, numeric), rest));
  }
  return { factor: monomial(numeric, powers), quotient: sum(terms) };
}

function verify(source, result) {
  checkSize(result);
  if (signature(source) !== signature(result)) throw new Error('NOT_EQUIVALENT_FACTOR');
}

export function algebraContent(input) {
  const { target } = algebraFocus(input);
  const p = polynomial(target);
  const parts = [];
  if (p.size) for (const spec of extractions(p)) {
    const part = extract(p, spec);
    verify(target, times(part.factor, part.quotient));
    parts.push({ ...spec, ...part });
  }
  const kind = !p.size ? 'zero' : !nonconstant(p) ? 'constant' : p.size === 1 ? 'monomial' : 'polynomial';
  return { kind, content: content(p), parts };
}

function root(node) {
  const n = unwrap(node);
  if (n.type === 'power' && polynomial(n.exponent).get('')?.numerator === 2n) {
    return polynomial(n.base).size ? unwrap(n.base) : null;
  }
  const p = polynomial(n);
  if (p.size !== 1) return null;
  const [[key, value]] = p;
  const a = positiveIntegerRoot(q(value.numerator)), b = positiveIntegerRoot(q(value.denominator));
  if (!a || !b) return null;
  const powers = powersOf(key);
  for (const name of Object.keys(powers)) {
    if (powers[name] % 2) return null;
    powers[name] /= 2;
  }
  return monomial(q(a, b), powers);
}

function* differences({ terms }) {
  if (terms.length !== 2) return;
  for (const [positive, negative] of [terms, [...terms].reverse()]) {
    const A = root(positive);
    const B = negative.type === 'unaryMinus' && root(negative.operand);
    if (A && B) yield { A, B };
  }
}

function binomial({ A, B }, op) {
  return parens(binary(op, group(A), group(B)));
}

function squareRule(id, op) {
  return {
    id, identity: op === 'add' ? 'sum' : 'difference',
    *recognize({ terms }) {
      if (terms.length !== 3) return;
      const roots = terms.map(root);
      for (let i = 0; i < 2; i++) for (let j = i + 1; j < 3; j++) {
        const A = roots[i], B = roots[j], cross = terms[3 - i - j];
        if (!A || !B) continue;
        const twice = times(parse('2'), times(A, B));
        if (signature(cross) === signature(op === 'add' ? twice : minus(twice))) yield { A, B, cross };
      }
    },
    build: match => square(binomial(match, op))
  };
}

// Seuls les deux regroupements de bord s'ajoutent à la somme signée.
function* groupings(target, terms) {
  const n = unwrap(target);
  // Conserver aussi les sommes explicitement parenthésées comme facteurs.
  if (additive(n) && [n.left, n.right].some(child =>
    child.type === 'parentheses' && additive(unwrap(child)))) {
    yield [n.left, n.type === 'subtract' ? minus(n.right) : n.right];
  }
  yield terms;
  if (terms.length > 2) {
    yield [terms[0], sum(terms.slice(1))];
    yield [terms.at(-1), sum(terms.slice(0, -1))];
  }
}

// Chaque coupe conserve le reste du produit, y compris son signe.
function* cuts(node, spend) {
  spend();
  const n = unwrap(node);
  if (n.type === 'unaryMinus') {
    for (const cut of cuts(n.operand, spend)) yield { ...cut, rest: minus(cut.rest) };
    return;
  }
  const p = polynomial(n);
  if (p.size < 2) return;
  if (n.type !== 'multiply' && n.type !== 'power') yield { factor: n, p, rest: parse('1') };
  if (n.type === 'multiply') {
    for (const [part, other] of [[n.left, n.right], [n.right, n.left]]) {
      for (const cut of cuts(part, spend)) {
        yield { ...cut, rest: cut.rest.lexeme === '1' ? other : times(cut.rest, other) };
      }
    }
  }
  if (n.type === 'multiply' && nonconstant(polynomial(n.left)) && nonconstant(polynomial(n.right))) {
    yield { factor: n, p, rest: parse('1') };
  }
  if (n.type === 'power') {
    const exponent = polynomial(n.exponent).get('')?.numerator;
    if (exponent >= 2n) {
      const rest = exponent === 2n ? n.base : { ...n, exponent: scalar(q(exponent - 1n)) };
      yield { factor: unwrap(n.base), p: polynomial(n.base), rest };
    }
  }
}

function* commonCuts(nodes, spend) {
  const rows = nodes.map(n => [...cuts(n, spend)]);
  if (rows.some(row => !row.length)) return;
  for (const first of rows[0]) {
    const ratios = [q(1n)], rests = [first.rest], sources = [first.factor];
    for (const row of rows.slice(1)) {
      for (const cut of row) {
        spend();
        const k = ratio(cut.p, first.p);
        if (!k) continue;
        ratios.push(k);
        sources.push(cut.factor);
        rests.push(one(k) ? cut.rest : cut.rest.lexeme === '1' ? scalar(k) : times(scalar(k), cut.rest));
        break;
      }
    }
    if (rests.length === nodes.length) yield { factor: first.factor, ratios, rests, sources };
  }
}

function* composed({ target, terms, spend, alternatives }) {
  if (terms.length < 2) return;
  function* arrangements() {
    yield* groupings(target, terms);
    if (!alternatives) return;
    for (let i = 1; i < terms.length; i++) {
      spend();
      const others = terms.filter((_, j) => i !== j);
      yield [terms[i], ...others];
      if (terms.length > 2) yield [terms[i], sum(others)];
    }
  }
  for (const groups of arrangements()) {
    for (const match of commonCuts(groups, spend)) {
      const quotient = sum(match.rests);
      const base = { ...match, groups, quotient };
      yield base;
      const p = polynomial(quotient);
      if (p.size < 2) continue;
      for (const spec of extractions(p)) {
        const part = extract(p, spec);
        yield { ...base, extra: spec, factor: times(part.factor, match.factor), quotient: part.quotient };
      }
    }
  }
}

const buildProduct = ({ factor, quotient }) => times(factor, quotient);

export const factorRules = Object.freeze([
  { id: 'content', *recognize({ target, p, requested }) {
    if (p.size < 2 || !additive(unwrap(target))) return;
    const chosen = requestedContent(p,requested);
    if (chosen) yield { ...chosen, ...extract(p,chosen) };
    for (const spec of extractions(p)) yield { ...spec, ...extract(p, spec) };
  }, build: buildProduct },
  { id: 'difference-of-squares', identity: 'conjugates', recognize: differences,
    build: match => times(binomial(match, 'subtract'), binomial(match, 'add')) },
  squareRule('square-of-sum', 'add'),
  squareRule('square-of-difference', 'subtract'),
  { id: 'common-expression', recognize: composed, build: buildProduct }
].map(Object.freeze));

export function checkFactorOptions({ rules = factorRules, maxWork = 512, maxResults = 16 } = {}) {
  if (!Number.isInteger(maxWork) || maxWork < 1 || maxWork > 2048 ||
      !Number.isInteger(maxResults) || maxResults < 1 || maxResults > 32 ||
      !Array.isArray(rules) || rules.length > 32 || new Set(rules.map(r => r.id)).size !== rules.length ||
      rules.some(r => typeof r.id !== 'string' || !r.id || typeof r.recognize !== 'function' ||
        typeof r.build !== 'function')) throw new RangeError('INVALID_FACTOR_OPTIONS');
}

export function factorAlgebra(input, options = {}) {
  const { path = [], rules = factorRules, maxWork = 512, maxResults = 16 } = options;
  checkFactorOptions(options);
  let remaining = maxWork;
  const steps = [];
  function spend() {
    if (--remaining < 0) throw new RangeError('FACTOR_WORK_LIMIT');
  }
  try {
    const { initial, target, replace } = algebraFocus(input, path);
    const p = polynomial(target);
    if (!nonconstant(p)) return { status: 'none', steps };
    const seen = new Set([structure(target)]);
    const context = { target, p, terms: signedAlgebraTerms(target), spend, domain: 'Q',
      alternatives: options.alternatives === true, requested: options.requested };
    for (const rule of rules) {
      spend();
      for (const match of rule.recognize(context)) {
        spend();
        const result = rule.build(match, context);
        verify(target, result);
        const key = structure(result);
        if (seen.has(key)) continue;
        if (steps.length >= maxResults) throw new RangeError('FACTOR_RESULTS_LIMIT');
        const ast = replace(result);
        if (path.length) verify(initial, ast);
        seen.add(key);
        steps.push({ kind: rule.id, ast, essential: true, focus: [result],
          changes: [{ kind: rule.id, source: target, result, match, path: [...path] }] });
      }
    }
    return { status: steps.length ? 'found' : 'none', steps };
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    if (!['FACTOR_WORK_LIMIT', 'FACTOR_RESULTS_LIMIT', 'TRANSFORMATION_SIZE'].includes(error.message)
        && !algebraFailure(error)) throw error;
    return { status: 'limited', reason: error.message, steps };
  }
}
