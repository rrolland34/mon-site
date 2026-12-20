// core/validators/symbolicExactValidator.js

function normalizeSymbolicExpression(value) {
  return String(value)
    .trim()
    .replace(/\s+/g, "")
    .toUpperCase();
}

export function validateSymbolicExact({
  userInput,
  validAnswers
}) {
  const normalizedInput =
    normalizeSymbolicExpression(
      userInput
    );

  const normalizedValidAnswers =
    validAnswers.filter(answer => answer != null && String(answer).trim()).map(
      answer =>
        normalizeSymbolicExpression(
          answer
        )
    );

  const valid =
    normalizedValidAnswers.includes(
      normalizedInput
    );

  if (!valid && normalizedValidAnswers.length !== validAnswers.length) {
    return { valid: false, indeterminate: true,
      diagnostic: { kind: "reference-invalid", code: "INVALID_REFERENCE" } };
  }
  return {
    valid,

    errorCode:
      valid
        ? null
        : "WRONG_SYMBOLIC_EXPRESSION"
  };
}