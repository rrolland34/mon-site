import { parseAlgebraExpression as parse, astToExactPolynomial as polynomial,
  serializeExactPolynomial, inspectAlgebraAstForm } from './validators/algebraValidator.js';
import { rational, multiplyRational, toExactDecimal } from './rationalArithmetic.js';
import { divideRational, subtractRational, negateRational } from './linearEquationArithmetic.js';

const binary = (type, left, right) => ({ type, left, right });
const product = (a, b, implicit = false) => ({ ...binary('multiply', a, b), implicit });
const minus = operand => ({ type: 'unaryMinus', operand });
const parens = expression => ({ type: 'parentheses', expression });
const square = base => ({ type: 'power', base, exponent: parse('2') });
const additive = n => n.type === 'add' || n.type === 'subtract';
const negative = n => n.type === 'unaryMinus';
const unsigned = n => negative(n) ? n.operand : n;
const unwrap = n => n.type === 'parentheses' ? unwrap(n.expression) : n;
const signature = ast => JSON.stringify(serializeExactPolynomial(polynomial(ast)));
const structure = ast => JSON.stringify(ast, (_, n) => n?.type === 'number' ? ['number', n.lexeme] : n);
const children = ['left', 'right', 'operand', 'expression', 'base', 'exponent'];

function checkSize(root) {
  let count = 0;
  function walk(n, depth) {
    if (++count > 1024 || depth > 120) throw new RangeError('TRANSFORMATION_SIZE');
    for (const key of children) if (n[key]) walk(n[key], depth + 1);
  }
  walk(root, 1);
}

export function verifyAlgebraSteps(steps, { developed = true, reduced = true, irreducible = true } = {}) {
  if (!steps.length || steps.length > 32) throw new RangeError('TRANSFORMATION_STEPS');
  let initial, previous;
  const seen = new Set();
  for (const [i, { ast }] of steps.entries()) {
    checkSize(ast);
    const value = signature(ast);
    initial ??= value;
    if (i && (value !== previous || value !== initial)) throw new Error('NOT_EQUIVALENT_STEP ' + i);
    previous = value;
    const key = structure(ast);
    if (seen.has(key)) throw new Error('TRANSFORMATION_CYCLE');
    seen.add(key);
  }
  const shape = inspectAlgebraAstForm(steps.at(-1).ast);
  for (const [key, required] of Object.entries({ developed, reduced, irreducible })) {
    if (required && !shape[key]) throw new Error('INVALID_FINAL_FORM ' + key);
  }
  return shape;
}

// Termes signés. Un produit reste opaque, même si un facteur est une somme.
function terms(n, invert = false) {
  n = unwrap(n);
  if (negative(n) || n.type === 'unaryPlus') return terms(n.operand, invert !== negative(n));
  if (additive(n)) return [...terms(n.left, invert), ...terms(n.right, invert !== (n.type === 'subtract'))];
  return [invert ? minus(n) : n];
}
export { terms as signedAlgebraTerms };

function sum(items) {
  return items.reduce((a, b) => negative(b) ? binary('subtract', a, b.operand) : binary('add', a, b));
}

function coefficient(q, decimals) {
  if (q.numerator < 0n) return minus(coefficient(negateRational(q), decimals));
  const decimal = toExactDecimal(q, decimals ? 32 : 0);
  if (decimal !== null) return parse(decimal);
  return { ...binary('divide', parse(String(q.numerator)), parse(String(q.denominator))), implicit: false };
}

function withLiteral(c, key) {
  if (!key) return c;
  if (negative(c)) return minus(withLiteral(c.operand, key));
  const literal = parse(key.split('*').map(part => part.replace(/\^1$/, '')).join(''));
  return c.lexeme === '1' ? literal : product(c, literal, true);
}

function monomial(n) {
  const p = polynomial(n);
  if (p.size > 1) throw new Error('EXPECTED_MONOMIAL');
  return p.entries().next().value ?? ['', { numerator: 0n, denominator: 1n }];
}

function calculated(n, decimals) {
  const [key, value] = monomial(n);
  return withLiteral(coefficient(value, decimals), key);
}

export function identityTerms(formula, a, b) {
  const operands = [a,b];
  if (formula === 'conjugates') return {formula, products:[square(a),minus(square(b))], operands};
  const middle = product(product(parse('2'),a),b);
  return {formula, products:[square(a),formula === 'difference' ? minus(middle) : middle,square(b)], operands};
}

function identity(n, left, right) {
  if (left.length !== 2) return;
  const [a, b] = left;
  const magnitude = negative(b) ? b.operand : b;
  if (n.type === 'power') {
    return identityTerms(negative(b) ? 'difference' : 'sum', a, magnitude);
  }
  if (right.length !== 2) return;
  for (const [u, v] of [[a, b], [b, a]]) {
    for (const [s, t] of [right, right.slice().reverse()]) {
      if (structure(u) === structure(s) && structure(negative(v) ? v.operand : minus(v)) === structure(t)) {
        const w = negative(v) ? v.operand : v;
        return identityTerms('conjugates', u, w);
      }
    }
  }
}

