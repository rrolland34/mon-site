import { createAlgebraFactorizationGenerator } from "./algebraFactorization.js";
import { createAlgebraExpressionGenerator, simplificationTypes } from "./algebraExpression.js";
import { createSquareEquationGenerator } from "./squareEquation.js";
import { createAngleGenerator } from "./supplementaryAngle.js";
import { createDivisibilityGenerator } from "./divisibilityCriteria.js";
import { createDifferenceOfSquaresGenerator } from "./differenceOfSquares.js";
import { createFractionOperationGenerator } from "./fractionMultiplication.js";
import { createFractionSumGenerator } from "./fractionSum.js";
import { createLinearEquationGenerator } from "./linearEquation.js";
import { createPowerOfTenExpressionGenerator } from "./powerOfTenExpression.js";
import { createPythagorasGenerator } from "./pythagorasEquality.js";
import { createScratchNumberGenerator } from "./scratchSquareProduct.js";
import { createZeroProductEquationGenerator } from "./zeroProductEquation.js";
import { calculationProfiles } from "./calculationProfiles.js";
import { pick } from "./generatedQuestion.js";

const profiles = Object.freeze(["Générale", "Professionnelle"]);
const dnbCalculationProfiles = Object.freeze(calculationProfiles.filter(profile => profile !== "calculator"));
const dnbCalculation = Object.freeze({ calculationProfile: "written-easy" });
const dnbSumProfiles = Object.freeze(["mental", "written-easy"]);

function createDnbPowerExpression() {
  const profiles = dnbSumProfiles.map(calculationProfile => [false, true].map(allowRepeatedExponents =>
    createPowerOfTenExpressionGenerator({
      calculationProfile, termCount: calculationProfile === "mental" ? [2, 3] : [2, 3, 4],
      exponentRange: [-3, 3], coefficientRange: [1, "9.99"],
      allowNegativeCoefficients: true, allowNegativeResult: true, allowRepeatedExponents, simplifySigns: true
    })));
  return random => pick(profiles, random)[Number(random() < 0.25)](random);
}

function createDnbFractionSum(operation) {
  const generators = dnbSumProfiles.map(calculationProfile => createFractionSumGenerator({
    calculationProfile, allowedOperations: [operation], allowImproperFractions: true,
    allowNegativeOperands: true, allowNegativeResult: true
  }));
  return random => pick(generators, random)(random);
}

function createDnbDifferenceOfSquares() {
  const generators = dnbSumProfiles.map(calculationProfile => createDifferenceOfSquaresGenerator({
    calculationProfile, radicalCount: [0, 1, 2], allowedRadicands: [2, 3, 5, 7], allowNegativeResult: true
  }));
  return random => pick(generators, random)(random);
}

function createDnbLinearEquation() {
  const integers = [-8, -6, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 8, 9];
  const rationalSolutions = [...integers, '-3/2', '1/2', '5/4', '-2/3', '2/3', '4/3'];
  const generators = dnbSumProfiles.map(calculationProfile => {
    const [translation, scaling, affine] = ['translation', 'scaling', 'affine'].map(equationTypes =>
      createLinearEquationGenerator({ calculationProfile, equationTypes, correctionStyle: 'concise',
        allowNegativeCoefficients: true, allowDecimalSolution: equationTypes !== 'translation',
        allowNonTerminatingFractionSolution: equationTypes !== 'translation',
        allowedSolutions: equationTypes === 'translation' ? integers : rationalSolutions }));
    return [translation, scaling, affine, affine];
  });
  return random => pick(pick(generators, random), random)(random);
}

export function createDnbSquareEquation() {
  const radicandWeights = { 'perfect-square': 2, 'square-free': 1, simplifiable: 1 };
  const generators = dnbSumProfiles.map(calculationProfile => createSquareEquationGenerator({
    calculationProfile, radicandRange: [1, calculationProfile === 'mental' ? 100 : 144],
    radicandTypes: Object.keys(radicandWeights), radicandWeights, correctionStyle: 'concise', simplifyRadicals: false,
    allowSingleSolution: false, allowNoSolution: false
  }));
  return Object.assign(random => pick(generators, random)(random), {
    drawData: random => pick(generators, random).drawData(random)
  });
}

function createDnbZeroProductEquation() {
  const familyWeights = { 'two-simple': 20, 'one-affine': 20, 'two-affines': 20, 'factor-x': 25, 'factor-ax': 15 };
  const generators = dnbSumProfiles.map(calculationProfile => createZeroProductEquationGenerator({
    calculationProfile, equationTypes: Object.keys(familyWeights), familyWeights, factorCount: 2, solutionCount: 2,
    solutionRange: [-9, 9], coefficientRange: [1, 6], constantRange: [0, 15],
    allowedSolutions: [0, -7, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 7, '-5/2', '-3/2', '-2/3', '1/2', '2/3', '5/4'],
    allowNegativeCoefficients: true, allowDecimalSolution: true, allowNonTerminatingFractionSolution: true,
    allowRepeatedRoot: false, shuffleFactors: true, correctionStyle: 'concise'
  }));
  return random => pick(generators, random)(random);
}

