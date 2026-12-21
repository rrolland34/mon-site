import test from 'node:test';
import assert from 'node:assert/strict';
import { createAlgebraFactorizationGenerator as create, factorizationTypes } from '../exercices/generators/algebraFactorization.js';
import { planAlgebra } from '../core/algebraStrategies.js';
import { verifyAlgebraSteps } from '../core/algebraTransformations.js';
import { validateAlgebra, parseAlgebraExpression as parse, astToExactPolynomial as poly,
  serializeExactPolynomial as serialize } from '../core/validators/algebraValidator.js';
import { factorVariants, seeded, sourceSurfaces } from './fixtures/mathJaxCases.mjs';
import { examples, full, settings } from './fixtures/algebraStrategies.mjs';
import { sourceIssues } from './helpers/mathJaxConformity.mjs';

const key=s=>JSON.stringify(serialize(poly(parse(s))));
function check(q) {
  const d=q.sourceData;
  assert.deepEqual(JSON.parse(JSON.stringify(d)),d);
  assert.equal(key(d.answer),key(d.expression));
  assert.equal(new Set(q.qcmOptions.map(c=>key(c.value))).size,4);
  for(const c of q.qcmOptions) {
    const verdict=validateAlgebra({...q.answerRule,userInput:c.value,validAnswers:[d.expression]});
    assert.equal(verdict.valid,c.id===q.qcmAnswer);
    if(!verdict.valid) assert.equal(verdict.errorCode,'WRONG_ALGEBRA_VALUE');
  }
  assert.equal(q.display_answer.direct,q.progressiveCorrection.steps.map(s=>s.html).join(''));
  assert.equal(q.display_answer.direct.match(/data-result/g)?.length,1);
}

test('témoins indépendants et vérification exacte du plan sur les exemples 2F.4',()=>{
  for(const [input,answer,options] of [...examples.slice(0,20),
    ['6x+12','6(x+2)'],['-2x-3+4(2x+3)','3(2x+3)'],['2x+3+4(2x+3)','5(2x+3)'],
    ['3x²+5x-x²+7x','2x(x+6)'],['4x²+12x+9','(2x+3)²'],['9x²-24x+16','(3x-4)²'],
    ['9x²-25','(3x-5)(3x+5)'],['x²-6x+9+(x-3)(2x+1)','(x-3)(3x-2)'],
    ['6x(x+2)+9x²(x+2)','3x(x+2)(2+3x)',full],['(2x+3)(4x-5)-(6x+7)(2x+3)','-2(2x+3)(x+6)',full]]) {
    const plan=planAlgebra(input,options);
    assert.equal(plan.status,'found',input);
    verifyAlgebraSteps(plan.steps,{developed:false,reduced:false,irreducible:false});
    for(const step of plan.steps) assert.equal(JSON.stringify(serialize(poly(step.ast))),key(answer));
  }
});

test('16 familles, styles, sources et reproductibilité',()=>{
  const questions=factorVariants(17).questions;
  assert.equal(questions.length,32);
  assert.equal(questions[0].sourceData.expression,'6x+12');
  assert.equal(questions[0].sourceData.answer,'6(x+2)');
  assert.match(questions[10].display_answer.direct,/times .*1/);
  const decimal=create({factorizationTypes:'F10',allowDecimalCoefficients:true});
  const fractional=create({factorizationTypes:'F16',allowFractionalCoefficients:true});
  const r=seeded(11);
  assert.ok(Array.from({length:12},()=>decimal.drawData(r)).some(d=>d.expression.includes(',')));
  assert.ok(Array.from({length:12},()=>fractional.drawData(r)).some(d=>d.expression.includes('/')));
  for(const [i,q] of questions.entries()) {
    check(q);
    assert.match(q.question,/Factoriser/);
    for(const mode of ['direct','qcm']) for(const surface of Object.values(sourceSurfaces(q,mode)))
      assert.deepEqual(sourceIssues(surface),[]);
    if(i%2) assert.deepEqual(q.sourceData,questions[i-1].sourceData);
  }
  for(const factorizationTypes of ['F3','F5','F8','F16']) {
    const draw=style=>create({factorizationTypes,...style})(seeded(71));
    const ref=draw({});
    for(const style of settings) {
      const q=draw(style);
      assert.deepEqual(q.sourceData,ref.sourceData);
      assert.deepEqual(q.qcmOptions,ref.qcmOptions);
    }
  }
});