function expansion(n, method, decimals) {
  const power = n.type === 'power';
  if (!power && n.type !== 'multiply' && n.type !== 'divide') return;
  const left = terms(power ? n.base : n.left);
  const right = power ? left : n.type === 'divide' ? [n.right] : terms(n.right);
  if (left.length === 1 && right.length === 1) return;
  if (power && unwrap(n.exponent).lexeme !== '2') {
    if (['0', '1'].includes(unwrap(n.exponent).lexeme)) {
      const ast = unwrap(n.exponent).lexeme === '0' ? parse('1') : n.base;
      return { raw: ast, result: ast, kind: 'power' };
    }
    throw new RangeError('UNSUPPORTED_SUM_POWER');
  }
  const rule = method === 'auto' && n.type !== 'divide' && identity(n, left, right);
  if (!rule && left.length * right.length > 64) throw new RangeError('TRANSFORMATION_PRODUCTS');
  const products = rule?.products ?? left.flatMap(a => right.map(b =>
    n.type === 'divide' ? { ...binary('divide', a, b), implicit: false } : product(a, b)));
  const raw = sum(products);
  checkSize(raw);
  return { raw, result: sum(products.map(p => calculated(p, decimals))),
    kind: rule ? 'identity' : left.length > 1 && right.length > 1 ? 'double' : 'single',
    formula: rule?.formula, operands: rule?.operands };
}

// Un passage traite ensemble les branches disjointes les plus profondes.
function expandRound(root, method, decimals) {
  const changes = [];
  function visit(n) {
    const start = changes.length;
    const raw = {}, result = {};
    for (const key of children) {
      if (!n[key] || key === 'exponent') continue;
      const child = visit(n[key]);
      const protect = value => additive(value) && (['multiply', 'divide', 'power', 'unaryMinus', 'unaryPlus'].includes(n.type)
        || (key === 'right' && n.type === 'subtract')) ? parens(value) : value;
      raw[key] = protect(child.raw);
      result[key] = protect(child.result);
    }
    if (changes.length !== start) return { raw: { ...n, ...raw }, result: { ...n, ...result } };
    // Rendre visible le changement de signes à l'intérieur d'un facteur
    // avant de distribuer, même dans la version concise.
    if (n.type === 'parentheses' && additive(n.expression) && hasSignedGroup(n.expression)) {
      const result = parens(sum(terms(n.expression)));
      const change = { kind: 'unbracket', raw: result, result };
      changes.push(change);
      return change;
    }
    const change = expansion(n, method, decimals);
    if (change) changes.push(change);
    return change ?? { raw: n, result: n };
  }
  return { ...visit(root), changes };
}

function degree(key) {
  return key ? key.split('*').reduce((d, part) => d + Number(part.slice(2)), 0) : 0;
}

function reduction(root, decimals, expanded, emit) {
  const flat = terms(root);
  const stripped = sum(flat);
  const grouped = new Map();
  for (const term of flat) {
    const [key, value] = monomial(term);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push({ term, value });
  }
  const groups = [...grouped].sort(([a], [b]) => degree(b) - degree(a));
  const like = groups.filter(([, items]) => items.length > 1);
  const focus = like.flatMap(([, items]) => items.map(({ term }) => unsigned(term)));
  const meaningful = hasSignedGroup(root);
  const unchanged = new Set(termsWithoutGroups(root));
  emit('unbracket', stripped, meaningful, flat.map(unsigned).filter(t => !unchanged.has(t)));
  if (like.length && !expanded) {
    emit('group', sum(groups.flatMap(([, items]) => items.map(i => i.term))), false, focus);
    const highlights = [];
    const combined = groups.map(([key, items]) => {
      if (items.length === 1) return items[0].term;
      const c = parens(sum(items.map(i => coefficient(i.value, decimals))));
      highlights.push(c);
      return withLiteral(c, key);
    });
    emit('coefficients', sum(combined), false, highlights);
  }
  const p = polynomial(root);
  const highlights = [];
  const final = groups.filter(([key]) => p.has(key)).map(([key, items]) => {
    const term = withLiteral(coefficient(p.get(key), decimals), key);
    if (items.length > 1 || structure(term) !== structure(items[0].term)) highlights.push(unsigned(term));
    return term;
  });
  const result = final.length ? sum(final) : parse('0');
  emit('reduce', result, true, final.length ? highlights : [result]);
}

function hasSignedGroup(n) {
  if (n.type === 'parentheses') return additive(unwrap(n)) || hasSignedGroup(n.expression);
  if (n.operand) return hasSignedGroup(n.operand);
  return additive(n) && (hasSignedGroup(n.left) || hasSignedGroup(n.right));
}

