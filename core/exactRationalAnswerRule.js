import { normalizeAnswer } from './answerParser.js';
import { readProofRational, sameProofRational } from './proofRational.js';

export function createExactRationalAnswerRule(shape, feedback) {
  return {
    type: 'custom',
    validate({ userInput, validAnswers }) {
      const value = readProofRational(normalizeAnswer(userInput));
      return {
        valid: shape(userInput) && validAnswers.some(answer => sameProofRational(value, readProofRational(answer))),
        feedback
      };
    }
  };
}
