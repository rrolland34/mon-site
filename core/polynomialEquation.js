import { parseAlgebraExpression as parse, astToExactPolynomial as polynomial,
  algebraFailure } from './validators/algebraValidator.js';
import { binary, product, coefficient, withLiteral, sum, checkSize, structure,
  signature, transformAlgebra, signedAlgebraTerms } from './algebraTransformations.js';
import { rational, invertRational } from './rationalArithmetic.js';
import { solveLinearEquation, negateRational } from './linearEquationArithmetic.js';
import { fromRational } from './quadraticSurdArithmetic.js';

const sides = ['left','right'];
const children = ['left','right','operand','expression','base','exponent'];
const difference = ({left,right}) => binary('subtract',left,right);
const one = rational(1n);

class InvalidEquation extends Error {}

function inspect(node, variables, constant = false) {
  if (node.type === 'variable') {
    if (constant) throw new InvalidEquation('VARIABLE_IN_CONSTANT');
    variables.add(node.name);
  }
  for (const key of children) if (node[key]) {
    inspect(node[key], variables, constant || key === 'exponent' ||
      (node.type === 'divide' && key === 'right'));
  }
}

function read(source, variables, constant = false) {
  if (typeof source !== 'string') throw new InvalidEquation('EXPECTED_EXPRESSION');
  const ast = parse(source);
  checkSize(ast);
  inspect(ast, variables, constant);
  polynomial(ast);
  return ast;
}

export function analyzeEquation(left, right) {
  const variables = new Set();
  const initial = {left:read(left,variables), right:read(right,variables)};
  if (variables.size > 1) throw new InvalidEquation('MULTIPLE_VARIABLES');
  const variable = [...variables][0] ?? 'x';
  const delta = polynomial(difference(initial));
  return {initial,variable,delta};
}

export function recognizeEquation({delta,variable}) {
  if ([...delta.keys()].some(k => k && k !== variable+'^1')) return 'polynomial';
  return delta.has(variable+'^1') ? 'affine' : 'constant';
}

// Une équivalence additive conserve A-B. Le facteur est imposé par l'opération.
function factor(kind, operand) {
  if (!['multiply','divide'].includes(kind)) return one;
  inspect(operand,new Set(),true);
  const value = polynomial(operand).get('');
  if (!value) throw new InvalidEquation('ZERO_FACTOR');
  return kind === 'divide' ? invertRational(value) : value;
}

function apply(kind, ast, operand) {
  if (kind === 'multiply') return product(ast,operand);
  return binary(kind,ast,operand);
}

export function verifyEquationStep({before,after,kind,operand,multiplier}) {
  const variables = new Set();
  for (const side of sides) for (const equation of [before,after]) {
    checkSize(equation[side]);
    inspect(equation[side],variables);
  }
  if (operand) inspect(operand,variables);
  if (variables.size > 1) return false;
  const scale = factor(kind,operand);
  if (multiplier.numerator !== scale.numerator || multiplier.denominator !== scale.denominator) return false;
  const operation = ['add','subtract','multiply','divide'].includes(kind);
  if (!sides.every(side => signature(after[side]) ===
    signature(operation ? apply(kind,before[side],operand) : before[side]))) return false;
  return signature(difference(after)) === signature(product(difference(before),coefficient(scale)));
}

function step(before, after, kind, operand, detail = {}) {
  const result = {before,after,kind,operand,multiplier:factor(kind,operand),...detail};
  if (!verifyEquationStep(result)) throw new Error('NOT_EQUIVALENT_EQUATION');
  return result;
}

export function operateEquation(before, kind, expression) {
  if (!['add','subtract','multiply','divide'].includes(kind)) throw new InvalidEquation('INVALID_OPERATION');
  const variables = new Set();
  for (const side of sides) inspect(before[side],variables);
  const operand = read(expression,variables,['multiply','divide'].includes(kind));
  if (variables.size > 1) throw new InvalidEquation('MULTIPLE_VARIABLES');
  return step(before,{left:apply(kind,before.left,operand),right:apply(kind,before.right,operand)},kind,operand);
}

