import { createSupplementaryAngleQuestion } from "./supplementaryAngle.js";
import { createDivisibilityGenerator } from "./divisibilityCriteria.js";
import { createFractionMultiplicationQuestion } from "./fractionMultiplication.js";
import { createPythagorasEqualityQuestion } from "./pythagorasEquality.js";
import { createScratchSquareProductQuestion } from "./scratchSquareProduct.js";

const profiles = Object.freeze(["Générale"]);

function pilot(id, title, subtitle, build) {
  return Object.freeze({
    id, profiles, title, subtitle, nature: "random",
    generate(random) {
      const question = build(random);
      const wrap = html => `<div class="dnb-pilot-question">${html}</div>`;
      return {
        ...question,
        question: typeof question.question === "string" ? wrap(question.question)
          : Object.fromEntries(Object.entries(question.question).map(([mode, html]) => [mode, wrap(html)])),
        preserveQcmOrder: true,
        correctionMode: question.progressiveCorrection ? "progressive" : undefined,
        correctionLabel: "Réponse :"
      };
    }
  });
}

function buildScratchPilot(random) {
  const question = createScratchSquareProductQuestion(random);
  // Le corrigé statique réemploie le raisonnement projeté, y compris la soustraction.
  const correction = question.progressiveCorrection.steps.slice(1).map(({ html }) => html).join("<br>");
  return {
    ...question,
    display_answer: { direct: correction, qcm: correction },
    renderResponseCorrection: () => '<div class="explanation correction-text">' + correction + '</div>'
  };
}

export const customDnbQuestionGenerators = Object.freeze([
  pilot("dnb.supplementary-angle", "Géométrie", "Angle supplémentaire", createSupplementaryAngleQuestion),
  pilot("dnb.divisibility-criteria", "Arithmétique", "Critères de divisibilité", random =>
    createDivisibilityGenerator({ divisors: [2, 3, 5, 9], minDigits: 4, maxDigits: 6 })(random)),
  pilot("dnb.fraction-multiplication", "Calcul numérique", "Produit de fractions", random =>
    createFractionMultiplicationQuestion(random, { sameDenominator: true, excludeUnitFractions: true })),
  pilot("dnb.pythagoras-equality", "Géométrie", "Égalité de Pythagore", createPythagorasEqualityQuestion),
  pilot("dnb.scratch-square-product", "Algorithmique et programmation", "Programme Scratch", buildScratchPilot)
]);

export const customDnbPilotPrintStyles = `
  .dnb-pilot-question :is(.dnb-training-triangle, .dnb-training-scratch) svg {
    display:block; width:min(100%, 285px); height:auto; margin-inline:auto;
  }
  .dnb-pilot-question .answer-checkboxes {
    display:flex; flex-wrap:wrap; gap:0.6em 1.5em; border:0; padding:0; margin:0;
  }
  .dnb-pilot-question .answer-checkboxes label {
    display:inline-flex; align-items:center; gap:0.4em;
  }
  .dnb-pilot-question .answer-checkboxes input {
    appearance:none; inline-size:5mm; block-size:5mm;
    border:1.5px solid #111; background:white; opacity:1;
  }
  .evaluation-question:has(.dnb-pilot-question) .evaluation-answer {
    --correction-red:#FF8A80;
  }
  @media print {
    /* Un programme flottant peut se détacher du reste du bloc lors du saut de page. */
    .evaluation-question.export-scratch-compact {
      display:inline-block; width:100%; vertical-align:top;
    }
  }
`;
