import test from 'node:test';
import assert from 'node:assert/strict';
import {solveEquation,verifyEquationStep} from '../core/polynomialEquation.js';
import {transformAlgebra,signature,structure} from '../core/algebraTransformations.js';
import {parseAlgebraExpression as parse} from '../core/validators/algebraValidator.js';
import {solutionSetKey,createSolutionSetAnswerRule} from '../core/solutionSet.js';
import {equationPresentation} from '../exercices/polynomialEquationPresentation.js';
import {sourceIssues,sourceManifest} from './helpers/mathJaxConformity.mjs';
import {cases,settings} from './fixtures/canonicalEquation.mjs';

const solve = (a,b='0',options={})=>solveEquation(a,b,{...settings,...options});
function verify(path) {
  let previous = path.analysis.initial;
  for (const step of path.trace) {
    assert.equal(structure(previous),structure(step.before));
    assert.ok(verifyEquationStep(step));
    previous = step.after;
  }
  if (path.auxiliary) verify(path.auxiliary);
  for (const child of path.branches ?? path.returns ?? []) verify(child);
}
function check(result,key) {
  assert.equal(result.status,'solved',result.code);
  assert.equal(solutionSetKey(result.solutions),key);
  verify(result);
}
function refuse(result,status,code) {
  assert.equal(result.status,status);
  if (code) assert.equal(result.code,code);
  assert.ok(!('solutions' in result));
  assert.throws(()=>equationPresentation(result));
}
for (const [i,[a,b,key]] of cases.entries()) test('2G.3 '+String.fromCharCode(65+i)+' — '+a,()=>{
  const result = solve(a,b);
  if (key==='limit') return refuse(result,key,'NESTED_RADICAL_LIMIT');
  if (key==='unsupported') return refuse(result,key,'NO_ROUTE');
  check(result,key);
  const validate = userInput=>createSolutionSetAnswerRule().validate({validAnswers:[key],userInput});
  assert.equal(validate(key).status,'correct');
  for (const correctionStyle of ['concise','detailed']) {
    const view = equationPresentation(result,{correctionStyle});
    const {steps} = view.progressiveCorrection;
    assert.equal(view.correction,steps.map(s=>s.html).join(''));
    assert.equal(steps.filter(s=>s.html.includes('\\boxed{S=')).length,1);
    assert.equal(steps.at(-1).kind,'solution');
    for (const s of steps) assert.deepEqual(sourceIssues(sourceManifest(s.html)),[]);
    if (result.auxiliary) {
      assert.match(view.correction,/X\\geqslant 0/);
      assert.equal(steps.filter(s=>s.kind==='reject').length,result.rejected.length);
      assert.equal(steps.filter(s=>s.kind==='returnEquation').length,result.returns.length);
    }
  }
});

test('forme autonome et sous-expression, coefficients réduits, domaine',()=>{
  const method = 'complete-square';
  for (const [source,expected] of [
    ['-1/2x²+3/2x-1','-(1/2)(x-3/2)²+1/8'],
    ['-x²+4x-4','-(x-2)²'],['0,5t²+0,25t','1/2(t+1/4)²-1/32'],
    ['x²+2','x²+2'],['(x+2)(x-4)','(x-1)²-9']
  ]) {
    const steps = transformAlgebra(source,{method});
    const ast = steps.at(-1).ast;
    const reference = parse(expected);
    assert.equal(signature(ast),signature(reference));
    if (source.startsWith('-1/2')) {
      assert.equal(ast.left.left.type,'unaryMinus');
      assert.equal(structure(ast.left.right),structure(parse('(x-3/2)²')));
    } else assert.equal(structure(ast),structure(reference));
    assert.equal(signature(ast),signature(steps[0].ast));
    assert.equal(transformAlgebra(ast,{method}).length,1);
  }
  assert.equal(transformAlgebra('0*(x²+2x)',{method,path:['right']}).length,2);
  for (const s of ['x²-x²','x²+y-y','x²+0*(1/0)','x²/(x-x+1)','x³'])
    assert.throws(()=>transformAlgebra(s,{method}));
  assert.throws(()=>transformAlgebra('x²+x',{method,maxSteps:1}),/STEPS/);
});

