import test from 'node:test';
import assert from 'node:assert/strict';
import { createAlgebraExpressionGenerator as create, algebraFacts, expressionTypes, simplificationTypes }
  from '../exercices/generators/algebraExpression.js';
import { transformAlgebra, verifyAlgebraSteps } from '../core/algebraTransformations.js';
import { validateAlgebra, parseAlgebraExpression, astToExactPolynomial, serializeExactPolynomial }
  from '../core/validators/algebraValidator.js';
import { algebraVariants, seeded, sourceSurfaces } from './fixtures/mathJaxCases.mjs';
import { settings } from './fixtures/algebraTransformations.mjs';
import { sourceIssues } from './helpers/mathJaxConformity.mjs';
import {customDnbQuestionGenerators as models} from '../exercices/generators/dnbCustomQuestionGenerators.js';
import {createHash} from 'node:crypto';

const key = s => JSON.stringify(serializeExactPolynomial(astToExactPolynomial(parseAlgebraExpression(s))));
const check = (q,userInput) => validateAlgebra({userInput,validAnswers:q.answers,...q.answerRule}).valid;

test('les quatorze générateurs de b0a2391 conservent questions et consommation', () => {
  const snapshot = models.slice(0,14).map(m => [17,2026,98765].map(seed=>{
   let calls=0;
   const q=m.generate(()=>{calls++;return (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32});
   if (['dnb.linear-equation','dnb.zero-product-equation'].includes(m.id)) {
     // Reconstituer uniquement le delta autorisé de présentation pour rejouer
     // le hachage intégral initial, en exigeant le nouveau cadre dans les deux vues.
     const last=q.progressiveCorrection.steps.at(-1).html;
     assert.match(last,/\\boxed\{S=/);
     const original=last.replace('\\boxed{S=', 'S=').replace('}\\)</span>','\\)</span>');
     for (const mode of ['direct','qcm']) {
       assert.ok(q.display_answer[mode].endsWith(last));
       q.display_answer[mode]=q.display_answer[mode].replace(last,original);
     }
     q.progressiveCorrection.steps.at(-1).html=original;
   }
   return [q,calls];
  }));
  assert.equal(createHash('sha256').update(JSON.stringify(snapshot)).digest('hex'),
    '63e3f3d701521a476aa0ec2aaeea5ef0ef068aec5b57cee8345e5ad59cc6e7a5');
});

test('12 familles, 12 règles, témoins calculés séparément et conformité des surfaces', () => {
  const expected = ['17x','-14x²y','5y','-7y-28x/3','9y³-9xy/4','22y/3',
    '3x²/2-10xy+16y²','196y^4/9+112xy²/3+16x²','64x²/9-16xy+9y²','16x²/9-4y²',
    '-y^4+xy²+2x²+4y²/3+4x','5y','x','0','y','xy','x²','0','-x','x^4','-6y²','y','1','9x^4/4-1'];
  const previous=['13/4y^2+5x-13/4y^2+5x+2x+5x','7/2x^2*(-4y)','7/3x^2-(7/3x^2-5y)',
    '-7/3(3y-2x+5x+x)','9/4y(4y^2-x)','11/3(x+5y)-11/3(x+3y)','(3/2x-4y)(x-4y)',
    '(14/3y^2+4x)^2','(8/3x-3y)^2','(4/3x+2y)(4/3x-2y)','4/3(y^2+3x)-(y^2-2x)(y^2+x)'];
  previous.forEach((s,i)=>assert.equal(key(s),key(expected[i])));
  assert.equal(key('(1,5x^2+1)(1,5x^2-1)'),key(expected[23]));
  expected.splice(0,11,'149x/12','-13x²y/3','15y/4','-19x/9-11y/9','9y³-45xy/2','y/3',
    '119x²/12-161xy/6+14y²','4y^4/9+xy²+9x²/16','64x²/9-128xy/9+64y²/9',
    '169x²/9-49y²/4','-y^4/2+3xy²/4+7x²/2+3y²+6x');
  expected[23]='25x^4/4-1';
  const {questions} = algebraVariants(17);
  assert.deepEqual(new Set(questions.map(q=>q.sourceData.expressionType)),new Set(expressionTypes));
  assert.deepEqual(new Set(questions.map(q=>q.sourceData.simplificationType).filter(Boolean)),new Set(simplificationTypes));
  for (const [i,q] of questions.entries()) {
    const d=q.sourceData;
    if (expected[i]) assert.equal(key(d.expression),key(expected[i]),d.expression);
    if (d.simplificationType==='power-zero') assert.match(q.question,/non.*nul/);
    const steps=transformAlgebra(d.expression);
    verifyAlgebraSteps(steps);
    assert.deepEqual(algebraFacts(steps).polynomial,d.polynomial);
    assert.equal(key(q.answers[0]),key(d.expression));
    assert.equal(new Set(q.qcmOptions.map(c=>key(c.value))).size,4);
    for(const c of q.qcmOptions) assert.equal(check(q,c.value),c.id===q.qcmAnswer);
    assert.equal(q.display_answer.direct,q.progressiveCorrection.steps.map(s=>s.html).join(''));
    for(const mode of ['direct','qcm']) for(const surface of Object.values(sourceSurfaces(q,mode)))
      assert.deepEqual(sourceIssues(surface),[]);
  }
});

test('même produit, développement seul ou développement et réduction', () => {
  const options={expressionTypes:['double-expansion'],maxDegree:1,coefficientRange:[1,2],constantRange:[3,4]};
  const build=taskType=>create({...options,taskType});
  const loose=build('expand'), strict=build('expandAndReduce');
  const q=loose(seeded(5)), r=strict(seeded(5));
  assert.deepEqual(q.sourceData,r.sourceData);
  const expanded='2x²-8x+3x-12';
  for(const [question,valid] of [[q,true],[r,false]]) {
    const accept=userInput=>validateAlgebra({userInput,validAnswers:['(2x+3)(x-4)'],...question.answerRule}).valid;
    assert.equal(accept(expanded),valid);
    assert.equal(accept('-12+2,0x²-5x'),true);
    assert.equal(accept('(2x+3)(x-4)'),false);
  }
  assert.equal(q.progressiveCorrection.steps.at(-1).kind,'products');
  assert.equal(r.progressiveCorrection.steps.at(-1).kind,'reduce');
  const f=create({expressionTypes:'sum',requireIrreducibleCoefficients:true});
  assert.equal(validateAlgebra({...f(seeded(17)).answerRule,userInput:'3x/6',validAnswers:['x/2']}).errorCode,
    'NOT_IRREDUCIBLE_COEFFICIENTS');
});

test('annulations exactes, degré du zéro et stratégies à venir', () => {
  for(const [input,output,intermediate,result,lost] of [
    ['3x+5-3x+2y','2y+5',1,1,['x']],['(x+3)^2-x^2','6x+9',2,1,[]],
    ['3(x+2)-3x','6',1,0,['x']],['2(x+3)-2x-6','0',1,null,['x']],
    ['(x+1)(x+2)-(x+1)x','2x+2',2,1,[]]
  ]) {
    const facts=algebraFacts(transformAlgebra(input));
    assert.equal(JSON.stringify(facts.polynomial),key(output));
    assert.ok(facts.cancelled.length);
    assert.deepEqual([facts.intermediateDegree,facts.resultDegree,facts.lostVariables],[intermediate,result,lost]);
  }
  assert.deepEqual(algebraFacts(transformAlgebra('0x')).cancelled,[]);
  for(const type of ['sum','parentheses','two-distributions','double-expansion','composite']) {
    const f=create({expressionTypes:type,requireTermCancellation:true});
    const random=seeded(17);
    for(let i=0;i<30;i++) assert.ok(f.drawData(random).cancelled.length);
  }
  const f=create({expressionTypes:'composite',termCount:3,maxDegree:1,maxIntermediateDegree:2,
    resultDegreeRange:[1,1],allowZeroResult:false,requireTermCancellation:true});
  const d=f.drawData(seeded(42));
  assert.deepEqual([d.intermediateDegree,d.resultDegree],[2,1]);
});

test('huit présentations, mêmes données, ordre des choix et tirages, cinq profils', () => {
  for (const calculationProfile of ['mental','written-easy','written-intermediate','written-hard','calculator']) {
    const options={expressionTypes:'sum-square',allowDecimalCoefficients:true,allowFractionalCoefficients:true,calculationProfile};
    const data=create(options).drawData(seeded(17));
    assert.deepEqual(JSON.parse(JSON.stringify(data)),data);
    const samples=settings.map(style=>{
      const random=seeded(17);
      const q=create({...options,...style})(random);
      assert.deepEqual(q.sourceData,data);
      assert.equal(q.display_answer.direct.includes('algebra-step-focus'),style.highlightTransformations);
      assert.equal(q.progressiveCorrection.steps.some(s=>s.kind==='formula'),style.showIdentityFormula);
      return [q.answers,q.possible_answers,random()];
    });
    for(const item of samples) assert.deepEqual(item,samples[0]);
  }
});

test('incompatibilités explicites et tirages équilibrés indépendants du nombre de constructions', () => {
  for(const o of [
    {expressionTypes:['sum','sum-square'],taskType:'reduce'}, {expressionTypes:'product',maxIntermediateDegree:1},
    {expressionTypes:'sum-square',requireTermCancellation:true},{requireReduced:false},
    {expressionTypes:'numeric-distributivity',coefficientRange:[1,1]},
    {expressionTypes:'simplification',simplificationTypes:'zero-coefficient',requireTermCancellation:true},
    {expressionTypes:'simplification',simplificationTypes:'power-zero',allowConstantResult:false},
    {expressionTypes:'parentheses',allowNegativeCoefficients:false,taskType:'expand'},
    {expressionTypes:'sum',termCount:2,requireTermCancellation:true,allowZeroResult:false}
  ]) assert.throws(()=>create(o),RangeError);
  for (const weight of [1,3]) {
    const f=create({expressionTypes:['sum','product'],expressionWeights:{sum:weight}});
    let n=0;
    for(let i=0;i<100;i++) if(f.drawData(()=>i/100).expressionType==='sum') n++;
    assert.equal(n,weight===1?50:75);
  }
});

test('petit domaine exhaustif indépendant des carrés de sommes', () => {
  const f=create({expressionTypes:'sum-square',maxDegree:1,coefficientRange:[1,3],constantRange:[1,3]});
  const found=new Set();
  for(let i=0;i<9;i++) {
    const data=f.drawData(()=>(i+0.5)/9);
    const a=1+i%3,b=1+Math.floor(i/3);
    assert.equal(key(data.answer),key(a*a+'x²+'+2*a*b+'x+'+b*b));
    found.add(data.expression);
  }
  assert.equal(found.size,9);
});
function fingerprint(m) {
  const hash=createHash('sha256');
  let state=17;
  for(let i=0;i<128;i++) {
    let calls=0;
    const q=m.generate(()=>{calls++;return (state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32});
    const {sourceData,answers,answerRule,qcmOptions,qcmAnswer,qcmAnswerRule}=q;
    hash.update(JSON.stringify({sourceData,answers,answerRule,qcmOptions,qcmAnswer,qcmAnswerRule,calls}));
  }
  return hash.digest('hex');
}

test('128 tirages par modèle, données, validation, QCM et consommation avant ajustement',()=>{
  const references = {
    'dnb.linear-equation':'fad5e2098088562996218135ec2e798770af6c5d5e33b7631371f4ae42d4fe6b',
    'dnb.zero-product-equation':'ec233c02d51d3700948404022543bdf35abc21275451c8e9b46288c31bb957e1',
    'dnb.square-equation':'84d71889c0e9cf0a8f02bb87dd1010898aa398e7333ddd3735640a78cb9f0ffc',
    'dnb.algebra-simplification':'e1f417b339e52d5ee836558a7030123f4889191cf8e8679a1129a0d9fc64b9d8',
    'dnb.algebra-numeric-distributivity':'d849035ad08bad35d1a43d39ec545c1b06c2ae0c933dc3c57b0f86cd101fba76',
    'dnb.algebra-literal-distributivity':'2b0f32b9c443def22b46f732bf765552868522af4ba03a7aecec8738e6a282e7',
    'dnb.algebra-sum-square':'b2f44028f05c8f208ca12c88ada90a9250dbf07c357e287d278b9595bccebd2f',
    'dnb.algebra-difference-square':'71e789bea7ea127dc68b5c8c30691a5a64c40a94b32cf0efb80b5266a33bbde9',
    'dnb.algebra-conjugate-product':'a0f79360d3fc1717f269f1313775c69d141811b5794375a4dc03aa399953f3c7',
  };
  for (const [id,hash] of Object.entries(references))
    assert.equal(fingerprint(models.find(m=>m.id===id)),hash,id);
});

test('trois et quatre variables, coefficients indépendants, 12 familles',()=>{
  for (const variableCount of [3,4]) for (const type of expressionTypes) {
    const opts={expressionTypes:type,allowedVariables:['a','b','c','d'],variableCount,
      allowFractionalCoefficients:true,allowDecimalCoefficients:true,shuffleTerms:true,shuffleFactors:true};
    const f=create(opts), random=seeded(312), copy=seeded(312);
    for(let i=0;i<8;i++){
      const q=f(random), d=q.sourceData;
      assert.deepEqual(f(copy).sourceData,d);
      assert.equal(new Set(d.expression.match(/[a-z]/g)).size,variableCount);
      verifyAlgebraSteps(transformAlgebra(d.expression));
      assert.equal(key(d.expression),key(q.answers[0]));
      assert.equal(new Set(q.qcmOptions.map(c=>key(c.value))).size,4);
      for(const c of q.qcmOptions) assert.equal(check(q,c.value),c.id===q.qcmAnswer);
    }
  }
  const opts={expressionTypes:'sum',allowedVariables:['a','b','c','d'],variableCount:4,termCount:5};
  for (const p of [0,1]) {
    const d=create({...opts,cancellationProbability:p}).drawData(seeded(17));
    assert.equal(d.lostVariables.length,p);
  }
  assert.throws(()=>create({...opts,maxDegree:1,termCount:3}));
  assert.throws(()=>create({...opts,variableCount:5}));
  assert.throws(()=>create({...opts,cancellationProbability:1.1}));
  assert.throws(()=>create({...opts,cancellationProbability:.2,allowTermCancellation:false}));
  const alphabet=[...'abcdefghijklmnopqrstuvwxyz'];
  const all=create({expressionTypes:'simplification',simplificationTypes:'literal-product',allowedVariables:alphabet,
    variableCount:26,maxIntermediateDegree:26,termCount:26})(seeded(10));
  assert.equal(all.answers[0],alphabet.join(''));
});


test('témoins indépendants à coefficients libres et lettres multiples',()=>{
  const questions=algebraVariants(17).questions;
  const answers=['25abd','39ac³d/2','dc/2+14bc/3','7bc/3+21cd/2-13ab/3-39ad/2',
    '154bc/9-8ad/3-28ac/3','3,12x²-6,16x-39,2'];
  for(const [index,answer] of answers.entries()) {
    const q=questions[index+32];
    assert.equal(key(q.sourceData.expression),key(answer),q.sourceData.expression);
    assert.ok(check(q,answer));
  }

  // Domaine fractionnaire [0,1] en posé intermédiaire, rangs par dénominateur croissant.
  const fractions=['1','1/2','1/3','2/3','1/4','3/4','1/5','2/5','3/5','4/5','1/6','5/6'];
  for(let d=7;d<=12;d++) for(let n=1;n<d;n++) {
    if(!Array.from({length:n-1},(_,i)=>i+2).some(k=>n%k===0 && d%k===0)) fractions.push(n+'/'+d);
  }
  const options={calculationProfile:'written-intermediate',coefficientRange:[0,1],constantRange:[0,1],
    maxDegree:1,allowTermCancellation:false,allowFractionalCoefficients:true};
  for(const [type,inputs,signs,expression,result] of [
    ['sum',['2/3','3/5','1/2'],[.7,0],'2/3x-1/2+3/5x','19x/15-1/2'],
    ['double-expansion',['2/3','3/4','1/2','2/5'],[0,.7],'(2/3x+3/4)(1/2x-2/5)','x²/3+13x/120-3/10']
  ]) {
    const sizes=[...inputs.map(()=>fractions.length),2,2,1];
    if(type==='double-expansion') sizes.push(1);
    // Le rang est construit de gauche à droite et décodé par restes successifs.
    const digits=[...inputs.map(x=>fractions.indexOf(x)),...signs.map(x=>Math.floor(2*x)),0,0];
    let rank=sizes.reduceRight((v,size,i)=>v*size+digits[i],0);
    const draws=[0,0,0,...sizes.reverse().map(size=>{
      const digit=rank%size;
      rank=Math.floor(rank/size);
      return (digit+.5)/size;
    }).reverse()];
    const d=create({...options,termCount:inputs.length,expressionTypes:type}).drawData(()=>draws.shift()??0);
    assert.equal(d.expression,expression);
    assert.equal(key(d.answer),key(result));
  }
});
