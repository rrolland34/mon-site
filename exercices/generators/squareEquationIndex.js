import { rational, addRational, multiplyRational, reduceRational } from '../../core/rationalArithmetic.js';
import * as S from '../../core/quadraticSurdArithmetic.js';
import { absoluteValue, inRange, rangeOf, readValue, unique, vocabulary, solutionKind, withinMagnitude } from './linearEquationDomains.js';
import { pick } from './generatedQuestion.js';

const one = rational(1n), zero = rational(0n);
const families = ['simple','scaled','shifted','translated','affine','general'].map(s => s+'-square');
const categories = ['perfect-square','square-free','simplifiable','rational-square','rational-surd','zero','negative'];

function selection(raw, weights, names) {
  const keys = raw === 'all' ? names : [...new Set([raw].flat())];
  if (!keys.length || keys.some(k => !names.includes(k)) || (weights !== undefined &&
    (!weights || Object.keys(weights).length !== keys.length || keys.some(k => !Number.isSafeInteger(weights[k]) || weights[k]<=0)
    || !Number.isSafeInteger(keys.reduce((n,k) => n+weights[k],0))))) throw new RangeError('Sélection ou pondérations incompatibles.');
  return keys;
}
function weighted(keys, weights, random) {
  if (!weights) return pick(keys,random);
  let rank = random()*keys.reduce((n,k) => n+weights[k],0);
  return keys.find(k => (rank -= weights[k]) < 0);
}

// Deux produits indépendants par k. On ne conserve que les domaines et le
// prédicat. Après 128 essais, un rang uniforme parmi les couples valides.
function pairs(xs,ys,build) {
  const size = xs.length*ys.length;
  const at = i => build(xs[Math.floor(i/ys.length)],ys[i%ys.length]);
  let first = 0;
  while (first<size && !at(first)) first++;
  if (first === size) return null;
  let indices;
  return random => {
    if (size === 1) return at(0);
    for (let i=0;i<128;i++) {
      const value = at(Math.floor(random()*size));
      if (value) return value;
    }
    if (!indices) {
      const ranks = [];
      for (let i=first;i<size;i++) if (at(i)) ranks.push(i);
      indices = Uint32Array.from(ranks);
    }
    return at(pick(indices,random));
  };
}

