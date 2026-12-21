import test from 'node:test';
import assert from 'node:assert/strict';
import {checkAnswerSmart} from '../core/correcteur.js';
import {solveEquation,analyzeEquation,operateEquation,verifyEquationStep,transformMembers} from '../core/polynomialEquation.js';
import {solutionSetKey,createSolutionSetAnswerRule} from '../core/solutionSet.js';
import {equationPresentation} from '../exercices/polynomialEquationPresentation.js';
import {sourceIssues,sourceManifest} from './helpers/mathJaxConformity.mjs';
import {examples} from './fixtures/polynomialEquation.mjs';

for (const [i,[a,b,expected]] of examples.entries()) test('2G.1 '+String.fromCharCode(65+i)+' — '+a+' = '+b,()=>{
  const result = solveEquation(a,b);
  if (!expected) {
    assert.equal(result.status,'unsupported');
    assert.ok(!('solutions' in result));
    assert.throws(()=>equationPresentation(result));
    return;
  }
  assert.equal(result.status,'solved');
  assert.equal(solutionSetKey(result.solutions),expected);
  let current = result.analysis.initial;
  for (const step of result.trace) {
    assert.equal(step.before,current);
    assert.ok(verifyEquationStep(step));
    current = step.after;
  }
  for (const correctionStyle of ['concise','detailed']) {
    const {progressiveCorrection:{steps},correction} = equationPresentation(result,{correctionStyle});
    assert.equal(steps.map(s=>s.html).join(''),correction);
    for (const s of steps) assert.deepEqual(sourceIssues(sourceManifest(s.html)),[]);
    const tex = expected === 'ℝ' ? '\\mathbb{R}' : expected === '∅' ? '\\varnothing' : '\\{'+expected+'\\}';
    assert.ok(steps.at(-1).html.includes('\\boxed{S='+tex+'}'));
    assert.equal(steps.some(s=>s.kind==='add'),correctionStyle==='detailed');
  }
});

test('opérations exactes, deux membres, coefficients et falsifications',()=>{
  const {initial} = analyzeEquation('2(x+3)','5-(x-1)');
  for (const kind of ['add','subtract','multiply','divide']) {
    const op = operateEquation(initial,kind,['add','subtract'].includes(kind)?'x²-2':'-3/2');
    assert.ok(verifyEquationStep(op));
    assert.equal(verifyEquationStep({...op,after:{...op.after,left:initial.left}}),false);
    assert.equal(verifyEquationStep({...op,multiplier:{numerator:0n,denominator:1n}}),false);
  }
  for (const side of ['left','right']) {
    const trace = transformMembers(initial,side);
    const other = side==='left'?'right':'left';
    assert.ok(trace.length && trace.every(s=>s.after[other]===initial[other]));
  }
  for (const kind of ['multiply','divide']) for (const operand of ['0','2-2','x','x-x+1'])
    assert.throws(()=>operateEquation(initial,kind,operand));
});

test('domaines, limites et conservation de la forme initiale',()=>{
  for (const a of ['x+y','x/0','x/(x-x+1)','x^-1','0^0','x+','x^x']) assert.equal(solveEquation(a,'1').status,'invalid',a);
  for (const a of ['x^129','1'.repeat(4100),'(x+1)^8']) {
    const result = solveEquation(a,a);
    assert.equal(result.status,'limit');
    assert.ok(!('solutions' in result));
  }
  const result = solveEquation('(x+1)(x-3)','0');
  assert.equal(result.status,'unsupported');
  assert.equal(result.analysis.initial.left.type,'multiply');
  assert.equal(solutionSetKey(solveEquation('0,1t+0,2t','0,1').solutions),'1/3');
  assert.equal(solutionSetKey(solveEquation('x^31+x','x^31-5').solutions),'-5');
});

test('campagne déterministe — ajout du même polynôme à a(t-r)=0',()=>{
  for (let r=-12;r<=12;r++) for (const a of [-7,-2,1,3,11]) for (const n of [2,3,5]) {
    const p = 't^'+n+'+4t';
    const result = solveEquation(p+'+('+a+')(t-('+r+'))',p);
    assert.equal(result.status,'solved');
    assert.equal(solutionSetKey(result.solutions),String(r));
  }
});

test('réponses exactes, ensembles, limites et diagnostics',()=>{
  const rule = createSolutionSetAnswerRule();
  const check = (userInput,answer)=>checkAnswerSmart({userInput,validAnswers:[answer],answerRule:rule}).status;
  for (const text of ['R','ℝ','S = \\mathbb{R}']) assert.equal(check(text,'ℝ'),'correct');
  for (const text of ['∅','aucune solution','S=pas de solution']) assert.equal(check(text,'∅'),'correct');
  for (const text of ['S={1/2;2}','x=2 ou x=0,5','2;2/4;2']) assert.equal(check(text,'2 ; 1/2'),'correct');
  assert.equal(check('√8','2sqrt(2)'),'correct');
  assert.equal(check('12345678901234567890','12345678901234567890'),'correct');
  for (const text of ['{R}','x=R','∅','0','']) assert.equal(check(text,'ℝ'),'incorrect');
  assert.equal(check('1'.repeat(1025),'ℝ'),'indeterminate');
  assert.equal(check('1','?'),'indeterminate');
});

test('étapes décisives, rappel et mise en évidence indépendants',()=>{
  const r = solveEquation(...examples[3]);
  const view = equationPresentation(r,{correctionStyle:'concise',highlightTransformations:false,showIdentityFormula:false});
  assert.deepEqual(view.progressiveCorrection.steps.map(s=>s.kind),['initial','products','reduce','normalize','isolate','solution']);
  assert.ok(!view.correction.includes('algebra-step-focus'));
  const detail = equationPresentation(r);
  assert.ok(detail.correction.includes('algebra-step-focus'));
  assert.ok(detail.progressiveCorrection.steps.some(s=>s.kind==='formula'));
});
