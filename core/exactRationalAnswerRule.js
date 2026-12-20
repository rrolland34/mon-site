import { normalizeAnswer } from './answerParser.js';
import { readProofRational, sameProofRational } from './proofRational.js';

// Une alternative non examinée interdit seulement de conclure à l'échec.
export function exactLimit(code, reference = false) {
  return { valid: false, indeterminate: true, errorCode: code,
    diagnostic: { kind: reference ? 'reference-limit' : 'exact-limit', code } };
}

export function compareExactAnswers(input, answers, read, equal) {
  const actual = read(input, false);
  if (actual?.indeterminate) return actual;
  if (actual == null) return { valid: false };
  let pending;
  for (const answer of answers) {
    const expected = read(answer, true);
    if (expected?.indeterminate) pending = expected;
    else if (expected == null) pending ??= { valid: false, indeterminate: true,
      diagnostic: { kind: 'reference-invalid', code: 'INVALID_REFERENCE' } };
    else if (equal(actual, expected)) return { valid: true };
  }
  return pending ?? { valid: false };
}

export function validateExactDecimal({ userInput, validAnswers }) {
  return compareExactAnswers(String(userInput).trim(), validAnswers, (text, reference) => {
    if (typeof text !== 'string') return null;
    if (text.length > 1024) return exactLimit('RATIONAL_LENGTH_LIMIT', reference);
    return readProofRational(text, { acceptExpression: reference, onLimit: code => exactLimit(code, reference) });
  }, sameProofRational);
}

export function createExactRationalAnswerRule(shape, feedback) {
  return {
    type: 'custom',
    validate({ userInput, validAnswers }) {
      const result = compareExactAnswers(userInput, validAnswers, (input, reference) => {
        const text = reference ? input : normalizeAnswer(input);
        if (typeof text !== 'string') return null;
        if (text.length > 1024) return exactLimit('RATIONAL_LENGTH_LIMIT', reference);
        if (!reference && !shape(input)) return null;
        return readProofRational(text, { onLimit: code => exactLimit(code, reference) });
      }, sameProofRational);
      return result.indeterminate ? result : { ...result, feedback };
    }
  };
}
