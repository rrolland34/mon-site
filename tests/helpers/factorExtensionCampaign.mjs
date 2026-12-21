import assert from 'node:assert/strict';
import {createAlgebraFactorizationGenerator as create} from '../../exercices/generators/algebraFactorization.js';
import {extensions,config} from '../fixtures/factorExtensions.mjs';
import {seeded} from '../fixtures/mathJaxCases.mjs';
import {verifyAlgebraSteps} from '../../core/algebraTransformations.js';
import {parseAlgebraExpression as parse,astToExactPolynomial as poly,
  serializeExactPolynomial as serialize,validateAlgebra} from '../../core/validators/algebraValidator.js';

const count=Number(process.argv[2]??300);
const comparison=[['F16',1,{construction:'classic'}],
  ...['classic','extended'].map(construction=>['F16',1,{construction,maxDegree:2,maxIntermediateDegree:2}])];
const alphabet=[['F10',26,{maxDegree:26,maxIntermediateDegree:26}],
  ['F4',26,{maxDegree:8,maxIntermediateDegree:8}]];
const powers=['F10','F3','F8'].map(type=>[type,type==='F10'?4:type==='F3'?2:3,{maxDegree:10,maxIntermediateDegree:10,calculationProfile:'written-easy'}]);
for(const [id,entry] of [...extensions,...comparison,...alphabet,...powers].entries()) {
  if(process.argv[3] && !process.argv.slice(3).includes(String(id))) continue;
  const options=config(entry),random=seeded(24500+Number(entry[0].slice(1))-1);
  const degrees=new Set(),numeric=new Set(),shapes=new Set(),values=new Set(),texts=new Set(),rejects={};
  let multiple=0,failures=0,ms=0,check=0,steps,peak=0;
  const start=performance.now();
  const g=create({...options,onPlan:plan=>{steps=plan},onDraw:({attempts,rejected})=>{
    peak=Math.max(peak,attempts);
    for(const [key,n] of Object.entries(rejected)) rejects[key]=(rejects[key]??0)+n;
  }});
  const setup=performance.now()-start;
  for(let i=0;i<count;) {
    let q;
    const t=performance.now();
    try {q=g(random);}
    catch(e) {
      console.error(id,i,e.message);
      failures++;
      if(!e.message.includes('interrompue') || failures>2) break;
      continue;
    }
    const mid=performance.now();
    ms+=mid-t;
    const d=q.sourceData;
    if(d.polynomial.some(([key])=>key.split('*').filter(v=>Number(v.split('^')[1])>1).length>=2)) multiple++;
    verifyAlgebraSteps(steps,{developed:false,reduced:false,irreducible:false});
    assert.equal(new Set(d.expression.match(/[a-z]/g)).size,entry[1]);
    assert.ok(validateAlgebra({...q.answerRule,userInput:d.answer,validAnswers:[d.expression]}).valid);
    const keys=q.qcmOptions.map(o=>JSON.stringify(serialize(poly(parse(o.value)))));
    assert.equal(new Set(keys).size,4);
    assert.ok(keys.includes(JSON.stringify(d.polynomial)));
    const shape=d.polynomial.map(([key,n])=>[key,n.startsWith('-')]);
    shapes.add(JSON.stringify([d.route,shape]));
    const degree=key=>[...key.matchAll(/\^(\d+)/g)].reduce((v,m)=>v+Number(m[1]),0);
    degrees.add(JSON.stringify([d.route,shape.map(([key,negative])=>[degree(key),negative]).sort()]));
    numeric.add(JSON.stringify(d.polynomial.map(([key,n,den])=>[degree(key),n,den]).sort()));
    values.add(JSON.stringify(d.polynomial));
    texts.add(d.expression);
    check+=performance.now()-mid;
    i++;
  }
  console.log(JSON.stringify({id,multiple,type:entry[0],n:entry[1],failures,peak,shapes:shapes.size,values:values.size,
    degrees:degrees.size,numeric:numeric.size,texts:texts.size,rejects,setup:+setup.toFixed(2),ms:Math.round(ms),check:Math.round(check),rss:process.memoryUsage().rss}));
  if(failures) process.exitCode=1;
}
