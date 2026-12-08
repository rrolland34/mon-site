// Le document imprimé et le diaporama reprennent les cases vides de l'énoncé.
export function createAnswerCheckboxes(options) {
  return `<fieldset class="answer-checkboxes" aria-label="Réponses proposées" disabled>
    ${options.map(({ value, label }) => `<label><input type="checkbox" value="${value}"> ${label}</label>`).join("")}
  </fieldset>`;
}

export function evaluateAnswerCheckboxes(expected, container) {
  const userAnswer = [...container.querySelectorAll('input[type="checkbox"]:checked')]
    .map(input => input.value);
  const correct = userAnswer.length === expected.length &&
    expected.every(value => userAnswer.includes(value));
  return {
    userAnswer,
    validAnswers: expected,
    correctAnswer: expected,
    isCorrect: correct,
    result: { correct, feedback: "" }
  };
}
