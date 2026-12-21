import { parseAlgebraExpression as parse, astToExactPolynomial as polynomial,
  algebraFailure } from './validators/algebraValidator.js';
import { unwrap, minus, square, binary, product, coefficient, withLiteral, sum, checkSize, structure,
  signature, transformAlgebra, signedAlgebraTerms } from './algebraTransformations.js';
import { rational, invertRational } from './rationalArithmetic.js';
import { divideRational, solveLinearEquation, negateRational } from './linearEquationArithmetic.js';
import { planAlgebra } from './algebraStrategies.js';
import { factorRules } from './algebraFactorization.js';
import { unionSolutionSets, solutionSetKey } from './solutionSet.js';
import { fromRational, surdSign, sqrtRational, negate, solveAffine as solveSurdAffine } from './quadraticSurdArithmetic.js';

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
  if (kind==='cancel') {
    sides.forEach(s=>domain(before[s]));
    const expected = cancelCommon(before);
    return !!expected && structure(expected.after)===structure(after) &&
      structure(expected.operand)===structure(operand);
  }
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

export function solveEquation(left,right,options) {
  try {
    if (options?.resolutionStrategy !== undefined) return resolveStrategies(left,right,options);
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

const zero = parse('0');
const qZero = rational(0n);
const exponent = n => polynomial(n.exponent).get('')?.numerator ?? 0n;
const isZero = n => !containsVariable(n) && !polynomial(n).size;
const containsVariable = n => n.type==='variable' || children.some(k=>n[k] && containsVariable(n[k]));

// Contrôler même les sous-arbres qui seront éliminés. Confier les gardes
// d'exposant à 2E sur une base unité sauf pour le cas sensible 0^0.
function domain(n) {
  if (n.type==='number') polynomial(n);
  for (const k of children) if (n[k]) domain(n[k]);
  if (n.type==='divide') polynomial({...n,left:parse('1')});
  if (n.type==='power') polynomial(exponent(n) ? {...n,base:parse('1')} : n);
}

function cancelCommon({left,right}) {
  const rest = signedAlgebraTerms(right);
  const keys = rest.map(structure);
  const removed = [], kept = [];
  for (const term of signedAlgebraTerms(left)) {
    const key = structure(term);
    const i = keys.indexOf(key);
    if (i<0) kept.push(term);
    else {
      keys.splice(i,1);
      removed.push(...rest.splice(i,1));
    }
  }
  if (!removed.length) return;
  return {operand:sum(removed),after:{
    left:kept.length ? sum(kept) : zero,right:rest.length ? sum(rest) : zero}};
}

function decomposition(ast) {
  const n = unwrap(ast);
  if (n.type==='multiply') {
    // Ne jamais éliminer un facteur dépendant de l'inconnue.
    const factors = [n.left,n.right].filter(f=>containsVariable(f) || !polynomial(f).size);
    if (factors.length) return {kind:factors.length===2 ? 'product' : 'scale',factors};
  }
  if (n.type==='power' && exponent(n)>0n) return {kind:'powerZero',factors:[n.base]};
  if (n.operand || n.type==='divide') return {kind:'scale',factors:[n.operand ?? n.left]};
}

// Chercher a U² + b = 0, U affine. Le quotient et la forme isolée
// sont ensuite contrôlés par les mêmes équivalences que les étapes 2G.1.
function squareData(initial,variable,delta) {
  const key = variable+'^1', quadratic = variable+'^2';
  if (!delta.has(quadratic) || [...delta.keys()].some(k=>k && k!==key && k!==quadratic)) return;
  const bases = [parse(variable)];
  function collect(n) {
    if (n.type==='power' && exponent(n)===2n) bases.push(n.base);
    else for (const k of children) if (n[k]) collect(n[k]);
  }
  if (delta.has(key)) collect(difference(initial));
  for (const base of bases) {
    const p = polynomial(base);
    if (!p.has(key) || p.size>1+Number(p.has(''))) continue;
    const squared = square(base);
    const a = divideRational(delta.get(quadratic),polynomial(squared).get(quadratic));
    const remainder = polynomial(binary('subtract',difference(initial),product(coefficient(a),squared)));
    if ([...remainder.keys()].some(Boolean)) continue;
    return {base,squared,a,b:negateRational(remainder.get('') ?? qZero),
      slope:p.get(key),constant:p.get('') ?? qZero};
  }
}

function solveSquare(initial,data,trace) {
  const {squared,a,b,slope,constant} = data;
  const target = divideRational(b,a);
  const unit = a.numerator===a.denominator;
  const opposite = a.numerator===-a.denominator && trace.some(s=>s.kind==='complete-square');
  const isolated = {left:unit ? squared : opposite ? minus(squared) : product(coefficient(a),squared,true),
    right:coefficient(b)};
  const move = binary('subtract',isolated.left,initial.left);
  if (structure(initial)!==structure(isolated)) trace.push(step(initial,isolated,'add',move,{essential:true}));
  if (!unit) trace.push(step(isolated,{left:squared,right:coefficient(target)},'divide',coefficient(a),{essential:true}));
  if (target.numerator<0n) return {target,roots:[],solutions:{kind:'empty'}};
  const r = sqrtRational(target);
  const roots = target.numerator ? [negate(r),r] : [r];
  const values = roots.map(root=>solveSurdAffine(slope,constant,root));
  return {target,roots,values,solutions:unionSolutionSets({kind:'finite',values})};
}

function guarded(fn) {
  try { return fn(); }
  catch (error) {
    const code = error.message;
    if (error instanceof RangeError && (/^TRANSFORMATION_|^Radicande|LIMIT|TOO_DEEP/.test(code) || algebraFailure(error)))
      return {status:'limit',code};
    if (code==='UNSUPPORTED_SUM_POWER') return {status:'limit',code};
    throw error;
  }
}

// Les seules puissances permises sont 2n, n et 0.
const powerKeys = (x,n) => [x+'^'+(2n*n),x+'^'+n,''];
function powerPattern(delta,x,n) {
  const keys = powerKeys(x,n);
  if (!delta.has(keys[0]) || [...delta.keys()].some(k=>!keys.includes(k))) return;
  return keys.map(k=>delta.get(k) ?? qZero);
}

function buildPolynomial(values,x,n) {
  const keys = powerKeys(x,n);
  return sum(values.flatMap((v,i)=>v.numerator ? [withLiteral(coefficient(v),keys[i])] : []));
}

function resolveStrategies(left,right,{resolutionStrategy,completeSquare=false,biquadratic=false, rules=factorRules,maxDepth=24,maxNodes=128}) {
  if (typeof completeSquare!=='boolean' || typeof biquadratic!=='boolean' || !['direct','factorization','auto','both'].includes(resolutionStrategy) ||
      !Array.isArray(rules) || !rules.every(r=>factorRules.includes(r)) || new Set(rules).size!==rules.length ||
      !Number.isInteger(maxDepth) || maxDepth<0 || maxDepth>24 ||
      !Number.isInteger(maxNodes) || maxNodes<1 || maxNodes>128)
    throw new InvalidEquation('INVALID_RESOLUTION_OPTIONS');
  const variables = new Set();
  function member(source) {
    if (typeof source!=='string') throw new InvalidEquation('EXPECTED_EXPRESSION');
    const ast = parse(source);
    checkSize(ast);
    inspect(ast,variables);
    domain(ast);
    return ast;
  }
  const initial = {left:member(left),right:member(right)};
  if (variables.size>1) throw new InvalidEquation('MULTIPLE_VARIABLES');
  const variable = [...variables][0] ?? 'x';
  function run(strategy) {
    let remaining = maxNodes;
    const active = new Set();
    function visit(eq,depth,forced=false,unknown=variable) {
      if (depth>maxDepth || --remaining<0) return {status:'limit',code:'RESOLUTION_BUDGET'};
      const key = structure(eq);
      if (active.has(key)) return {status:'limit',code:'RESOLUTION_CYCLE'};
      active.add(key);
      const result = guarded(()=>solve(eq,depth,forced,unknown));
      active.delete(key);
      return {...result,analysis:{initial:eq,variable:unknown},strategy};
    }
    function solve(eq,depth,forced,variable) {
      const trace = [];
      const solved = (structure,fields)=>({status:'solved',structure,trace,...fields});
      const unsupported = {status:'unsupported',code:'NO_ROUTE'};
      const cancellation = cancelCommon(eq);
      if (cancellation) trace.push(step(eq,cancellation.after,'cancel',cancellation.operand));
      const current = cancellation?.after ?? eq;
      function split({kind,factors}) {
        const branches = [];
        for (const factor of factors) {
          const result = visit({left:unwrap(factor),right:zero},depth+1,forced && kind==='scale',variable);
          branches.push(result);
          if (result.solutions?.kind==='real') return solved(kind,{branches:[result],solutions:result.solutions});
        }
        const failed = branches.find(b=>b.status==='limit') ?? branches.find(b=>b.status!=='solved');
        if (failed) return {status:failed.status,code:failed.code};
        return solved(kind,{branches,solutions:unionSolutionSets(...branches.map(b=>b.solutions))});
      }
      if (isZero(current.left) && isZero(current.right))
        return forced ? unsupported : solved('identity',{solutions:{kind:'real'}});
      const target = isZero(current.right) ? current.left : isZero(current.left) ? current.right : null;
      if (target && strategy!=='direct') {
        const parts = decomposition(target);
        if (parts) return split(parts);
      }
      const delta = polynomial(difference(current));
      const shape = recognizeEquation({delta,variable});
      if (shape!=='polynomial') {
        if (forced) return unsupported;
        trace.push(...transformMembers(current));
        return solved(shape,{solutions:solveAffine({initial:current,variable},trace)});
      }
      const data = forced ? null : squareData(current,variable,delta);
      function directSquare() {
        let before = current;
        if (data.base.type==='variable' && sides.some(s=>signedAlgebraTerms(current[s])
          .some(t=>t.type==='multiply' && containsVariable(t.left) && containsVariable(t.right)))) {
          trace.push(...transformMembers(current));
          before = trace.at(-1)?.after ?? current;
        }
        return solved('square',{...data,...solveSquare(before,data,trace)});
      }
      if (data && strategy!=='factorization') return directSquare();
      function normalize(values,n) {
        const normal = {left:buildPolynomial(values,variable,n),right:zero};
        if (structure(current)===structure(normal)) return current;
        trace.push(step(current,normal,'subtract',current.right,{essential:true}));
        return normal;
      }
      const quadratic = completeSquare && powerPattern(delta,variable,1n);
      const quartic = biquadratic && powerPattern(delta,variable,2n);
      function canonical() {
        const normal = normalize(quadratic,1n);
        const change = transformAlgebra(normal.left,{method:'complete-square'}).at(-1);
        const after = {left:change.ast,right:zero};
        if (change.kind!=='initial') trace.push(step(normal,after,change.kind,null,{change}));
        return after;
      }
      function substitute() {
        const normal = normalize(quartic,2n);
        // Le lecteur 2E rabat les majuscules. Réserver une autre lettre interne.
        const aux = variable==='t' ? 'u' : 't';
        const left = buildPolynomial(quartic,aux,1n);
        const restored = powerPattern(polynomial(left),aux,1n);
        if (!restored || signature(buildPolynomial(restored,variable,2n))!==signature(normal.left))
          throw new Error('INVALID_SUBSTITUTION');
        const auxiliary = visit({left,right:zero},depth+1,false,aux);
        if (auxiliary.status!=='solved') return {status:auxiliary.status,code:auxiliary.code};
        if (auxiliary.solutions.kind==='real') throw new Error('EXPECTED_NONZERO_QUADRATIC');
        const returns = [], rejected = [];
        for (const value of auxiliary.solutions.values ?? []) {
          if (surdSign(value)<0) { rejected.push(value); continue; }
          if (value.v.numerator) return {status:'limit',code:'NESTED_RADICAL_LIMIT'};
          const branch = visit({left:square(parse(variable)),right:coefficient(value.u)},depth+1,false,variable);
          if (branch.status!=='solved') return {status:branch.status,code:branch.code};
          returns.push(branch);
        }
        return solved('biquadratic',{auxiliary,rejected,returns,
          solutions:unionSolutionSets(...returns.map(b=>b.solutions))});
      }
      if (!forced && quartic) return substitute();
      if (!forced && quadratic && !data) {
        const after = canonical();
        const completed = squareData(after,variable,delta);
        return solved('square',{...completed,...solveSquare(after,completed,trace)});
      }
      if (strategy==='direct') return unsupported;

      let p = isZero(current.right) ? current.left : difference(current);
      let before = current;
      let plan = planAlgebra(p,{rules});
      if (forced && quadratic && plan.status==='none') {
        before = canonical();
        p = before.left;
        plan = planAlgebra(p,{rules});
      }
      if (plan.status==='found') {
        const parts = decomposition(plan.steps.at(-1).ast);
        if (parts) {
          if (p!==before.left) {
            trace.push(step(current,{left:p,right:zero},'subtract',current.right));
            before = trace.at(-1).after;
          }
          for (const change of plan.steps.slice(1)) {
            const after = {left:change.ast,right:zero};
            trace.push(step(before,after,change.kind,null,{change}));
            before = after;
          }
          return split(parts);
        }
      }
      if (data) return directSquare();
      return plan.status==='limited' ? {status:'limit',code:plan.reason} : unsupported;
    }
    return visit(initial,0,strategy==='factorization');
  }
  if (resolutionStrategy!=='both') return run(resolutionStrategy);
  const attempts = ['direct','factorization'].map(run);
  const methods = attempts.filter(m=>m.status==='solved');
  if (!methods.length) return {...(attempts.find(m=>m.status==='limit') ?? attempts[0]),attempts};
  if (methods.length===2 && solutionSetKey(methods[0].solutions)!==solutionSetKey(methods[1].solutions))
    throw new Error('DIVERGENT_METHODS');
  return {...methods[0],strategy:'both',attempts,methods};
}
