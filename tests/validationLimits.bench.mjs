import assert from 'node:assert/strict';
import { checkAnswerSmart } from '../core/correcteur.js';

for (const [userInput, reference, rule, expected, iterations] of [
  ['3(x+2)', '3x+6', {}, 'correct', 1000],
  ['x^129', 'x', {}, 'EXPONENT_LIMIT', 1000],
  ['3(4x²-9)', '12x²-27', {requireFullyFactorized:true,factorSearch:{maxWork:1}}, 'FACTOR_WORK_LIMIT', 100],
  ['abcdefghijklmnop', 'abcdefghijklmnop', {requiredCommonFactor:'z^8'}, 'COMMON_FACTOR_LIMIT', 3],
  ['(x+y+z)^30-(x+y+z)^30', '0', {}, 'POLYNOMIAL_WORK_LIMIT', 3],
  ['(x/10000000000+y/10000000000+z/10000000000)^30', '0', {}, 'RATIONAL_WORK_LIMIT', 3]
]) {
  const args = { userInput, validAnswers:[reference], answerRule:{ type:'algebra', ...rule } };
  const run = () => {
    const start = performance.now();
    let result;
    for (let i=0; i<iterations; i++) result = checkAnswerSmart(args);
    const elapsed = performance.now()-start;
    assert.equal(result.diagnostic?.code ?? result.status, expected);
    return elapsed/iterations;
  };
  run();
  const samples = Array.from({length:5},run).sort((a,b)=>a-b);
  console.log(expected, iterations, samples[2].toFixed(4), 'ms');
}