for(const type of factorizationTypes) test(type+' — domaines, permutations et variantes',()=>{
  const random=seeded(1);
  for(const flag of ['allowFractionalCoefficients','allowDecimalCoefficients']) {
    const f=create({factorizationTypes:type,calculationProfile:'written-intermediate',allowedVariables:['x','y'],
      variableCount:['F1','F7'].includes(type)?1:2,shuffleTerms:true,shuffleFactors:true,[flag]:true});
    for(let i=0;i<6;i++) {
      const q=f(random);
      check(q);
      const d=q.sourceData;
      assert.equal(d.factorizationType,type);
      if(type==='F7') assert.ok(q.progressiveCorrection.steps.some(s=>s.kind==='reduce'));
      if(['F11','F12','F13','F14','F15'].includes(type)) assert.ok(d.route.length>=2);
    }
  }
});

test('facteur signé, exigences de forme et annulation',()=>{
  for(const [type,termCount] of [['F1',4],['F2',3],['F3',3]]) {
    const d=create({factorizationTypes:type,termCount,allowedVariables:['a','b','c'],variableCount:3,
      maxDegree:6,maxIntermediateDegree:6}).drawData(seeded(19));
    assert.equal(d.polynomial.length,termCount);
    for(const letter of 'abc') assert.ok(d.expression.includes(letter));
  }
  for(const calculationProfile of ['mental','written-easy','written-intermediate','written-hard','calculator']) {
    const q=create({factorizationTypes:'F4',calculationProfile})(seeded(11));
    check(q);
    assert.equal(q.sourceData.calculationProfile,calculationProfile);
  }
  const q=create({factorizationTypes:'F3',requiredCommonFactor:'-2x'})(seeded(17));
  check(q);
  assert.match(q.question,/Extraire/);
  assert.match(q.answers[0],/-2x/);
  const simple=create({factorizationTypes:'F1',coefficientRange:[2,2],constantRange:[2,2],maxDegree:1,
    allowNegativeCoefficients:false})(seeded(1));
  assert.ok(validateAlgebra({...simple.answerRule,userInput:'2(2x+2)',validAnswers:simple.answers}).valid);
  for(const options of [{requireNonTrivialFactorization:true,requireMaximalNumericFactor:true,
    requireMaximalLiteralFactor:true,requirePositiveNumericFactor:true,requireLinearFactors:true},
    {requireFullyFactorized:true,factorSearch:{maxWork:512},minNonConstantFactors:2,maxNonConstantFactors:2}])
    check(create({factorizationTypes:'F3',maxDegree:2,...options})(seeded(2)));
  const d=create({factorizationTypes:'F7',maxDegree:2,requireTermCancellation:true}).drawData(seeded(5));
  assert.ok(d.cancelled.length && d.intermediateDegree>2 && d.resultDegree===2);
  for(const options of [{factorizationTypes:'F17'},{factorizationTypes:'F2',maxDegree:1},
    {requireTermCancellation:true,allowTermCancellation:false},{minNonConstantFactors:3,maxNonConstantFactors:2},
    {factorizationTypes:'F8',strategy:{maxStates:1}},{requireIrreducibleFactors:true},{requiredCommonFactor:'0'}])
    assert.throws(()=>create(options).drawData(seeded(1)),RangeError);
});

test('pondération hiérarchique indépendante des rejets',()=>{
  const f=create({factorizationTypes:['F1','F8'],factorizationWeights:{F8:3}});
  const r=seeded(2026);
  let count=0;
  for(let i=0;i<800;i++) count+=Number(f.drawData(r).factorizationType==='F8');
  assert.ok(count>=550 && count<=650,String(count));
});