test('méthodes indépendantes, comparaison, couleurs et rappels',()=>{
  const a = 'x²+3x-4', z = '(x-1)('+a+')';
  for (const strategy of ['auto','direct','factorization','both']) {
    refuse(solveEquation(z,'0',{resolutionStrategy:strategy}),'unsupported');
    refuse(solve(z,'0',{resolutionStrategy:strategy,completeSquare:false}),'unsupported');
  }
  check(solve(z),'-4 ; 1');
  check(solve('x^4-5x²+4','0',{resolutionStrategy:'direct',maxNodes:4}),cases[12][2]);
  const mixed = solve('(x²+2x-1)(x²-2)');
  check(mixed,'-1-sqrt(2) ; -sqrt(2) ; -1+sqrt(2) ; sqrt(2)');
  const independent = solve('x^4-4x²+4','0',{completeSquare:false});
  check(independent,'-sqrt(2) ; sqrt(2)');
  assert.ok(!independent.auxiliary.trace.some(t=>t.kind==='complete-square'));
  const both = solve(a,'0',{resolutionStrategy:'both'});
  assert.equal(both.methods.length,2);
  for (const m of both.methods) check(m,'-4 ; 1');
  refuse(solve(a,'0',{resolutionStrategy:'factorization',rules:[]}),'unsupported');
  refuse(solve(cases[12][0],'0',{biquadratic:false}),'unsupported');
  refuse(solve(cases[12][0],'0',{completeSquare:false,resolutionStrategy:'direct'}),'unsupported');
  check(solve('x^4-4','0',{completeSquare:false,resolutionStrategy:'direct'}),'-sqrt(2) ; sqrt(2)');
  for (const flag of ['completeSquare','biquadratic']) refuse(solve(a,'0',{[flag]:1}),'invalid');
  const plain = equationPresentation(solve(a),{highlightTransformations:false,showIdentityFormula:false});
  assert.doesNotMatch(plain.correction,/algebra-step-focus/);
  assert.ok(!plain.progressiveCorrection.steps.some(s=>['formula','roots'].includes(s.kind)));
});

test('simplification, transposition, limites cumulées et diagnostics',()=>{
  check(solve('x²+2x','x²+6'),'3');
  check(solve('x²+1','x²+2'),'∅');
  check(solve('-1/2x²+3/2x-1'),'1 ; 2');
  check(solve('(x+1)(x+2)','4x+2'),'0 ; 1');
  assert.equal(solve('(x+1)²','2').trace.length,0);
  assert.equal(solve(...cases[11].slice(0,2)).trace[0].kind,'cancel');
  check(solve('(t+1)^128+t^4+4','(t+1)^128+5t²'),cases[12][2]);
  assert.equal(solve('t^4+4','5t²').auxiliary.analysis.variable,'u');
  assert.equal(solve(cases[22][0]).rejected.length,2);
  for (const term of ['1/0','1/x','(x-x)^0']) refuse(solve(term+'+x²+3x',term+'+4'),'invalid');
  check(solve('x²+2x-99999999'),'-10001 ; 9999');
  refuse(solve('x²+2x-100000000'),'limit','Radicande hors domaine.');
  refuse(solve('(x-1)(x^4-4x²+2)'),'limit','NESTED_RADICAL_LIMIT');
  for (const options of [{maxDepth:0},{maxNodes:3}])
    refuse(solve(cases[12][0],'0',options),'limit','RESOLUTION_BUDGET');
  const rule = createSolutionSetAnswerRule();
  const validate = userInput=>rule.validate({validAnswers:[cases[12][2]],userInput});
  assert.equal(validate('2;1;-1;-2').status,'correct');
  assert.equal(validate('1;4').status,'incorrect');
  const incident = validate('1'.repeat(1025));
  assert.equal(incident.status,'indeterminate');
  assert.equal(incident.diagnostic.code,'SOLUTION_LENGTH_LIMIT');
});

test('campagnes indépendantes par centres et écarts prescrits',()=>{
  for (let h=-5;h<=5;h++) for (const a of [-3,1,2]) {
    const p = a+'x²+('+(-2*a*h)+')x+';
    for (const d of [0,1,3]) check(solve(p+'('+a*(h*h-d*d)+')'),d ? [h-d,h+d].join(' ; ') : String(h));
    check(solve(p+'('+a*(h*h+1)+')'),'∅');
    const center = h ? String(h) : '';
    check(solve(p+'('+a*(h*h-2)+')'),center+'-sqrt(2) ; '+center+(h?'+':'')+'sqrt(2)');
  }
  const roots = new Map([[-3,[]],[-1,[]],[0,[0]],[1,[-1,1]],[4,[-2,2]],[9,[-3,3]]]);
  for (const [u,r] of roots) for (const [v,s] of roots) if (u<=v) {
    const expected = [...new Set([...r,...s])].sort((a,b)=>a-b).join(' ; ') || '∅';
    check(solve('x^4-('+(u+v)+')x²+('+u*v+')','0',{resolutionStrategy:'direct'}),expected);
  }
});
test('import sans tirage',async()=>{
  const random = Math.random;
  try {
    Math.random = ()=>assert.fail('tirage');
    await import('../core/algebraTransformations.js?canonical');
    await import('../core/polynomialEquation.js?canonical');
    await import('../exercices/polynomialEquationPresentation.js?canonical');
  } finally { Math.random = random; }
});