export function prepareSquares(o,p) {
  const types = selection(o.equationTypes,o.familyWeights,families);
  const cats = selection(o.radicandTypes,o.radicandWeights,categories);
  const cap = p.solution**2;
  const bound = (key,n) => rangeOf(o[key],[0,n],key,true);
  const constants = bound('constantRange',p.constant);
  const allowed = x => x.denominator === 1n || o.allowFractionalCoefficients ||
    (o.allowDecimalCoefficients && 10n**BigInt(p.decimals)%x.denominator === 0n);
  function domain(bounds,n,slope) {
    return vocabulary(n,bounds,o.allowNegativeCoefficients).filter(x =>
      inRange(absoluteValue(x),bounds) && withinMagnitude(x,n,p.denominator) && allowed(x) &&
      (slope ? x.numerator && (o.allowTrivialTerms || x.numerator !== x.denominator) : x.numerator || o.allowTrivialTerms));
  }
  const slopes = domain(bound('coefficientRange',p.coefficient),p.coefficient,true);
  const factors = o.factorRange === undefined ? slopes : domain(bound('factorRange',p.coefficient),p.coefficient,true);
  const offsets = domain(constants,p.constant,false);
  const limits = rangeOf(o.solutionRange,[-p.solution,p.solution],'solutionRange').map(S.fromRational);
  const kinds = ['integer','decimal','non-terminating','irrational'].filter((_,i) =>
    [o.allowIntegerSolutions,o.allowDecimalSolutions,o.allowNonTerminatingFractionSolutions,o.allowIrrationalSolutions][i]);
  if (!Array.isArray(o.requiredSolutionKinds) || o.requiredSolutionKinds.some(k => !kinds.includes(k))) throw new RangeError('Nature de solution incompatible.');
  const max = S.fromRational(rational(BigInt(p.solution)));
  const min = S.negate(max);
  function inner(roots,b,c) {
    if (roots[0]?.v.numerator && !o.allowIrrationalSolutions) return;
    const solutions = roots.map(r => S.solveAffine(b,c,r));
    if (b.numerator<0n) solutions.reverse();
    const solutionKinds = solutions.map(x => x.v.numerator ? 'irrational' : solutionKind(x.u));
    if (solutionKinds.some(k => !kinds.includes(k)) || o.requiredSolutionKinds.some(k => !solutionKinds.includes(k))) return;
    if (solutions.some(x => S.compare(x,limits[0])<0 || S.compare(x,limits[1])>0 ||
      !withinMagnitude(x.u,p.solution,p.solutionDenominator) || !withinMagnitude(x.v,p.solution,p.solutionDenominator) ||
      S.compare(x,max)>0 || S.compare(x,min)<0)) return;
    return { b,c,solutions,solutionKinds };
  }
  function outer(k,a,d) {
    const product = reduceRational(multiplyRational(a,k));
    const e = addRational(product,d);
    if (withinMagnitude(product,cap,p.denominator) && withinMagnitude(e,cap,p.denominator) && allowed(e)) return {a,d,e};
  }
  const bounds = rangeOf(o.radicandRange,[-cap,cap],'radicandRange');
  const list = o.allowedRadicands;
  if (list !== undefined && (!Array.isArray(list) || !list.length || list.length>4096)) throw new RangeError('Liste de radicandes invalide.');
  const values = list ? unique(list.map(x => readValue(x,'allowedRadicands'))) :
    unique([...vocabulary(cap,bounds,o.allowNoSolution), ...['9/16','9/4','4/9','8/9'].map(x => readValue(x,'k'))]);
  const bins = new Map(types.map(type => [type,new Map()]));
  for (const k of values) {
    const n = k.numerator;
    let used = false;
    if (inRange(k,bounds) && withinMagnitude(k,cap,p.denominator) &&
        (n>0n || (n ? o.allowNoSolution : o.allowSingleSolution))) {
      const root = n<0n ? null : S.sqrtRational(k);
      const category = !root ? 'negative' : !n ? 'zero' : k.denominator !== 1n ?
        (root.v.numerator ? 'rational-surd' : 'rational-square') :
        !root.v.numerator ? 'perfect-square' : root.d === n ? 'square-free' : 'simplifiable';
      if (cats.includes(category)) {
        const roots = !root ? [] : n ? [S.negate(root),root] : [root];
        for (const [type,map] of bins) {
          const general = type === 'general-square';
          const outside = pairs(general || ['scaled-square','shifted-square'].includes(type) ? slopes : [one],
            general || type === 'shifted-square' ? offsets : [zero],(a,d) => outer(k,a,d));
          if (!outside) continue;
          const inside = pairs(general || type === 'affine-square' ? factors : [one],
            general || ['translated-square','affine-square'].includes(type) ? offsets : [zero],(b,c) => inner(roots,b,c));
          if (!inside) continue;
          if (!map.has(category)) map.set(category,[]);
          map.get(category).push(random => ({equationType:type,radicandType:category,k,root,...outside(random),...inside(random)}));
          used = true;
        }
      }
    }
    if (list && !used) throw new RangeError('Radicande imposé inaccessible.');
  }
  for (const [type,map] of bins) {
    if (!map.size || (o.radicandTypes !== 'all' && map.size !== cats.length) || (o.radicandWeights && map.size !== cats.length))
      throw new RangeError('Famille ou catégorie incompatible avec les contraintes : '+type);
  }
  return random => {
    const map = bins.get(weighted(types,o.familyWeights,random));
    const cat = weighted(cats.filter(k => map.has(k)),o.radicandWeights,random);
    return pick(map.get(cat),random)(random);
  };
}