function pilot(id, title, subtitle, configure, supportedProfiles, dnbProfiles = profiles) {
  let build;
  return Object.freeze({
    id, profiles: dnbProfiles, title, subtitle, nature: "random",
    ...(supportedProfiles ? { calculationProfiles: supportedProfiles, ...dnbCalculation } : {}),
    generate(random) {
      build ??= configure();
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

const algebraModels = [
  ["simplification", "Simplifier l’écriture d’une expression littérale", "simplify", true],
  ["reduction", "Réduire une expression littérale", "reduce", true],
  ["parentheses", "Supprimer des parenthèses", "reduce", false],
  ["numeric-distributivity", "Développer par distributivité simple numérique", "expand", true],
  ["literal-distributivity", "Développer par distributivité simple littérale", "expand", false],
  ["double-expansion", "Développer et réduire par double distributivité", "expandAndReduce", false],
  ["sum-square", "Développer le carré d’une somme", "expandAndReduce", false],
  ["difference-square", "Développer le carré d’une différence", "expandAndReduce", false],
  ["conjugate-product", "Développer le produit d’une somme par une différence", "expandAndReduce", false],
].map(([id, subtitle, taskType, shared]) => pilot("dnb.algebra-" + id, "Calcul littéral", subtitle,
  () => createAlgebraExpressionGenerator({
    subtitle, taskType, expressionTypes: [id === "reduction" ? "sum" : id],
    cancellationProbability: { reduction: 0.102, parentheses: 0.15, "double-expansion": 0.10 }[id],
    calculationProfile: dnbSumProfiles, correctionStyle: "concise",
    maxDegree: id === "simplification" || id === "reduction" ? 2 : 1,
    maxIntermediateDegree: id === "simplification" ? 4 : 2,
    termCount: id === "reduction" ? [3, 4] : taskType === "expand" ? 2 : undefined,
    ...(id === "simplification" ? { simplificationTypes: simplificationTypes.filter(rule =>
      !["power-zero", "literal-product"].includes(rule)) } : {}),
    shuffleTerms: id === "reduction", shuffleFactors: id === "simplification"
  }), dnbSumProfiles, shared ? profiles : Object.freeze(["Générale"])));

export const customDnbQuestionGenerators = Object.freeze([
  pilot("dnb.supplementary-angle", "Géométrie", "Angle supplémentaire",
    () => createAngleGenerator("supplementary", dnbCalculation), dnbCalculationProfiles),
  pilot("dnb.divisibility-criteria", "Arithmétique", "Critères de divisibilité",
    () => createDivisibilityGenerator({ allowNone: true })),
  pilot("dnb.fraction-multiplication", "Calcul numérique", "Produit de fractions",
    () => createFractionOperationGenerator(dnbCalculation), dnbCalculationProfiles),
  pilot("dnb.pythagoras-equality", "Géométrie", "Égalité de Pythagore",
    () => createPythagorasGenerator({ rightAnglePosition: "random" })),
  pilot("dnb.scratch-square-product", "Algorithmique et programmation", "Programme Scratch",
    () => createScratchNumberGenerator({ ...dnbCalculation, sequence: ["square", "multiply", "subtract"] }), dnbCalculationProfiles),
  pilot("dnb.complementary-angle", "Géométrie", "Angle complémentaire",
    () => createAngleGenerator("complementary", dnbCalculation), dnbCalculationProfiles),
  pilot("dnb.fraction-division", "Calcul numérique", "Quotient de fractions",
    () => createFractionOperationGenerator({ ...dnbCalculation, allowedOperations: ["divide"] }), dnbCalculationProfiles),
  pilot("dnb.fraction-addition", "Calcul numérique", "Addition de fractions",
    () => createDnbFractionSum("add"), dnbSumProfiles),
  pilot("dnb.fraction-subtraction", "Calcul numérique", "Soustraction de fractions",
    () => createDnbFractionSum("subtract"), dnbSumProfiles),
  pilot("dnb.power-of-ten-expression", "Calcul numérique", "Puissances",
    createDnbPowerExpression, dnbSumProfiles),
  pilot("dnb.difference-of-squares-evaluation", "Calcul numérique", "Identité remarquable",
    createDnbDifferenceOfSquares, dnbSumProfiles, Object.freeze(["Générale"])),
  pilot("dnb.linear-equation", "Calcul littéral", "Résolution d'une équation", createDnbLinearEquation, dnbSumProfiles),
  pilot("dnb.zero-product-equation", "Calcul littéral", "Résolution d'une équation",
    createDnbZeroProductEquation, dnbSumProfiles, Object.freeze(["Générale"])),
  pilot("dnb.square-equation", "Calcul littéral", "Résolution d'une équation", createDnbSquareEquation, dnbSumProfiles, Object.freeze(["Générale"])),
  ...algebraModels,
  ...[
    ["common-numeric", "F1", "Facteur commun numérique"],
    ["common-literal", "F2", "Facteur commun littéral"],
    ["common-mixed", "F3", "Facteur commun numérique et littéral"],
    ["sum-square", "F8", "Carré d’une somme"],
    ["difference-square", "F9", "Carré d’une différence"],
    ["difference-of-squares", "F10", "Différence de deux carrés"]
  ].map(([id, type, title]) => pilot("dnb.algebra-factor-" + id, "Calcul littéral", "Factoriser — " + title,
    () => createAlgebraFactorizationGenerator({
      factorizationTypes: type, calculationProfile: dnbSumProfiles, correctionStyle: "concise",
      subtitle: "Factoriser — " + title, maxDegree: type === "F1" ? 1 : 2,
      coefficientRange: [1, 5], constantRange: [1, 7]
    }), dnbSumProfiles, id.startsWith("common") ? profiles : Object.freeze(["Générale"])))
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
