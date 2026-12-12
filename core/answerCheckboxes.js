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

export function configureExclusiveCheckbox(container, value) {
  const inputs = [...container.querySelectorAll('input[type="checkbox"]')];
  const exclusive = inputs.find(input => input.value === value);
  if (!exclusive) return;
  container.onchange = ({ target }) => {
    if (!target.checked || !inputs.includes(target)) return;
    if (target === exclusive) {
      for (const input of inputs) {
        if (input !== exclusive) input.checked = false;
      }
    } else {
      exclusive.checked = false;
    }
  };
}
