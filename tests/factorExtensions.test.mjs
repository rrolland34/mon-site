import test from 'node:test';
import assert from 'node:assert/strict';
import {fingerprints} from './helpers/factorFingerprints.mjs';
import {config,extensions} from './fixtures/factorExtensions.mjs';
import {seeded,extendedFactors,exponentFactors,sourceSurfaces} from './fixtures/mathJaxCases.mjs';
import {sourceIssues} from './helpers/mathJaxConformity.mjs';
import {planAlgebra} from '../core/algebraStrategies.js';
import {algebraFactorRatio,polynomialContent} from '../core/algebraFactorization.js';
import {verifyAlgebraSteps,signedAlgebraTerms} from '../core/algebraTransformations.js';
import {validateAlgebra,parseAlgebraExpression as parse,astToExactPolynomial as poly,
  serializeExactPolynomial as serialize} from '../core/validators/algebraValidator.js';
import {createAlgebraFactorizationGenerator as create,factorPresentationSteps}
  from '../exercices/generators/algebraFactorization.js';

test('2F.4 avant extension — données, corrections, choix, réponses et flux',()=>{
  assert.deepEqual(fingerprints(),{
    "dnb.algebra-factor-common-numeric": "868098260b125d5e9447e3d7b45bd20712f8a8ce02158b9859b240684246188e",
    "dnb.algebra-factor-common-literal": "f2a0dc8133d2460642b59636497a9cf784a5a980294abd1c6d0a44a847cf522d",
    "dnb.algebra-factor-common-mixed": "0aba10390b4332d0e282e2045ac4cdbe5f90862b4d2aac15a58c465405a20855",
    "dnb.algebra-factor-sum-square": "b30f0d7103d38db4f8755873025b4eccfa04cf40d9a774f320e9c9934dca99fb",
    "dnb.algebra-factor-difference-square": "fda0aa26e432f178ad62204988fe9c6275ac96d8cd7e82d5c34e35032ade157c",
    "dnb.algebra-factor-difference-of-squares": "b5a0ac21f8b808b2319514ac481172986121e97092cdaea34e5e66c273ef291a",
    "all": "5dffa7e17c84e4fae3c54f3a0163f848d54141b69e4c9f5ed617b6b693ec533c"
});
});

const common='common-expression',diff='difference-of-squares',plus='square-of-sum',minus='square-of-difference';
const samples=[
  ['2/3x²+5/7x','x(2/3x+5/7)','content','literal'],
  ['0,3x²y+0,7xy²','xy(0,3x+0,7y)','content','literal'],
  ['(1/2)(2x+3)+2x+3','3/2(2x+3)',common,'regroup'],
  ['0,5(2x+3)-2x-3','-0,5(2x+3)',common,'regroup'],
  ['3x²y+5xy²-x²y+7xy²','2xy(x+6y)','content','reduce','2x²y+12xy²'],
  ['3xyz+2x²z-xyz+4x²z','2xz(y+3x)','content','reduce','2xyz+6x²z'],
  ['x^4-9+(x²-3)(2x+5)','(x²-3)(x²+2x+8)',diff,common],
  ['4x^4+12x²y+9y²+(2x²+3y)(x-1)','(2x²+3y)(2x²+3y+x-1)',plus,common],
  ['x^4-6x²+9+(x²-3)(2x+1)','(x²-3)(x²+2x-2)',minus,common],
  ['(2x+6)(4x-1)+(x/2+3/2)(2x+5)','(x+3)(9x+1/2)',common],
  ['(2x+6)(4x-1)-(3x+9)(2x+5)','(x+3)(2x-17)',common],
  ['(-0,5x-1,5)(4x-1)+(x+3)(2x+5)','5,5(x+3)',common],
  ['9x²y²-25z²t²','(3xy-5zt)(3xy+5zt)',diff],
  ['(xy+z)(2x-t)+(xy+z)(3y+t)','(xy+z)(2x+3y)',common],
  ['4x²y²+12xyzt+9z²t²','(2xy+3zt)²',plus]
];
const exact=ast=>serialize(poly(ast));
for(const [input,answer,first,stage,reduced] of samples) test(input,()=>{
  const plan=planAlgebra(input,{required:first,preferred:stage==='literal'?'literal':'combined'});
  assert.equal(plan.status,'found');
  const steps=factorPresentationSteps(plan.steps);
  assert.equal(plan.route[0],first);
  if(stage===common) assert.equal(plan.route[1],common);
  if(stage==='regroup') assert.ok(steps.some(s=>s.kind===stage));
  if(stage==='literal') assert.ok(steps.some(s=>s.changes?.[0]?.match?.kind==='literal'));
  if(reduced) {
    assert.equal(steps[1].kind,'reduce');
    assert.deepEqual(signedAlgebraTerms(steps[1].ast).map(exact).sort(),signedAlgebraTerms(parse(reduced)).map(exact).sort());
  }
  for(const s of steps) assert.deepEqual(exact(s.ast),exact(parse(answer)));
  assert.ok(validateAlgebra({userInput:answer,validAnswers:[input],requireFactorized:true}).valid);
});