function termsWithoutGroups(n) {
  return additive(n) ? [...termsWithoutGroups(n.left), n.right] : [n];
}

export { binary, minus, parens, product, square, additive, unwrap, sum, coefficient,
  withLiteral, structure, signature, checkSize };

export const algebraNodes = Object.freeze({ binary, product, minus, parens, square, additive,
  unwrap, sum, coefficient, withLiteral, structure, checkSize, signature });

export function algebraFocus(input, path = []) {
  const initial = typeof input === 'string' ? parse(input) : input;
  checkSize(initial);
  polynomial(initial);
  const parents = [];
  let current = initial;
  for (const key of path) {
    if (!children.includes(key) || !current[key]) throw new RangeError('INVALID_TRANSFORMATION_PATH');
    parents.push([current, key]);
    current = current[key];
  }
  const replace = ast => parents.reduceRight((child, [parent, slot]) => ({ ...parent, [slot]: child }), ast);
  return { initial, target: current, replace };
}

// a(x+h)² + k, avec h = b/(2a) et k = c - a h².
function canonicalForm(ast) {
  const variables = new Set();
  function inspect(n, constant=false) {
    if (n.type==='variable') {
      if (constant) throw new RangeError('VARIABLE_IN_CONSTANT');
      variables.add(n.name);
    }
    for (const key of children) if (n[key])
      inspect(n[key],constant || key==='exponent' || (n.type==='divide' && key==='right'));
  }
  inspect(ast);
  const p = polynomial(ast), [x] = variables;
  const a = p.get(x+'^2');
  if (variables.size!==1 || !a || [...p.keys()].some(k=>k && k!==x+'^1' && k!==x+'^2'))
    throw new RangeError('EXPECTED_QUADRATIC');
  const h = divideRational(p.get(x+'^1') ?? rational(0n),multiplyRational(rational(2n),a));
  const k = subtractRational(p.get('') ?? rational(0n),multiplyRational(a,multiplyRational(h,h)));
  const base = h.numerator ? parens(sum([parse(x),coefficient(h)])) : parse(x);
  const power = square(base);
  const term = a.numerator===a.denominator ? power :
    a.numerator===-a.denominator ? minus(power) : product(coefficient(a),power,true);
  const result = k.numerator ? sum([term,coefficient(k)]) : term;
  if (signature(result)!==signature(ast)) throw new Error('NOT_EQUIVALENT_CANONICAL_FORM');
  return {result,base};
}

export function transformAlgebra(input, { method = 'auto', path = [], maxSteps = 32 } = {}) {
  if (!['auto', 'distribute', 'complete-square'].includes(method) || !Number.isInteger(maxSteps) || maxSteps < 1 || maxSteps > 32)
    throw new RangeError('TRANSFORMATION_OPTIONS');
  const { target, replace } = algebraFocus(input, path);
  let current = target;
  const decimals = containsDecimal(current);
  const steps = [];
  const seen = new Set();
  function emit(kind, ast, essential, focus = [], changes = []) {
    checkSize(ast);
    const key = structure(ast);
    if (steps.length && key === structure(current)) return;
    if (seen.has(key)) throw new Error('TRANSFORMATION_CYCLE');
    if (steps.length >= maxSteps) throw new RangeError('TRANSFORMATION_STEPS');
    seen.add(key);
    current = ast;
    const whole = replace(ast);
    steps.push({ kind, ast: whole, essential, focus, changes });
  }
  emit('initial', current, true);
  if (method==='complete-square') {
    const {result,base} = canonicalForm(target);
    emit(method,result,true,[base]);
    verifyAlgebraSteps(steps,{developed:false,reduced:false,irreducible:false});
    return steps;
  }
  let expanded = false;
  while (true) {
    const { raw, result, changes } = expandRound(current, method, decimals);
    if (!changes.length) break;
    if (changes.every(c => c.kind === 'unbracket')) {
      emit('unbracket', result, true, changes.map(c => c.result), changes);
      continue;
    }
    expanded = true;
    emit('expand', raw, false, changes.flatMap(c => c.operands ?? [c.raw]), changes);
    emit('products', result, true, changes.map(c => c.result), changes);
    steps.at(-1).essential = true;
  }
  reduction(current, decimals, expanded, emit);
  steps.at(-1).essential = true;
  verifyAlgebraSteps(steps, path.length ? { developed: false, reduced: false, irreducible: false } : {});
  // Un facteur extérieur nul pourrait masquer une erreur locale.
  if (path.length) verifyAlgebraSteps(steps.map(({ ast }) => ({
    ast: path.reduce((node, slot) => node[slot], ast)
  })));
  return steps;
}

function containsDecimal(n) {
  return n.type === 'number' ? /[.,]/.test(n.lexeme) : children.some(k => n[k] && containsDecimal(n[k]));
}
