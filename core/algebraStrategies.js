import { identityTerms, algebraFocus, signedAlgebraTerms as terms, sum, product, square, minus, parens,
  additive, unwrap, coefficient, withLiteral, structure, signature, transformAlgebra,
  verifyAlgebraSteps } from './algebraTransformations.js';
import { factorAlgebra, factorRules, checkFactorOptions } from './algebraFactorization.js';
import { checkFactorForm } from './validators/algebraFactorForm.js';
import { astToExactPolynomial as poly, parseAlgebraExpression as parse,
  parseMonomialKey, inspectAlgebraAstForm } from './validators/algebraValidator.js';

const group = n => additive(n) ? parens(n) : n;
const join = (a,b) => product(group(a), group(b), true);
const neg = n => n.type === 'unaryMinus';
const opposite = n => neg(n) ? n.operand : minus(n);
const degree = key => Object.values(parseMonomialKey(key)).reduce((a,b) => a+b, 0);
function reduced(n) {
  const values = [...poly(n)].sort(([a],[b]) => degree(b)-degree(a));
  return values.length ? sum(values.map(([k,v]) => withLiteral(coefficient(v,false), k))) : parse('0');
}
const step = (kind, ast, essential = false, data = {}) => ({ kind, ast, essential, ...data });
function compact(a,b) {
  if (signature(a) === signature(b)) return square(group(a));
  if (poly(b).has('') && poly(b).size === 1) [a,b] = [b,a];
  if (neg(a)) return join(parens(a),b);
  return a.lexeme === '1' ? b : join(a,b);
}

// Les objets marqués sont les produits explicites, jamais des fragments TeX.
function extraction(match, nested, positive) {
  let { factor, quotient, rests, ratios, sources, groups } = match;
  const rows = [], notes = [];
  if (nested && !positive && match.kind === 'numeric' && neg(terms(quotient)[0])) {
    factor = minus(factor);
    quotient = reduced(minus(quotient));
  }
  if (nested && !groups) return [step('extract', join(factor, quotient), true)];
  if (groups) {
    ratios.forEach((k,i) => {
      if (k.numerator === k.denominator) return;
      const right = k.numerator === -k.denominator ? minus(group(factor)) :
        join(coefficient(k,false),factor);
      if (signature(sources[i]) !== signature(right)) throw Error('INVALID_FACTOR_RATIO');
      if (!additive(groups[i]) || !neg(terms(groups[i])[0])) notes.push([sources[i],right]);
    });
    if (groups.some(n => additive(unwrap(n)) && n.type !== 'parentheses')) {
      const grouped = groups.map(n => additive(n) && neg(terms(n)[0])
        ? minus(parens(sum(terms(n,true)))) : group(n));
      rows.push(step('regroup',sum(grouped),true));
    }
    rests = rests.map(n => n.type === 'multiply' && neg(n.left) && n.left.operand.lexeme === '1'
      ? opposite(n.right) : n);
  } else rests = terms(quotient);
  const products = rests.map(n => product(group(factor),group(neg(n) ? n.operand : n)));
  rows.push(step('reveal',sum(products.map((p,i) => neg(rests[i]) ? minus(p) : p)),false,{products,notes}));
  const inside = sum(rests.map(n => neg(n) ? minus(group(n.operand)) : group(n)));
  const out = product(group(factor),parens(inside));
  rows.push(step('extract',out,false,{products:[out], brackets:rests.some(n => additive(unwrap(neg(n)?n.operand:n))),
    distribution:rests.length === 2 ? (neg(rests[1]) ? '-' : '+') : null}));
  const flat = sum(terms(inside));
  if (rests.some(n => (neg(n)?n.operand:n).type === 'parentheses' || additive(n)))
    rows.push(step('unbracket',join(factor,flat),rests.some(n => neg(n) && additive(unwrap(n.operand)))));
  const b = reduced(inside);
  const first = terms(b)[0];
  const invert = !neg(factor) && additive(b) && neg(first) && first.operand.type === 'variable' && !positive;
  if (invert) rows.push(step('reduce',join(factor,b)));
  rows.push(step('collect',invert ? minus(join(factor,reduced(minus(b)))) : compact(factor,b),true));
  return rows;
}

