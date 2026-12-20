// Le rang de passage identifie une question, même si deux énoncés sont identiques.
export function recordEvaluation(entries, index, evaluation, trigger, answerMode) {
  if (entries[index]) return entries[index];
  const { result, rawAnswer, userAnswer, submission } = evaluation;
  const status = submission === "absent" || submission === "skipped" ? null : result.status;
  const contribution = { earned: Number(status === "correct"), counted: status !== "indeterminate" };
  return entries[index] = {
    rawAnswer, normalizedAnswer: userAnswer, submission, trigger, answerMode,
    status, diagnostic: result?.diagnostic ?? null, facts: result?.facts ?? {},
    result, contribution
  };
}

export function sessionScore(score, questionCount, entries = []) {
  const excluded = entries.filter(entry => entry.contribution?.counted === false).length;
  const denominator = questionCount - excluded;
  return { score: denominator > 0 ? score : null, questionCount, excluded, denominator };
}
