import assert from 'node:assert/strict';
import { customDnbQuestionGenerators } from '../../exercices/generators/dnbCustomQuestionGenerators.js';
import { createAlgebraExpressionGenerator as create } from '../../exercices/generators/algebraExpression.js';
import { parseAlgebraExpression as parse, astToExactPolynomial as poly,
  serializeExactPolynomial as serialize } from '../../core/validators/algebraValidator.js';
import { seeded } from '../fixtures/mathJaxCases.mjs';

const key = s => JSON.stringify(serialize(poly(parse(s))));
const beforeAdjustment=process.argv.includes('--before');
for(const [id,target] of [['reduction',.10],['parentheses',.15],['double-expansion',.10]]) {
  // Même configuration entière et même flux initial, sans la nouvelle pondération.
  const model = beforeAdjustment ? { generate:create({
    expressionTypes:id==='reduction'?'sum':id,taskType:id==='double-expansion'?'expandAndReduce':'reduce',
    calculationProfile:['mental','written-easy'],correctionStyle:'concise',
    maxDegree:id==='reduction'?2:1,maxIntermediateDegree:2,termCount:id==='reduction'?[3,4]:undefined,
    shuffleTerms:id==='reduction'
  }) } : customDnbQuestionGenerators.find(m=>m.id==='dnb.algebra-'+id);
  const random=seeded(20261220), inputs=new Set(), results=new Set();
  let constants=0, zero=0, cancelled=0, conjugates=0, trinomials=0, mental=0;
  const start=performance.now();
  for(let i=0;i<10000;i++){
    const q=model.generate(random), d=q.sourceData;
    const p=poly(parse(d.expression));
    const k=JSON.stringify(serialize(p));
    inputs.add(d.expression);
    results.add(k);
    if(!p.size) zero++;
    if(p.size===1 && p.has('')) constants++;
    if(d.cancelled.length) cancelled++;
    if(d.calculationProfile==='mental') mental++;
    if(id==='double-expansion') {
      const {left,right}=parse(d.expression);
      const a=poly(left), b=poly(right);
      if(a.get('x^1').numerator===b.get('x^1').numerator &&
          a.get('').numerator===-b.get('').numerator) conjugates++;
      if(p.size===3) trinomials++;
      assert.equal(!p.has('x^1'),!!d.cancelled.length);
    }
    const keys=q.qcmOptions.map(c=>key(c.value));
    assert.equal(new Set(keys).size,4);
    assert.equal(keys[q.qcmOptions.findIndex(c=>c.id===q.qcmAnswer)],k);
    assert.equal(key(q.answers[0]),k);
  }
  console.log(JSON.stringify({id,constants,zero,cancelled,conjugates,trinomials,mental,
    inputs:inputs.size,results:results.size,ms:performance.now()-start}));
  if(!beforeAdjustment) assert.ok(Math.abs((id==='reduction'?constants:cancelled)/10000-target)<.015);
}

const four={allowedVariables:['a','b','c','d'],variableCount:4};
const fraction={allowFractionalCoefficients:true};
for(const [label,opts] of [
  ['entiers',{}], ['quatre',four], ['fractions',fraction], ['decimaux',{allowDecimalCoefficients:true}],
  ['quatre-fractions',{...four,...fraction}], ['annulation',{...four,...fraction,expressionTypes:'sum',termCount:5,requireTermCancellation:true}]
]) {
  const random=seeded(20261220);
  global.gc?.();
  const before=process.memoryUsage().heapUsed, start=performance.now();
  const f=create({expressionTypes:'double-expansion',calculationProfile:'calculator',...opts});
  const ready=performance.now(), inputs=new Set(), shapes=new Set();
  global.gc?.();
  const retained=process.memoryUsage().heapUsed-before;
  const draw=performance.now();
  for(let i=0;i<1000;i++) {
    const d=f.drawData(random);
    inputs.add(d.expression);
    const names=new Map();
    shapes.add(d.expression.replace(/[a-d]/g,v=>{
      if(!names.has(v)) names.set(v,String.fromCharCode(97+names.size));
      return names.get(v);
    }));
    if(opts.requireTermCancellation) assert.ok(d.cancelled.length);
  }
  console.log(JSON.stringify({label,prepare:ready-start,draw:performance.now()-draw,retained,
    inputs:inputs.size,shapes:shapes.size,rss:process.memoryUsage().rss}));
}
