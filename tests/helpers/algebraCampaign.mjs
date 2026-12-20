import assert from 'node:assert/strict';
import { customDnbQuestionGenerators } from '../../exercices/generators/dnbCustomQuestionGenerators.js';
import { createAlgebraExpressionGenerator } from '../../exercices/generators/algebraExpression.js';
import { parseAlgebraExpression, astToExactPolynomial, serializeExactPolynomial } from '../../core/validators/algebraValidator.js';

const key=s=>JSON.stringify(serializeExactPolynomial(astToExactPolynomial(parseAlgebraExpression(s))));
let state=20261220;
const random=()=> (state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32;
for(const model of customDnbQuestionGenerators.filter(m=>m.id.startsWith('dnb.algebra-'))) {
  const start=performance.now();
  model.generate(random);
  const warm=performance.now();
  const inputs=new Set(), results=new Set(), profiles={}, degrees={}, families={}, rules={};
  let negative=0, cancelled=0, successive=0, previous, generation=0;
  const count=(table,k)=>table[k]=(table[k]??0)+1;
  for(let i=0;i<10000;i++){
    const t=performance.now();
    const q=model.generate(random);
    generation+=performance.now()-t;
    const d=q.sourceData;
    count(profiles,d.calculationProfile);
    count(families,d.expressionType);
    if(d.simplificationType) count(rules,d.simplificationType);
    count(degrees,d.resultDegree);
    if(d.expression.includes('-')) negative++;
    if(d.cancelled.length) cancelled++;
    if(previous===d.expression) successive++;
    previous=d.expression;
    inputs.add(d.expression);
    const k=key(d.expression);
    results.add(k);
    assert.equal(key(q.answers[0]),k);
    const options=q.qcmOptions.map(c=>key(c.value));
    assert.equal(new Set(options).size,4);
    assert.equal(options[q.qcmOptions.findIndex(c=>c.id===q.qcmAnswer)],k);
  }
  console.log(JSON.stringify({id:model.id,profiles,families,rules,degrees,negative,cancelled,successive,
    inputs:inputs.size,results:results.size,coldMs:warm-start,generationMs:generation,rss:process.memoryUsage().rss}));
}
for(const type of ['double-expansion','composite','sum']) {
  global.gc?.();
  const before=process.memoryUsage().heapUsed, start=performance.now();
  const build=createAlgebraExpressionGenerator({expressionTypes:[type],calculationProfile:'calculator',
    allowedVariables:['a','b','c','x','y','z'],variableCount:2,allowDecimalCoefficients:true,
    allowFractionalCoefficients:true,shuffleTerms:true,shuffleFactors:true,maxDegree:3,maxIntermediateDegree:6});
  const ready=performance.now();
  const inputs=new Set(), results=new Set();
  for(let i=0;i<1000;i++){
    const d=build.drawData(random);
    inputs.add(d.expression);
    results.add(JSON.stringify(d.polynomial));
  }
  const done=performance.now();
  global.gc?.();
  console.log(JSON.stringify({type,prepareMs:ready-start,drawMs:done-ready,heapDelta:process.memoryUsage().heapUsed-before,
    inputs:inputs.size,results:results.size}));
}
