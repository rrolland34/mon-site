import assert from 'node:assert/strict';
import { createAlgebraFactorizationGenerator as create, factorizationTypes } from '../../exercices/generators/algebraFactorization.js';
import { seeded } from '../fixtures/mathJaxCases.mjs';
import { validateAlgebra, parseAlgebraExpression as parse, astToExactPolynomial as poly,
  serializeExactPolynomial as serialize } from '../../core/validators/algebraValidator.js';

for(const type of factorizationTypes) {
  if(process.argv[3] && process.argv[3]!==type) continue;
  const random=seeded(24500+factorizationTypes.indexOf(type));
  const math=new Set(), shapes=new Set(), expressions=new Set(), rejected={};
  let generation=0,validation=0,failures=0;
  const generate=create({factorizationTypes:type,shuffleTerms:true,shuffleFactors:true,
    onDraw:stats=>{
      for(const [key,n] of Object.entries(stats.rejected)) rejected[key]=(rejected[key]??0)+n;
    }});
  const count=Number(process.argv[2]??2000);
  for(let i=0;i<count;) {
    const start=performance.now();
    let q;
    try { q=generate(random); }
    catch(e) {
      if(++failures>5 || !e.message.includes('interrompue')) throw e;
      console.error(type,i,e.message);
      continue;
    }
    const mid=performance.now();
    const d=q.sourceData;
    assert.equal(d.factorizationType,type);
    const keys=q.qcmOptions.map(o=>JSON.stringify(serialize(poly(parse(o.value)))));
    assert.equal(new Set(keys).size,4);
    assert.ok(keys.includes(JSON.stringify(d.polynomial)));
    assert.ok(validateAlgebra({...q.answerRule,userInput:d.answer,validAnswers:[d.expression]}).valid);
    generation+=mid-start;
    validation+=performance.now()-mid;
    math.add(JSON.stringify(d.polynomial));
    shapes.add(JSON.stringify([d.route,d.polynomial.map(([k,n])=>[k,n.startsWith('-')])]));
    expressions.add(d.expression);
    i++;
  }
  console.log(JSON.stringify({type,count,math:math.size,shapes:shapes.size,expressions:expressions.size,
    rejected,failures,generation:Math.round(generation),validation:Math.round(validation),rss:process.memoryUsage().rss}));
}
