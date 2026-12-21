import * as S from '../../core/quadraticSurdArithmetic.js';
import { rational, invertRational, reduceRational, multiplyRational } from '../../core/rationalArithmetic.js';
import { negateRational } from '../../core/linearEquationArithmetic.js';
import { createSurdSetAnswerRule, surdSetKey } from '../../core/surdSetAnswerRule.js';
import { createGeneratedQuestion, math, fraction } from './generatedQuestion.js';
import { boxedSolutionSet, linearEquationStyles, linearEquationBlock as block, renderLinearNumber as num } from './linearEquationPresentation.js';
import { styles, css, flow, center, initializeResponse } from './zeroProductEquationPresentation.js';

const help = block(center([String.raw`\text{Séparer les solutions}`,String.raw`\text{par un point-virgule.}`]) +
  center([String.raw`\text{Si l'équation n'a pas}`,String.raw`\text{de solution, saisir}`,String.raw`\text{« aucune solution ».}`]));
const one = x => x.numerator === x.denominator;
const signTerm = t => t.startsWith('-') ? t : '+'+t;
const rootTex = t => '\\sqrt{'+t+'}';
export function radicalTex(x) {
  if (!x.v.numerator) return num(x.u);
  const {a,b,m,d} = S.components(x);
  const body = (a ? String(a) : '') + (b<0n ? '-' : a ? '+' : '') +
    (b===1n || b===-1n ? '' : String(b<0n ? -b : b)) + rootTex(d);
  return m===1n ? body : fraction(body,m);
}

function branches(rows,wide) {
  const part = (name,t) => '\\class{dnb-linear-equation-'+name+'}{'+t+'}';
  const cells = rows.map(([l,r]) => css('branch',part('row',part('left',l)+part('equals','=')+part('right',r))));
  const line = css('line zero-product-line-'+rows.length,'\\kern0pt'+cells.join(css('or','\\text{ou}')));
  const layout = wide ? ' zero-product-resolution-wide' : ' zero-product-resolution-'+rows.length;
  return '<span class="dnb-linear-equation zero-product-resolution'+layout+'">'+math(line)+'</span>';
}

export function renderSquareQuestion(random,data,o,sourceData) {
  const {a,b,c,d,e,k,root,variable:x,solutions} = data;
  const n = value => num(value,o.decimals);
  const coeff = v => one(v) ? '' : one(negateRational(v)) ? '-' : n(v);
  const sum = (t,v,reverse=false) => !v.numerator ? t : reverse ? n(v)+signTerm(t) : t+signTerm(n(v));
  const bx = coeff(b)+x;
  const affine = sum(bx,c,o.shuffleTerms && random()<.5);
  const sq = (affine===x ? x : '('+affine+')')+'^2';
  const scaled = coeff(a)+sq;
  const left = sum(scaled,d,o.shuffleTerms && random()<.5);
  const swapped = o.shuffleMembers && random()<.5;
  const equation = swapped ? n(e)+'='+left : left+'='+n(e);
  const prompt = linearEquationStyles+styles+block(center([String.raw`\text{Résoudre l'équation.}`])+center([equation]));
  const direct = prompt + (o.requireSimplifiedRadicals ? block(center(['\\text{Simplifier les radicaux.}'])) : '') +
    (o.requireIrreducible ? block(center(['\\text{Écrire les fractions}', '\\text{sous forme irréductible.}'])) : '');
  const detailed = o.correctionStyle === 'detailed';
  const steps = [];
  function push(html) {
    if (steps.at(-1)?.html !== html) steps.push({html});
  }
  const line = t => push(block(center([t])));
  line(equation);
  if (swapped) line(left+'='+n(e));
  const product = reduceRational(multiplyRational(a,k));
  if (d.numerator) {
    if (detailed) line(scaled+'='+sum(n(e),negateRational(d)));
    line(scaled+'='+n(product));
  }
  if (!one(a)) {
    if (detailed) line(sq+'='+fraction(n(product),n(a)));
    line(sq+'='+n(k));
  }
  const raw = root?.v.numerator && !o.simplifyRadicals;
  const radical = rootTex(n(k));
  const display = new Map();
  if (!root) {
    push(block(center(['\\text{Un carré est toujours}', '\\text{positif ou nul.}'])));
    push(block(center([String.raw`\text{Cette équation n'a pas}`,String.raw`\text{de solution.}`])));
  } else {
    const roots = !k.numerator ? [root] : root.v.numerator ? [S.negate(root),root] : [root,S.negate(root)];
    const wide = [b,c].some(v => v.denominator !== 1n) || (k.denominator !== 1n && affine !== x);
    const split = (lhs,values) => push(branches(values.map(t => [lhs,t]),wide));
    const valueTex = roots.map(r => raw ? (r.v.numerator<0n ? '-' : '')+radical : radicalTex(r));
    if (k.numerator) split(affine,root.v.numerator ? ['-'+radical,radical] : [radical,'-'+radical]);
    split(affine,valueTex);
    const translated = roots.map(r => S.subtract(r,S.fromRational(c)));
    function format(r,divisor) {
      if (!raw) return radicalTex(S.divide(r,S.fromRational(divisor)));
      const v = invertRational(divisor);
      return radicalTex({u:reduceRational(multiplyRational(r.u,v)),
        v:r.v.numerator<0n ? negateRational(v) : v,d:n(k)});
    }
    const moved = translated.map(r => format(r,rational(1n)));
    if (c.numerator) {
      if (detailed) split(bx,valueTex.map(t => sum(t,negateRational(c))));
      split(bx,moved);
    }
    const final = translated.map(r => format(r,b));
    if (!one(b)) {
      if (detailed) split(x,moved.map(t => fraction(t,n(b))));
      split(x,final);
    }
    translated.forEach((r,i) => display.set(S.serialize(S.divide(r,S.fromRational(b))),final[i]));
  }
  function setTex(values) {
    return values.length ? flow(values.map((v,i) => (i ? '' : '\\{') + (display.get(S.serialize(v)) ?? radicalTex(v)) +
      (i===values.length-1 ? '\\}' : ';\\;'))) : '\\varnothing';
  }
  line(boxedSolutionSet(setTex(solutions)));
  const choices = new Map();
  function add(values) {
    const key = surdSetKey(values);
    if (!choices.has(key)) choices.set(key,setTex(values));
  }
  add(solutions);
  for (const v of solutions) add([v]);
  const z = S.fromRational(rational(0n));
  const value = S.fromRational(k);
  if (k.numerator) add([S.negate(value),value].sort(S.compare));
  add([]);
  add([z]);
  if (root) add([S.negate(root),root].slice(0,k.numerator ? 2 : 1));
  for (const i of [1n,-1n,2n]) add([S.fromRational(rational(i))]);
  return createGeneratedQuestion(random,{
    title:'Calcul littéral',subtitle:"Résolution d'une équation",
    questionText:{direct,qcm:prompt},directInputHelp:help,initializeResponse:ctx => initializeResponse(ctx,help),
    inputTools:['sqrt','semicolon'],
    answer:surdSetKey(solutions),answerRule:createSurdSetAnswerRule({variable:x,requireIrreducible:o.requireIrreducible,
      requireSimplifiedRadicals:o.requireSimplifiedRadicals}),
    choices:[...choices.keys()].slice(0,4),formatChoice:key => '<span class="zero-product-choice">'+
      math(key === surdSetKey([]) ? String.raw`\text{Aucune solution}` : choices.get(key))+'</span>',
    correction:steps.map(s => s.html).join(''),correctionMode:'progressive',progressiveCorrection:{kind:'steps',steps},sourceData
  });
}