// Comparer les écritures sans confondre 2 × 2x avec 4x. Le parseur peut
// associer les produits différemment sans changer les signes affichés.
function identityStructure(root) {
  function tokens(node) {
    const n = unwrap(node);
    if (n.type === 'multiply')
      return [...tokens(n.left), n.implicit ? 'implicit' : 'times', ...tokens(n.right)];
    if (n.type === 'power') return [['power',tokens(n.base),tokens(n.exponent)]];
    if (additive(n) || n.type === 'divide') return [[n.type,tokens(n.left),tokens(n.right)]];
    return [structure(n)];
  }
  return JSON.stringify(tokens(root));
}

function localSteps(candidate, nested, positive, identity) {
  const {kind, ast, changes:[{match}]} = candidate;
  if (match.factor && match.quotient && !match.extra) return extraction(match,nested,positive);
  const result = identity === 'conjugates' ? join(ast.left,ast.right) : ast;
  const rows = [];
  if (identity) {
    // Isoler les références colorées des autres facteurs partageant la même base.
    const isolate = node => group(Object.create(Object.getPrototypeOf(node),
      Object.getOwnPropertyDescriptors(node)));
    const {products, operands} = identityTerms(identity,isolate(match.A),isolate(match.B));
    const explicit = sum(products);
    const source = candidate.changes[0].source;
    if (identityStructure(source) !== identityStructure(explicit))
      rows.push(step('recognize-identity',explicit,false,{focus:operands}));
  }
  rows.push(step(kind,result,true,{identity}));
  if (identity === 'conjugates') {
    const a = reduced(ast.left), b = reduced(ast.right);
    if ([match.A,match.B].some(additive)) {
      const flat = join(sum(terms(ast.left)),sum(terms(ast.right)));
      if (structure(flat) !== structure(join(a,b))) rows.push(step('unbracket',flat));
    }
    if (poly(a).size === 1 && poly(b).size === 1) rows.push(step('multiply',product(a,b),true));
    else rows.push(step('collect',compact(a,b),true));
  } else if (identity) rows.push(step('collect',square(group(reduced(ast.base))),true));
  return rows;
}

// Une somme intérieure peut révéler un facteur du reste de la somme.
// Dans un produit on ne visite que les facteurs, sans distribuer.
function* sites(n,path=[],partial=false) {
  if (n.type === 'parentheses') yield* sites(n.expression,[...path,'expression'],partial);
  else if (additive(n)) {
    yield {n,path,partial};
    for (const k of ['left','right']) if (additive(unwrap(n[k])))
      yield* sites(n[k],[...path,k],true);
  } else if (n.type === 'multiply') {
    for (const k of ['left','right']) yield* sites(n[k],[...path,k]);
  } else if (neg(n)) yield* sites(n.operand,[...path,'operand']);
  else if (n.type === 'power') yield* sites(n.base,[...path,'base']);
}

// Remonter le scalaire extrait sans toucher aux autres facteurs.
function reorder(n) {
  const list = [];
  function visit(x) {
    const u = unwrap(x);
    if (u.type === 'multiply') { visit(u.left); visit(u.right); }
    else list.push(u);
  }
  visit(n);
  const numbers = list.filter(x => poly(x).size === 1 && poly(x).has(''));
  if (!numbers.length) return n;
  const rest = list.filter(x => !numbers.includes(x));
  return [reduced(numbers.reduce(join)),...rest].reduce(join);
}

function rank({kind,changes:[{match:m}]},preferred) {
  if (kind === preferred || (preferred && m.kind === preferred)) return -10;
  if (m.extra) return 9;
  if (m.ratios) return m.ratios.some(q => q.denominator !== 1n) ? 2 : 0;
  if (m.kind) return m.kind === 'combined' ? 3 : 4;
  return 1;
}

