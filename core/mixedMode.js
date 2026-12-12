// core/mixedMode.js

import {
  melangerTableau
} from "./tableaux.js";


/**
 * Crée la répartition des modes de réponse
 * pour une session en mode Mixte.
 *
 * @param {number} questionCount
 * @param {number} qcmCount
 * @param {() => number} [random]
 *
 * @returns {Array<"direct"|"qcm">}
 */
export function createMixedModeDistribution(
  questionCount,
  qcmCount,
  random
) {
  const modes = [];

  for (
    let i = 0;
    i < qcmCount;
    i++
  ) {
    modes.push("qcm");
  }

  for (
    let i = qcmCount;
    i < questionCount;
    i++
  ) {
    modes.push("direct");
  }

  return melangerTableau(modes, random);
}

export function resolveForcedQcm(question, answerMode) {
  return question?.answerMode === "qcm" ? "qcm" : answerMode;
}

export function createQuestionModeDistribution(questions, qcmCount, random) {
  const optionalCount = questions.filter(question => resolveForcedQcm(question) !== "qcm").length;
  const forcedCount = questions.length - optionalCount;
  const remaining = createMixedModeDistribution(optionalCount, Math.max(0, qcmCount - forcedCount), random);
  let next = 0;
  return questions.map(question => resolveForcedQcm(question) ?? remaining[next++]);
}
