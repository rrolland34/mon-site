import { compareExactAnswers, exactLimit } from './exactRationalAnswerRule.js';
import { readSurdSet, surdSetKey } from './surdSetAnswerRule.js';
import { readRationalSet } from './rationalSetAnswerRule.js';
import { fromRational } from './quadraticSurdArithmetic.js';
import { evaluationResult } from './evaluationResult.js';

export function solutionSetKey(set) {
  if (set.kind === 'real') return 'ℝ';
  if (set.kind === 'empty') return '∅';
  if (set.kind === 'finite' && set.values.length) return surdSetKey(set.values);
  throw new TypeError('INVALID_SOLUTION_SET');
}

export function createSolutionSetAnswerRule(variable = 'x') {
  function read(input, reference) {
    const text = String(input ?? '');
    if (text.length > 1024) return exactLimit('SOLUTION_LENGTH_LIMIT',reference);
    if (/^(?:[sS]\s*=\s*)?(?:ℝ|R|\\mathbb\s*\{R\})$/.test(text.trim())) return 'ℝ';
    let limit;
    const values = readSurdSet(text,{variable},code => { limit = exactLimit(code,reference); });
    if (values) return surdSetKey(values);
    if (limit && limit.errorCode !== 'SURD_LITERAL_LIMIT') return limit;
    const rationals = readRationalSet(text,{variable});
    return rationals ? surdSetKey(rationals.map(fromRational)) : limit ?? null;
  }
  return {type:'custom', validate({userInput,validAnswers}) {
    return evaluationResult(compareExactAnswers(userInput,validAnswers,read,(a,b)=>a===b));
  }};
}
