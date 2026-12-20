const configurations = new Set([
  "INVALID_INTEGER_SET_CONFIGURATION", "INVALID_CALCULATION_CONFIGURATION",
  "INVALID_FACTORIZATION_REQUIREMENTS", "MISSING_VALID_ANSWERS", "INVALID_CUSTOM_RULE"
]);

// Frontière des validateurs. Un booléen faux peut accompagner une indétermination.
export function evaluationResult(value) {
  const { status, correct, valid, indeterminate, errorCode } = value ?? {};
  const configuration = configurations.has(errorCode);
  const unknown = configuration || errorCode === "FACTORIZATION_UNDETERMINED" || indeterminate === true;
  const verdict = status ?? (unknown ? "indeterminate" :
    (correct ?? valid) === true ? "correct" : (correct ?? valid) === false ? "incorrect" : null);
  if (!["correct", "incorrect", "indeterminate"].includes(verdict) ||
      [correct, valid].some(flag => flag !== undefined && flag !== (verdict === "correct")) ||
      (indeterminate !== undefined && indeterminate !== (verdict === "indeterminate")) ||
      (unknown && verdict !== "indeterminate")) {
    throw new TypeError("Résultat d’évaluation contradictoire ou mal formé");
  }
  return {
    ...value, status: verdict, correct: verdict === "correct",
    ...(verdict === "indeterminate" ? { indeterminate: true } : {}),
    diagnostic: value.diagnostic ?? (errorCode ? {
      code: errorCode, kind: configuration ? "configuration" :
        errorCode === "FACTORIZATION_UNDETERMINED" ? "search-limit" : "validation"
    } : null),
    facts: value.facts ?? {}
  };
}

export function cumulativeResult(fieldResults, groupResult) {
  const conditions = groupResult ? [...fieldResults, groupResult] : fieldResults;
  const decisive = conditions.find(r => r.status === "incorrect") ??
    conditions.find(r => r.status === "indeterminate");
  return evaluationResult({
    status: decisive?.status ?? "correct", fieldResults, groupResult,
    diagnostic: decisive?.diagnostic, feedback: groupResult?.feedback ?? ""
  });
}
