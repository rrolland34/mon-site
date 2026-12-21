import {createHash} from 'node:crypto';
import {createAlgebraFactorizationGenerator as create,factorizationTypes} from '../../exercices/generators/algebraFactorization.js';
import {customDnbQuestionGenerators} from '../../exercices/generators/dnbCustomQuestionGenerators.js';
import {seeded} from '../fixtures/mathJaxCases.mjs';

export function fingerprints() {
  const hash=createHash('sha256');
  const models=customDnbQuestionGenerators.filter(m=>m.id.startsWith('dnb.algebra-factor-'));
  const historical=factorizationTypes.flatMap(type=>[{}, {shuffleFactors:true,shuffleTerms:true},
    {calculationProfile:'written-intermediate',allowedVariables:['x','y'],variableCount:['F1','F7'].includes(type)?1:2,
      allowFractionalCoefficients:true}].map((options,i)=>({
        id:type+'-'+i,generate:create({factorizationTypes:type,...options})
      })));
  const result={};
  for(const {id,generate} of [...models,...historical]) {
    const digest=createHash('sha256');
    for(const seed of [1,17,2026,98765]) {
      const r=seeded(seed),calls=[];
      const q=generate(()=>{const u=r();calls.push(u);return u});
      digest.update(JSON.stringify([q,calls]));
    }
    const value=digest.digest('hex');
    hash.update(value);
    if(id.startsWith('dnb.')) result[id]=value;
  }
  return {...result,all:hash.digest('hex')};
}
