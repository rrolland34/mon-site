import test from 'node:test';
import assert from 'node:assert/strict';
import { factorAlgebra as factor, algebraContent, algebraFactorRatio, factorRules }
  from '../core/algebraFactorization.js';
import { transformAlgebra, verifyAlgebraSteps } from '../core/algebraTransformations.js';
import { parseAlgebraExpression as parse, areAlgebraExpressionsSymbolicallyEquivalent as equal }
  from '../core/validators/algebraValidator.js';

const ast = x => typeof x === 'string' ? parse(x) : x;
const same = (a, b) => assert.ok(equal(ast(a), ast(b)), JSON.stringify([a,b]));
const common = 'common-expression', diff = 'difference-of-squares';
function step(input, id, path = [], accept = () => true) {
  const source = ast(input), before = structuredClone(source);
  const { status, steps } = factor(source, { path });
  assert.equal(status, 'found');
  assert.deepEqual(source, before);
  for (const candidate of steps) same(source, candidate.ast);
  const found = steps.find(s => s.kind === id && accept(s.changes[0].match));
  assert.ok(found, id);
  return found;
}
const match = s => s.changes[0].match;
const reduce = (input, ...path) => transformAlgebra(input, { path }).at(-1).ast;

test('contenu positif, minimum par lettre et quotients primitifs', () => {
  for (const [source, numeric, literal, quotient] of [
    ['18x^3y^2-12x^2y^4+30x^4y','6','x^2y','3xy-2y^3+5x^2'],
    ['(2/3)x^2+(4/9)x','2/9','x','3x+2'],
    ['-0.12x^8y+0.18x^5y^4','3/50','x^5y','-2x^3+3y^3'],
    ['9007199254740993x+18014398509481986x^2','9007199254740993','x','1+2x']
  ]) {
    const {parts} = algebraContent(source);
    assert.deepEqual(parts.map(p=>p.kind), ['numeric','literal','combined']);
    same(parts[0].factor,numeric);
    same(parts[1].factor,literal);
    same(parts[2].quotient,quotient);
    same(parts[0].quotient,'('+literal+')('+quotient+')');
    same(parts[1].quotient,'('+numeric+')('+quotient+')');
  }
  for (const [s,k] of [['x-x','zero'],['-7','constant'],['-5x^4','monomial']]) {
    assert.equal(algebraContent(s).kind,k);
    assert.equal(factor(s).status,'none');
  }
  assert.equal(algebraContent('x+y').parts.length,0);
  same(algebraContent('-5x^4').parts.at(-1).quotient,'-1');
  for (const valid of ['6(2x^2-3x)','4(3x^2-4.5x)']) same(valid,'12x^2-18x');
});

test('objets des identités, carrés structurés, permutations et faux positifs', () => {
  for (const [s,a,b,id=diff] of [
    ['4x^2-9','2x','3'], ['9x^4-25y^2','3x^2','5y'],
    ['4x^2+12xy+9y^2','2x','3y','square-of-sum'],
    ['x^4-6x^2+9','x^2','3','square-of-difference'],
    ['(4/9)x^2-25/16','2x/3','5/4'], ['-16+x^4','x^2','4'],
    ['(x+2)^2-(2x-1)^2','x+2','2x-1'],
    ['(x+y)^2+z^2-2z(x+y)','x+y','z','square-of-difference'],
    ['0.25x^2+xy+y^2','x/2','y','square-of-sum']
  ]) {
    const result = step(s,id);
    same(match(result).A,a);
    same(match(result).B,b);
    assert.equal(result.ast.type,id===diff?'multiply':'power');
  }
  for (const s of ['x^2-3','x^2+y^2','x^2+3xy+y^2','x^3-1','x^2-4.000000000000000001'])
    assert.ok(!factor(s).steps.some(s=>s.kind.includes('square')));
});

test('rapports orientés et facteurs composés', () => {
  for (const [a,b,n,d=1n] of [
    ['2x+3','3+2x',1n],['x-3','3-x',-1n],['2x+6','x+3',2n],
    ['x+x+3','2x+3',1n],['x^2-9','(x-3)(x+3)',1n],['x/3+1','2x+6',1n,6n]
  ]) {
    assert.deepEqual(algebraFactorRatio(a,b),{numerator:n,denominator:d});
    const m = match(step('y(('+a+'))+('+b+')z',common));
    same(m.factor,a);
    same(m.quotient,'y+('+d+'/'+n+')z');
  }
  for (const pair of [['0','x'],['0','0'],['x+3','x-3']]) assert.equal(algebraFactorRatio(...pair),null);
  const s = '6x(x+2)+9x^2(x+2)';
  for (const [kind,f,r] of [['literal','x(x+2)','6+9x'],['combined','3x(x+2)','2+3x']]) {
    const m = match(step(s,common,[],m=>m.extra?.kind===kind));
    same(m.factor,f);
    same(m.quotient,r);
  }
  const grouped = match(step('(x+y+z)+(z+x+y)',common));
  same(grouped.quotient,'2');
  const first = step('(x+y)(a+b)z+(b+a)t(y+x)',common);
  step(first.ast,common,['right','expression']);
});