test('extraction littérale indépendante du contenu numérique',()=>{
  const [input,userInput]=samples[0];
  const rule={userInput,validAnswers:[input],requireFactorized:true,requireMaximalLiteralFactor:true};
  assert.ok(validateAlgebra(rule).valid);
  assert.equal(validateAlgebra({...rule,requireMaximalNumericFactor:true}).errorCode,'NOT_MAXIMAL_NUMERIC_FACTOR');
  assert.ok(validateAlgebra({...rule,userInput:'1/21x(14x+15)',requireMaximalNumericFactor:true}).valid);
  assert.deepEqual(polynomialContent(poly(parse(input))).numeric,{numerator:1n,denominator:21n});
  assert.deepEqual(algebraFactorRatio('-0,5x-1,5','x+3'),{numerator:-1n,denominator:2n});
});

test('ajustements limités aux étapes pertinentes',()=>{
  const plan=planAlgebra('16x²+8x+1-(4x+1)(2x-2)',{required:plus});
  const find=steps=>steps.find(s=>s.kind==='recognize-identity').ast;
  assert.equal(find(factorPresentationSteps(plan.steps)).left.type,'add');
  assert.equal(find(plan.steps).left.type,'parentheses');
  const p=planAlgebra('(-10x-4)(3x+3)-(5x+2)(2x-3)',{required:common});
  const s=factorPresentationSteps(p.steps).find(s=>s.kind==='extract');
  assert.equal(s.ast.right.expression.type,'subtract');
  assert.equal(s.ast.right.expression.right.left.lexeme,'2');
  assert.equal(s.ast.right.expression.right.right.type,'parentheses');
  assert.equal(s.products[0],s.ast);
});

test('configurations, degrés, réduction et disparition de termes',()=>{
  for(const entry of extensions) {
    const o=config(entry);
    let steps;
    const g=create({...o,onPlan:p=>{steps=p}});
    const d=g.drawData(seeded(23));
    assert.deepEqual(d,g.drawData(seeded(23)));
    verifyAlgebraSteps(steps,{developed:false,reduced:false,irreducible:false});
    assert.equal(new Set(d.expression.match(/[a-z]/g)).size,o.variableCount);
    assert.ok(d.resultDegree<=(o.maxDegree??4) && d.intermediateDegree<=(o.maxIntermediateDegree??5));
    if(o.factorizationTypes==='F7') {
      assert.equal(steps[1].kind,'reduce');
      assert.ok(signedAlgebraTerms(steps[0].ast).every(t=>poly(t).size===1));
      if(o.requireTermCancellation) assert.ok(d.cancelled.length);
      if(o.allowTermCancellation===false) assert.deepEqual(d.cancelled,[]);
    }
  }
  for(const [type,n] of [['F8',5],['F11',9],['F6',9],['F4',15]]) {
    assert.throws(()=>create({...config([type,n,{}]),allowedVariables:[...'abcdefghijklmnop']}),RangeError);
  }
  const opts={factorizationTypes:'F10',variableCount:10,allowedVariables:[...'abcdefghij'],maxDegree:10,maxIntermediateDegree:10};
  assert.equal(new Set(create(opts).drawData(seeded(42)).expression.match(/[a-z]/g)).size,10);
});

test('surfaces MathJax étendues et choix distincts',()=>{
  for(const q of extendedFactors(17).questions) {
    assert.equal(new Set(q.qcmOptions.map(c=>JSON.stringify(exact(parse(c.value))))).size,4);
    for(const c of q.qcmOptions) assert.equal(validateAlgebra({...q.answerRule,userInput:c.value,
      validAnswers:[q.sourceData.expression]}).valid,c.id===q.qcmAnswer);
    for(const mode of ['direct','qcm']) for(const surface of Object.values(sourceSurfaces(q,mode)))
      assert.deepEqual(sourceIssues(surface),[]);
  }
});