// Composer des carrés et des produits, sans identité de degré supérieur.
function splitPowers(node) {
  let result = node;
  for (const key of children) if (node[key]) {
    const child = splitPowers(node[key]);
    if (child !== node[key]) result = {...result,[key]:child};
  }
  if (node.type !== 'power') return result;
  checkSize(result);
  if (signedAlgebraTerms(result.base).length < 2) return result;
  const n = Number(polynomial(node.exponent).get('')?.numerator ?? 0n);
  if (n <= 2 && node.exponent.lexeme === String(n)) return result;
  let power = n ? result.base : parse('1');
  for (let i=1;i<n;i++) {
    power = i === 1 ? {...result,exponent:parse('2')} : product(power,result.base);
    checkSize(power);
  }
  return power;
}

export function transformMembers(initial, side = 'both') {
  if (![...sides,'both'].includes(side)) throw new InvalidEquation('INVALID_SIDE');
  const trace = [];
  let current = initial;
  for (const name of sides) {
    if (side !== 'both' && name !== side) continue;
    const ast = splitPowers(current[name]);
    const changes = transformAlgebra(ast).slice(1);
    if (ast !== current[name]) changes.unshift({kind:'power',ast,essential:true,focus:[],changes:[]});
    for (const change of changes) {
      const after = {...current,[name]:change.ast};
      trace.push(step(current,after,change.kind,null,{side:name,change}));
      current = after;
    }
  }
  return trace;
}

function solveAffine({initial,variable}, trace) {
  const key = variable+'^1';
  let current = trace.at(-1)?.after ?? initial;
  function record(next) {
    trace.push(next);
    current = next.after;
  }
  // Annuler les degrés communs, puis déplacer pente droite et constante gauche.
  const l = polynomial(current.left), r = polynomial(current.right);
  const moves = [...r].filter(([k]) => k);
  if (l.has('')) moves.push(['',l.get('')]);
  if (moves.length) {
    const terms = moves.map(([k,v]) => withLiteral(coefficient(negateRational(v)),k));
    const moved = side => sum([current[side],...terms]);
    record(step(current,{left:moved('left'),right:moved('right')},'add',sum(terms),{focus:terms.map(t=>t.operand ?? t)}));
  }
  const terms = side => [...polynomial(current[side])].map(([k,value]) => {
    if (k && k !== key) throw new Error('EXPECTED_AFFINE_MEMBER');
    return {degree:k ? 1 : 0,value};
  });
  const {coefficient:a,constant:b,solution} = solveLinearEquation(terms('left'),terms('right'));
  const normal = {left:a.numerator ? withLiteral(coefficient(a),key) : parse('0'),right:coefficient(b)};
  if (sides.some(s => structure(normal[s]) !== structure(current[s]))) record(step(current,normal,'normalize'));
  if (!solution) return {kind:b.numerator ? 'empty' : 'real'};
  if (a.numerator !== a.denominator) {
    const divisor = coefficient(a);
    record(step(current,{left:binary('divide',current.left,divisor),
      right:binary('divide',current.right,divisor)},'divide',divisor));
    record(step(current,{left:parse(variable),right:coefficient(solution)},'isolate'));
  }
  return {kind:'finite',values:[fromRational(solution)]};
}

export function solveEquation(left,right) {
  try {
    const analysis = analyzeEquation(left,right);
    const structure = recognizeEquation(analysis);
    if (structure === 'polynomial') return {status:'unsupported',analysis,structure};
    const trace = transformMembers(analysis.initial);
    const solutions = solveAffine(analysis,trace);
    return {status:'solved',analysis,structure,trace,solutions};
  } catch (error) {
    const code = error.message;
    if (error instanceof InvalidEquation) return {status:'invalid',code};
    if (/^(TRANSFORMATION_(SIZE|STEPS|PRODUCTS|CYCLE)|UNSUPPORTED_SUM_POWER)$/.test(code))
      return {status:'limit',code};
    return {status:algebraFailure(error) ? 'limit' : 'invalid',code};
  }
}
