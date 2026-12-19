// core/mathKeyboard.js

const keys = [
  ['pi', 'math-key-pi', 'π'],
  ['power', 'math-key-power', '^'],
  ['notEqual', 'math-key-not-equal', '≠'],
  ['sqrt', 'math-key-sqrt', '√()'],
  ['semicolon', 'math-key-semicolon', ';']
];

function insertAtCursor(input, text, wrapSelection) {
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? start;
  const selected = input.value.slice(start, end);
  const replacement = wrapSelection ? `√(${selected})` : text;
  input.value = input.value.slice(0, start) + replacement + input.value.slice(end);
  const caret = start + (wrapSelection ? replacement.length - 1 : replacement.length);
  input.focus();
  input.setSelectionRange(caret, caret);
}

export function initializeMathKeyboard() {
  let lastAnswerInput = document.getElementById("user-answer");

  document.addEventListener("focusin", ({ target }) => {
    if (target.id === "user-answer" || (target.classList?.contains("multi-answer-input") &&
      (target.tagName === "INPUT" || target.tagName === "TEXTAREA"))) {
      lastAnswerInput = target;
    }
  });

  for (const [tool, id, text] of keys) {
    const button = document.getElementById(id);
    button?.addEventListener("pointerdown", event => event.preventDefault());
    button?.addEventListener("click", () => {
      const input = lastAnswerInput?.isConnected ? lastAnswerInput : document.getElementById("user-answer");
      if (input && !input.disabled && !input.readOnly) insertAtCursor(input, text, tool === "sqrt");
    });
  }
}

export function updateMathKeyboard(question, answerMode, presentationMode) {
  const keyboard = document.getElementById("math-keyboard");
  if (!keyboard) return;
  const tools = answerMode === "direct" && presentationMode === "response" ? question?.inputTools ?? [] : [];
  let visible = false;
  for (const [tool, id] of keys) {
    const button = document.getElementById(id);
    if (!button) continue;
    const show = tools.includes(tool);
    button.style.display = show ? "inline-block" : "none";
    visible ||= show;
  }
  keyboard.style.display = visible ? "flex" : "none";
}