test('rapports générés et multiplicateurs non entiers dans les deux écritures',()=>{
  for(const flag of ['allowDecimalCoefficients','allowFractionalCoefficients']) {
    const signs=new Set(),r=seeded(71);
    const generate=create({construction:'extended',factorizationTypes:'F16',[flag]:true,
      onPlan(steps) {
        const match=steps.find(s=>s.changes?.[0]?.match?.ratios).changes[0].match;
        const {numerator:n,denominator:d}=match.ratios[1];
        assert.ok(n!==0n&&n!==d&&n!==-d);
        if(d>1n) signs.add(n<0n?-1:1);
      }});
    for(let i=0;i<36;i++) generate.drawData(r);
    assert.deepEqual(signs,new Set([-1,1]));
    let fractional=false;
    const implicit=create({construction:'extended',factorizationTypes:'F6',[flag]:true,
      shuffleTerms:true,shuffleFactors:true,onPlan(steps) {
        assert.ok(steps.some(s=>s.kind==='regroup'));
        const rests=steps.find(s=>s.changes?.[0]?.match?.rests).changes[0].match.rests;
        if(rests.some(rest=>poly(rest).get('')?.denominator>1n)) fractional=true;
      }});
    for(let i=0;i<24;i++) implicit.drawData(r);
    assert.ok(fractional);
  }
});

import {positiveExponents} from '../exercices/generators/algebraFactorization.js';

test('compositions de 5 en trois parts, deux chemins équiprobables par résultat',()=>{
  const counts={};
  for(let i=0;i<3;i++) for(let j=0;j<4;j++) {
    const draws=[(i+.5)/3,(j+.5)/4];
    const parts=positiveExponents(5,3,()=>draws.shift());
    assert.equal(draws.length,0);
    counts[parts.join('')]=(counts[parts.join('')]??0)+1;
  }
  assert.deepEqual(counts,{311:2,131:2,113:2,221:2,212:2,122:2});
});

test('exposants positifs, cas uniques, grandes compositions et reproductibilité',()=>{
  const none=()=>assert.fail('tirage superflu');
  assert.deepEqual(positiveExponents(10,1,none),[10]);
  assert.deepEqual(positiveExponents(26,26,none),Array(26).fill(1));
  assert.throws(()=>positiveExponents(4,5,none),RangeError);
  const a=seeded(71),b=seeded(71);
  for(let n=1;n<=26;n++) for(let d=n;d<=128;d++) {
    const parts=positiveExponents(d,n,a);
    assert.deepEqual(parts,positiveExponents(d,n,b));
    assert.equal(parts.length,n);
    assert.ok(parts.every(k=>Number.isInteger(k)&&k>0));
    assert.equal(parts.reduce((x,y)=>x+y),d);
  }
});

for(const [input,answer,rule,degree] of [
  ['36x^4y^6-25z^6t^4','(6x²y³-5z³t²)(6x²y³+5z³t²)',diff,10],
  ['12x³y^4+18x²y^5','6x²y^4(2x+3y)','content',7],
  ['4x^4y²+12x²y³z²+9y^4z^4','(2x²y+3y²z²)²',plus,8]
]) test('exposants multiples — '+input,()=>{
  const plan=planAlgebra(input,{required:rule,preferred:'combined'});
  assert.equal(plan.status,'found');
  assert.equal(plan.route[0],rule);
  const expected=exact(parse(answer));
  assert.equal(Math.max(...expected.map(([key])=>key.split('*').reduce((s,v)=>s+Number(v.split('^')[1]),0))),degree);
  for(const step of factorPresentationSteps(plan.steps)) assert.deepEqual(exact(step.ast),expected);
  assert.ok(validateAlgebra({userInput:answer,validAnswers:[input],requireFactorized:true}).valid);
});

test('témoins générés avec plusieurs exposants supérieurs à un',()=>{
  const answers=['(x³y²-7t²z²)(x³y²+7t²z²)','9x³y²(-5y+14)','(10x³z²+9y)²'];
  for(const [i,q] of exponentFactors(17).questions.entries()) {
    assert.match(q.sourceData.answer,/[a-z]\^[2-9][a-z]\^[2-9]/);
    assert.deepEqual(exact(parse(q.sourceData.expression)),exact(parse(answers[i])));
    assert.deepEqual(exact(parse(q.answers[0])),exact(parse(answers[i])));
    assert.equal(new Set(q.qcmOptions.map(c=>JSON.stringify(exact(parse(c.value))))).size,4);
    for(const mode of ['direct','qcm']) for(const surface of Object.values(sourceSurfaces(q,mode)))
      assert.deepEqual(sourceIssues(surface),[]);
  }
});
