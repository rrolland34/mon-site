import test from 'node:test';
import assert from 'node:assert/strict';
import {solveEquation,verifyEquationStep} from '../core/polynomialEquation.js';
import {solutionSetKey,unionSolutionSets} from '../core/solutionSet.js';
import {factorRules} from '../core/algebraFactorization.js';
import {equationPresentation} from '../exercices/polynomialEquationPresentation.js';
import {cases} from './fixtures/recursiveEquation.mjs';
import {sourceIssues,sourceManifest} from './helpers/mathJaxConformity.mjs';

const solve = (a,b='0',resolutionStrategy='auto',options={}) =>
  solveEquation(a,b,{resolutionStrategy,...options});
function check(result,expected) {
  assert.equal(result.status,'solved',result.code);
  assert.equal(solutionSetKey(result.solutions),expected);
  for (const step of result.trace) assert.ok(verifyEquationStep(step),step.kind);
  for (const branch of result.branches ?? []) check(branch,solutionSetKey(branch.solutions));
}
for (const [i,[a,b,key]] of cases.entries()) test('2G.2 '+String.fromCharCode(65+i)+' — '+a,()=>{
  for (const strategy of ['auto','direct','factorization','both']) {
    const result = solve(a,b,strategy);
    const letter = String.fromCharCode(65+i);
    if (!key || (strategy==='direct' && !'CGNPQ'.includes(letter)) ||
        (strategy==='factorization' && 'PQ'.includes(letter))) {
      assert.equal(result.status,'unsupported');
      assert.ok(!('solutions' in result));
      continue;
    }
    check(result,key);
    for (const correctionStyle of ['concise','detailed']) {
      const view = equationPresentation(result,{correctionStyle});
      const {steps} = view.progressiveCorrection;
      assert.equal(view.correction,steps.map(s=>s.html).join(''));
      assert.ok(steps.at(-1).html.includes('\\boxed{S='));
      assert.ok(steps.filter(s=>s.kind==='property').length<=1);
      for (const s of steps) assert.deepEqual(sourceIssues(sourceManifest(s.html)),[]);
    }
  }
});

test('parcours distincts, règles et indisponibilité',()=>{
  const result = solve('9x²-25','0','both');
  assert.deepEqual(result.methods.map(m=>m.structure),['square','product']);
  assert.equal(solve('9x²-25').structure,'square');
  assert.equal(solve('9x²-25','0','factorization',{rules:[]}).status,'unsupported');
  assert.equal(solve('2x²-16','0','factorization').status,'unsupported');
  assert.equal(solve('4x²-12x','0','direct').status,'unsupported');
  assert.equal(solve('2x³-18x','0','factorization').branches[1].structure,'product');
  const single = solve('4x²-12x','0','both',{rules:factorRules.slice(0,1)});
  assert.equal(single.methods.length,1);
  assert.match(equationPresentation(single).correction,/indisponible/);
  assert.equal(solve('x','0','unknown').status,'invalid');
});

test('domaine intégral, identité et budgets partagés',()=>{
  for (const a of ['0*(1/x)','0*(1/0)','(x-x)^0','x^-1','x^x','x^0,5','x+y'])
    assert.equal(solve(a,a).status,'invalid',a);
  check(solve('x^0'),'∅');
  check(solve('(x-3)^128(2x+1)','0,0'),'-1/2 ; 3');
  check(solve('(x+1)^128','(x+1)^128'),'ℝ');
  check(solve('(x+1)^128(x-2)^128'),'-1 ; 2');
  check(solve('(x²+3x-4)(x-x)'),'ℝ');
  for (const options of [{maxNodes:2},{maxDepth:0}]) {
    const result = solve('(x-1)(x+2)','0','auto',options);
    assert.equal(result.status,'limit');
    assert.ok(!('solutions' in result));
  }
  for (const a of ['x^129','x²-100000001']) assert.equal(solve(a).status,'limit');
  const [step] = solve(...cases[16].slice(0,2)).trace;
  assert.equal(verifyEquationStep({...step,after:step.before}),false);
});

test('coefficients et réunion exacte de corps quadratiques distincts',()=>{
  check(solve('-0,5x²+2','0','factorization'),'-2 ; 2');
  check(solve('x²/2-2','0','factorization'),'-2 ; 2');
  check(solve('(2x-1)²','3','direct'),'(1-sqrt(3))/2 ; (1+sqrt(3))/2');
  const sets = ['x²-3','x²-2','x²+1','2x²-4'].map(a=>solve(a).solutions);
  assert.equal(solutionSetKey(unionSolutionSets(...sets)),'-sqrt(3) ; -sqrt(2) ; sqrt(2) ; sqrt(3)');
  assert.equal(unionSolutionSets(...sets,{kind:'real'}).kind,'real');
});

test('campagne déterministe — racines prescrites et polynômes communs',()=>{
  for (let r=-4;r<=4;r++) for (const n of [1,2,7]) for (const common of ['', '(t+1)^32+']) {
    const p = '(t-('+r+'))^'+n+'(2t-1)(t²+1)(t²-2)(t-('+r+'))';
    const values = ['-sqrt(2)','1/2','sqrt(2)'];
    values.splice(r<=-2?0:r<=0?1:r===1?2:3,0,String(r));
    check(solve(common+p,common?'(t+1)^32':'0'),values.join(' ; '));
    check(solve('(t+3)(t-3)',String(r*r-9),'direct'),r ? '-'+Math.abs(r)+' ; '+Math.abs(r) : '0');
  }
});

test('opposés, carré d’une différence et limitation de la seconde méthode',()=>{
  check(solve('(x-1)(x+1)+(1-x)(3x+2)','0','factorization'),'-1/2 ; 1');
  check(solve('4x²-12x+9','0','factorization'),'3/2');
  check(solve('2x^4-18x²','0','factorization'),'-3 ; 0 ; 3');
  const limited = solve('9x²-25','0','both',{maxNodes:1});
  assert.deepEqual(limited.attempts.map(m=>m.status),['solved','limit']);
  check(limited,'-5/3 ; 5/3');
  assert.equal(solve('(x-1)(x²-100000001)').status,'limit');
  check(solve('(x²-100000001)(x-x)'),'ℝ');
  const view = equationPresentation(solve('9x²-25','0','both'),{
    highlightTransformations:false,showIdentityFormula:false});
  assert.doesNotMatch(view.correction,/algebra-step-focus/);
  assert.equal(view.progressiveCorrection.steps.filter(s=>s.kind==='method').length,2);
  assert.ok(!view.progressiveCorrection.steps.some(s=>s.kind==='formula'));
});

test('import isolé sans tirage',async()=>{
  const random = Math.random;
  try {
    Math.random = ()=>assert.fail('tirage à l’import');
    await import('../core/polynomialEquation.js?isolation');
    await import('../exercices/polynomialEquationPresentation.js?isolation');
  } finally { Math.random = random; }
});