export function planAlgebra(input, options = {}) {
  const {goal='factor', requirements={}, rules=factorRules, preferred, required,
    maxStates=64, maxSteps=32, maxWork=512, maxResults=16, method='auto'} = options;
  const search = {rules,maxWork,maxResults};
  checkFactorOptions(search);
  if (!['factor','simplify','develop'].includes(goal) ||
      !Number.isInteger(maxStates) || maxStates<1 || maxStates>256 ||
      !Number.isInteger(maxSteps) || maxSteps<1 || maxSteps>32) throw RangeError('INVALID_STRATEGY');
  const {initial} = algebraFocus(input);
  const p = poly(initial), start = [step('initial',initial,true)];
  const factor = goal === 'factor';
  const constraints = {...requirements,requireFactorized:true,
    ...(requirements.requireFullyFactorized ? {factorSearch:search} : {})};
  if (factor && checkFactorForm(initial,p,constraints)?.errorCode === 'INVALID_FACTORIZATION_REQUIREMENTS')
    return {status:'limited',reason:'INVALID_FACTORIZATION_REQUIREMENTS',steps:[]};
  const target = factor && requirements.requiredCommonFactor ? parse(requirements.requiredCommonFactor) : null;
  const requested = target && poly(target);
  const seen = new Set();
  let reason, work=0, probes=0;
  function finish(rows, route) {
    if (rows.length>maxSteps) { reason='TRANSFORMATION_STEPS'; return; }
    if (new Set(rows.map(s=>structure(s.ast))).size !== rows.length) return;
    verifyAlgebraSteps(rows,{developed:!factor,reduced:!factor,irreducible:!factor});
    return {status:'found',steps:rows.map((s,i)=>({...s,strategy:true,final:i===rows.length-1})),route};
  }
  function direct(rows,route) {
    const tail = transformAlgebra(rows.at(-1).ast,{method}).slice(1);
    return finish([...rows,...tail],route);
  }
  function walk(rows,route) {
    const current=rows.at(-1).ast;
    const key=structure(current);
    if (seen.has(key)) return;
    if (++work>maxStates || rows.length>maxSteps) { reason='STRATEGY_LIMIT'; return; }
    seen.add(key);
    if (route.length) {
      if (!factor) return direct(rows,route);
      const failure=checkFactorForm(current,p,constraints);
      if (!failure && (!requirements.requireReduced || inspectAlgebraAstForm(current).reduced))
        return finish(rows,route);
      if (failure?.indeterminate) { reason=failure.errorCode; return; }
    }
    const choices=[];
    for (const site of sites(current)) {
      if (++probes>maxStates*4) { reason='STRATEGY_LIMIT'; break; }
      const result=factorAlgebra(site.n,{...search,alternatives:true,requested});
      if (result.status==='limited') reason=result.reason;
      for (const item of result.steps) {
        const {match}=item.changes[0];
        if (!route.length && required && required!=='factor' && item.kind!==required && match.kind!==required) continue;
        const matches = requested && match.factor && signature(match.factor)===signature(target);
        choices.push({site,item,score:rank(item,preferred)+(site.partial?1:0)-(matches?6:0)});
      }
    }
    for (const {site:{path,partial},item} of choices.sort((a,b)=>a.score-b.score)) {
      if (work>maxStates) break;
      const outer = path.at(-1)==='expression' && path.at(-2)!=='base' ? path.slice(0,-1) : path;
      const {replace}=algebraFocus(current,outer);
      const nested=path.length>0 && !partial;
      const local=localSteps(item,nested,requirements.requirePositiveNumericFactor,
        rules.find(rule=>rule.id===item.kind).identity);
      const next=[...rows];
      // Pour une extraction du contenu, rendre visible une réduction préalable.
      if (item.changes[0].match.kind && !nested && !partial &&
          terms(current).length !== poly(current).size) {
        const simple = reduced(current);
        if (structure(simple)!==key) next.push(step('reduce',simple,true));
      }
      function append(s) {
        if (structure(s.ast)!==structure(next.at(-1).ast)) next.push(s);
      }
      for (const s of local) {
        let ast=replace(outer.length ? group(s.ast) : s.ast);
        if (nested && outer.length===1 && outer[0]==='right' && current.type==='multiply' && neg(s.ast.left ?? {}))
          ast=product(current.left,product(parens(s.ast.left),s.ast.right,true));
        append({...s,ast,changes:item.changes.map(c=>({...c,path}))});
      }
      if (nested) append(step('reorder',reorder(next.at(-1).ast),true));
      if (next.length===rows.length) continue;
      const found=walk(next,[...route,item.kind]);
      if (found) return found;
    }
    if (!route.length && additive(unwrap(current))) {
      const simple=reduced(current);
      if (structure(simple)!==key) return walk([...rows,step('reduce',simple,true)],route);
    }
  }
  try {
    let result;
    if (!factor && (required==='direct' || (!required && (!preferred || preferred==='direct'))))
      result=direct(start,[]);
    else result=walk(start,[]);
    if (!result && !factor && !required) result=direct(start,[]);
    if (result) return result;
  } catch (error) {
    if (!(error instanceof RangeError) || !/LIMIT|TRANSFORMATION_SIZE|TRANSFORMATION_STEPS|TOO_DEEP/.test(error.message)) throw error;
    reason=error.message;
  }
  return {status:reason?'limited':'none',reason,steps:[]};
}