test('reconstruction et coefficients implicites', () => {
  for (const [s,k] of [['4(2x+3)+2x+3',1],['4(2x+3)-2x-3',-1],
    ['-2x-3+4(2x+3)',-1],['2x+3+4(2x+3)',1]]) {
    const m = match(step(s,common));
    same(m.factor,'2x+3');
    same(m.rests[1],String(k));
    same(m.quotient,String(4+k));
  }
  same(match(step('(2x+3)(4x-5)-(6x+7)(2x+3)',common)).quotient,'-2x-12');
});

test('composition et vérification dans le contexte', () => {
  const start = parse('12x^2-27'), first = step(start,'content');
  same(first.ast.left,'3');
  const second = step(first.ast,diff,['right','expression']);
  same(second.focus[0].left,'2x-3');
  verifyAlgebraSteps([{ast:start},first,second],{developed:false,reduced:false,irreducible:false});
  const twice = step(step('x^4-16',diff).ast,diff,['left','expression']);
  same(twice.focus[0].right,'x+2');
  same(twice.ast.right,'x^2+4');
  for (const [s,id,r] of [
    ['x^2-9+(x-3)(2x+5)',diff,'3x+8'],
    ['x^2-9-(3-x)(2x+5)',diff,'3x+8'],
    ['x^2-9+(2x-6)(2x+5)',diff,'5x+13'],
    ['4x^2+12x+9+(2x+3)(x-1)','square-of-sum','3x+2'],
    ['4x^2-12x+9-(2x-3)(x-1)','square-of-difference','x-2']
  ]) {
    const out = step(step(s,id,['left']).ast,common).ast;
    const reduced = reduce(out,'right','expression');
    same(reduced.right,r);
  }
  let out = step('(x+3)^2-x^2',diff).ast;
  out = reduce(reduce(out,'left','expression'),'right','expression');
  same(out.left,'3');
  same(out.right,'2x+3');
  same(reduce(out),'6x+9');
  out = reduce(step('(x+1)(x+2)-(x+1)x',common).ast,'right','expression');
  same(out.right,'2');
  same(reduce(out),'2x+2');
});

test('déclarations locales, limites, sécurité et déterminisme', () => {
  const rule = {id:'custom', *recognize({target}) { yield target; }, build:()=>parse('x(x+1)')};
  assert.equal(factor('x^2+x',{rules:[rule]}).steps[0].kind,'custom');
  assert.throws(()=>factor('0(x+2)',{path:['right'],rules:[rule]}),/NOT_EQUIVALENT/);
  assert.throws(()=>factor('x',{rules:[rule,rule]}),/OPTIONS/);
  assert.equal(factor('x',{rules:[{...rule,build:x=>x}]}).status,'none');
  for (const [s,options] of [['x^129',{}],['x^2-1',{maxWork:1}],['6x^2+9x',{maxResults:1}],
    ['x',{rules:[{...rule,*recognize({target}){while(true) yield target;},build:x=>x}]}]]) {
    assert.equal(factor(s,options).status,'limited');
  }
  assert.deepEqual(factor('x^4-16'),factor('x^4-16',{rules:factorRules}));
  assert.throws(()=>factor('x',{path:['left']}),/PATH/);
});

test('96 graines, produits construits puis développés indépendamment', () => {
  for (let seed=1;seed<=96;seed++) {
    let state=seed;
    const draw = () => 1+((state=(Math.imul(state,1664525)+1013904223)>>>0)>>>16)%19;
    const a=draw(), b=draw(), k=draw(), d=draw(), sign=seed%2?'+':'-';
    const base=a+'x^'+d+sign+b+'y';
    const expanded=a*a+'x^'+2*d+sign+2*a*b+'x^'+d+'y+'+b*b+'y^2';
    const result=step(expanded,sign==='+'?'square-of-sum':'square-of-difference');
    same(result.ast.base,base);
    const p=algebraContent(k*a+'x^'+(d+1)+'y+'+k*(a+1)+'x^'+d+'y^2');
    same(p.parts.at(-1).factor,k+'x^'+d+'y');
    same(p.parts.at(-1).quotient,a+'x+'+(a+1)+'y');
  }
});
