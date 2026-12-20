// core/answerFeedback.js

import {
  highlightCorrectQCMButton,
  highlightIncorrectQCMButton
} from "./qcm.js";

import { formatAnswer } from "./answerFormatting.js";
import { correctionHtml, CORRECTION_RED_CSS } from './correctionColors.js';

export function displayAnswerFeedback({
  result,
  isCorrect,
  isNotAnswered,
  correctAnswer,
  displayAnswer,
  incorrectFeedback,
  answerMode,
  userAnswer,
  showCorrectAnswer = true,
  correctQCMAnswer = null,
  statusOnly = false,
  highlightQCM = true,
  feedbackElement = document.getElementById("feedback"),
}) {

  const rawCorrectAnswer =
    displayAnswer ??
    correctAnswer;

  const normalizedCorrectAnswer =
    String(
      rawCorrectAnswer
    ).trim();

  const isPower =
    /^\(?-?\d+\)?\^-?\d+$/.test(
      normalizedCorrectAnswer
    );

  const isProduct =
    /^(?:\(-?\d+\)|-?\d+)(?:\*(?:\(-?\d+\)|-?\d+))+$/.test(
      normalizedCorrectAnswer.replace(
        /\s+/g,
        ""
      )
    );

  const isScientificNotation =
    /^-?\d+(?:\.\d+)?\*10\^-?\d+$/.test(
      normalizedCorrectAnswer.replace(
        /\s+/g,
        ""
      )
    );

  const isNegativeDecimal =
    /^-\d+(?:\.\d+)?$/.test(
      normalizedCorrectAnswer
    );

  const isNumericAnswer =
    normalizedCorrectAnswer !== "" &&
    !Number.isNaN(
      Number(
        normalizedCorrectAnswer
      )
    );

  const formattedCorrectAnswer =
    isPower ||
    isProduct ||
    isScientificNotation ||
    isNegativeDecimal

      ? `\\(${formatAnswer(
          normalizedCorrectAnswer,
          "math"
        )}\\)`

      : isNumericAnswer

        ? formatAnswer(
            normalizedCorrectAnswer
          )

        : (
            (displayAnswer == null ? null : correctionHtml(displayAnswer)) ??
            formatAnswer(
              correctAnswer
            )
          );

  if (result?.status === "indeterminate") {
    const equivalent = result.facts?.equivalent && result.facts.requiredForm === "indeterminate";
    const message = equivalent
      ? "Ton expression est mathématiquement équivalente. La forme demandée n’a pas pu être vérifiée. Ta réponse ne sera pas comptabilisée dans ton score."
      : "Ta réponse n'a pas pu être évaluée. Elle ne sera pas comptabilisée dans ton score.";
    const text = phrase => phrase.split(" ").map(word => "\\(\\text{" + word + "}\\)").join(" ");
    const explanation = text(message);
    const reference = isNumericAnswer ? "\\(" + formatAnswer(normalizedCorrectAnswer, "math") + "\\)" : formattedCorrectAnswer;
    feedbackElement.style.color = "inherit";
    feedbackElement.innerHTML = '<div class="evaluation-neutral">' +
      '<strong>Réponse non évaluée.</strong><div>' + explanation + '</div></div>' +
      (!statusOnly && answerMode === "direct" && displayAnswer != null &&
       result.diagnostic?.kind !== "configuration" ? '<div class="answer-feedback-expected">' +
         text("Réponse de référence") + '<div>' + reference + '</div></div>' : "");
    if (answerMode === "qcm" && highlightQCM && correctQCMAnswer != null) highlightCorrectQCMButton(correctQCMAnswer);
    return;
  }

  if (result ? result.status === "correct" : isCorrect) {
    if (answerMode === "qcm" && highlightQCM) {
      if (correctQCMAnswer != null) highlightCorrectQCMButton(correctQCMAnswer);
    }

    feedbackElement.textContent =
      "Bonne réponse !";

    feedbackElement.style.color =
      "green";

    return;
  }

  if (isNotAnswered) {
    if (
      answerMode === "qcm" ||
      answerMode === "point" || statusOnly
    ) {
      feedbackElement.textContent =
        "Réponse non saisie.";
    } else {
      feedbackElement.innerHTML =
        `<div class="answer-feedback-message">Réponse non saisie.</div>` +
        `<div class="answer-feedback-expected">Réponse : ${formattedCorrectAnswer}</div>`;
    }
  } else {
    if (answerMode === "qcm" || statusOnly) {
      feedbackElement.textContent =
        "Réponse incorrecte !";

      if (answerMode === "qcm" && highlightQCM) highlightIncorrectQCMButton(userAnswer);
    } else {
      feedbackElement.innerHTML =
        '<div class="answer-feedback-message">Réponse incorrecte !</div>';

      if (incorrectFeedback) {
        feedbackElement.innerHTML +=
          `<div class="answer-feedback-explanation">${correctionHtml(incorrectFeedback)}</div>`;
      }

      if (showCorrectAnswer) {
        feedbackElement.innerHTML +=
          `<div class="answer-feedback-expected">Réponse : ${formattedCorrectAnswer}</div>`;
      }
    }
  }

  if (answerMode === "qcm" && highlightQCM) {
    if (correctQCMAnswer != null) highlightCorrectQCMButton(correctQCMAnswer);
  }

  feedbackElement.style.color = CORRECTION_RED_CSS;
}
