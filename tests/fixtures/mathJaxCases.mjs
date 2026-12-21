import { extensions, config } from './factorExtensions.mjs';
import { createAlgebraFactorizationGenerator, factorizationTypes } from "../../exercices/generators/algebraFactorization.js";
import { createAlgebraExpressionGenerator, expressionTypes, simplificationTypes } from "../../exercices/generators/algebraExpression.js";
import { createSquareEquationGenerator } from "../../exercices/generators/squareEquation.js";
import { getDisplayAnswer } from "../../core/answerDisplay.js";
import { getQuestionText } from "../../core/questionDisplay.js";
import { formatQCMAnswer } from "../../core/qcm.js";
import { customDnbQuestionGenerators, customDnbPilotPrintStyles } from "../../exercices/generators/dnbCustomQuestionGenerators.js";
import { createAngleGenerator } from "../../exercices/generators/supplementaryAngle.js";
import { createDivisibilityGenerator } from "../../exercices/generators/divisibilityCriteria.js";
import { createDifferenceOfSquaresGenerator } from "../../exercices/generators/differenceOfSquares.js";
import { createFractionOperationGenerator } from "../../exercices/generators/fractionMultiplication.js";
import { createFractionSumGenerator } from "../../exercices/generators/fractionSum.js";
import { createLinearEquationGenerator } from "../../exercices/generators/linearEquation.js";
import { createZeroProductEquationGenerator } from "../../exercices/generators/zeroProductEquation.js";
import { createPowerOfTenExpressionGenerator } from "../../exercices/generators/powerOfTenExpression.js";
import { createPythagorasGenerator } from "../../exercices/generators/pythagorasEquality.js";
import { createScratchNumberGenerator } from "../../exercices/generators/scratchSquareProduct.js";
import { createMarbleProbabilityQuestion, createPythagorasClassificationQuestion } from "../../exercices/generators/dnbProfessionalTrainingQuestions.js";
import spreadsheet, { createSpreadsheetQuestion } from "../../exercices/formules_tableur.js";
import { sourceManifest } from "../helpers/mathJaxConformity.mjs";

export const seeds = [17, 2026, 98765];
export const widths = [320, 375, 1440];
export const modes = ["direct", "qcm", "mixed"];
export const presentations = ["response", "slideshow"];

// Une entrée peut viser les identifiants modifiés, ou les positions si la série
// ne publie pas d'identifiant. Sans filtre, chaque question est examinée.
export const suites = [
  { id: "g1", module: "dnb/automatismes_dnb_entrainement_01" },
  { id: "p1", module: "dnb/automatismes_dnb_entrainement_01_pro" },
  { id: "g2", module: "dnb/automatismes_dnb_entrainement_02" },
  { id: "sud", module: "dnb/amerique_du_sud_novembre_2026_gen" },
  { id: "ref1", module: "dnb/sujet_de_reference_num_1_septembre_2026_gen", filter: ["q6"] },
  { id: "ref2", module: "dnb/sujet_de_reference_num_2_septembre_2026_gen", filter: ["q1", "q2", "q5", "q7"] },
  { id: "perso", build: customBank },
  { id: "stats", module: "statistiques" },
  { id: "arrondis", module: "arrondis_nombres_decimaux" },
  { id: "tableur", module: "formules_tableur", spreadsheet: true },
  { id: "longueurs", module: "perimetres_et_longueurs", filter: ["q5"] },
  { id: "scientifique", module: "puissances/ecriture_scientifique" },
  { id: "reperage", module: "reperage/reperage_repere_orthonorme" },
  { id: "vitesse", module: "vitesse_moyenne" }
];

export const parameterCases = [
  { id: "variantes", build: parameterBank },
  { id: "factorisation", build: factorVariants },
  { id: "factorisation-bis", build: extendedFactors },
  { id: "exposants", build: exponentFactors },
  { id: "algebre", build: algebraVariants },
  { id: "equations-lineaires", build: linearEquationVariants },
  { id: "equations-carrees", build: squareVariants },
  { id: "equations-produits-nuls", build: zeroProductVariants },
  { id: "difference-carres-variantes", build: differenceOfSquaresVariants },
  { id: "difference-carres-entiers", build: differenceOfSquaresIntegers },
  { id: "fractions-sommes-variantes", build: fractionSumVariants },
  { id: "puissances-dix-expressions", build: powerExpressionVariants },
  { id: "puissances-dix-signes", build: powerSignVariants },
  { id: "tableur-vertical", build: verticalSpreadsheet, spreadsheet: true }
];

export function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

export async function buildCase(suite, seed) {
  const saved = Math.random;
  Math.random = seeded(seed);
  try {
    if (suite.build) return suite.build(seed);
    // Deux anciens modules tirent tout ou partie de leurs données à l'import.
    // Une URL par graine rend également ces cas reproductibles dans Node.
    const url = new URL(`../../exercices/${suite.module}.js`, import.meta.url);
    url.searchParams.set("mathjax-fixture", String(seed));
    const module = await import(url);
    const exercise = module.default;
    const questions = exercise.drawSession?.(seed).questions ??
      exercise.generateQuestions?.(Math.random) ?? exercise.questions;
    if (!Array.isArray(questions) || !questions.length) throw new Error(`Banque vide : ${suite.id}`);
    return { ...exercise, questions: questions.map((question, index) => ({ ...question, id: question.id ?? `q${index + 1}` })) };
  } finally {
    Math.random = saved;
  }
}

export function exponentFactors(seed) {
  return {title:'Factoriser',preserveQcmOrder:true,
    questions:[['F10',4,126],['F3',2,25],['F8',3,4]].map(([type,n,offset])=>({
      ...createAlgebraFactorizationGenerator(config([type,n,{
        maxDegree:10,maxIntermediateDegree:10,calculationProfile:'written-easy'
      }]))(seeded(seed+offset)),id:type+'-exposants-0'
    }))};
}

export function extendedFactors(seed) {
  const cases=[16,17,19,20,22,23,7,9,30,33,34,36,39,40];
  return {title:'Factoriser',preserveQcmOrder:true,questions:cases.map((id,i)=>{
    const options=config(extensions[id]);
    const q=createAlgebraFactorizationGenerator({...options,
      correctionStyle:i===7?'concise':'detailed',factorHighlightMode:i%2?'factor-only':'factor-and-operator'
    })(seeded(seed+({20:-15,34:-16}[id]??100*i)));
    return {...q,id:options.factorizationTypes+'-'+id+'-0'};
  })};
}

export function factorVariants(seed) {
  return { title:"Factoriser", preserveQcmOrder:true,
    questions:factorizationTypes.flatMap((type,i)=>["detailed","concise"].map((correctionStyle,j)=>({
      ...createAlgebraFactorizationGenerator({factorizationTypes:type,correctionStyle,
        highlightTransformations:!j,showIdentityFormula:!j,showDistributivityFormula:!j,
        factorHighlightMode:i%2?"factor-only":"factor-and-operator"})(seeded(seed+i*100)),
      id:type+"-"+j
    }))) };
}

export function algebraVariants(seed) {
  const cases = [
    ...expressionTypes.slice(1).map(type => ({ expressionTypes: [type], allowedVariables: ["x","y"],
      variableCount: 2, allowFractionalCoefficients: true, termCount: type === "composite" ? 6 : undefined })),
    ...simplificationTypes.map(rule => ({ expressionTypes: ["simplification"], simplificationTypes: [rule],
      allowedVariables: ["x","y"], variableCount: rule === "literal-product" ? 2 : 1 })),
    { expressionTypes: ["double-expansion"], taskType: "expand", allowDecimalCoefficients: true },
    ...[true,false].flatMap(showIdentityFormula => [true,false].flatMap(highlightTransformations =>
      ["detailed","concise"].map(correctionStyle => ({ expressionTypes: ["difference-square"],
        correctionStyle, showIdentityFormula, highlightTransformations })))),
    ...["simplification","product","sum","double-expansion","composite"].map((type,i)=>({
      expressionTypes: type, allowedVariables: ["a","b","c","d"], variableCount: i<3?3:4,
      ...(i===0?{simplificationTypes:"literal-product",termCount:5}:{}),
      ...(i===2?{termCount:4,requireTermCancellation:true}:{}),
      ...(i===4?{termCount:5}:{}),
      allowFractionalCoefficients:i>0, maxDegree:3
    })),
    { expressionTypes:"double-expansion",allowDecimalCoefficients:true,maxDegree:1,calculationProfile:"written-easy" }
  ];
  return { title: "Calcul littéral", preserveQcmOrder: true,
    questions: cases.map((options,index) => ({
      ...createAlgebraExpressionGenerator(options)(seeded(seed+index*100)), id: "algebre-"+index
    })) };
}

function customBank(seed) {
  return {
    title: "Automatismes DNB — Série personnalisée",
    preserveQcmOrder: true,
    evaluationPrintStyles: customDnbPilotPrintStyles,
    archivePrintStyles: customDnbPilotPrintStyles,
    questions: customDnbQuestionGenerators.map((model, index) => ({
      ...model.generate(seeded(seed + index * 100)), id: model.id
    }))
  };
}

function differenceOfSquaresVariants(seed) {
  const variants = [
    ["entiers", { radicalCount: 0, coefficientRange: [2, 3], shuffleFactors: false }],
    ["racine-b", { coefficientRange: [2, 5], allowedRadicands: [3], radicalPosition: "b" }, [0, 0, .50, .9]],
    ["racine-a-negatif-facteurs-permutes", {
      coefficientRange: [2, 5], allowedRadicands: [3], radicalPosition: "a", allowNegativeResult: true
    }, [0, 0, .19, .1]],
    ["deux-racines", { radicalCount: 2, coefficientRange: [1, 1], allowedRadicands: [2, 5], shuffleFactors: false }],
    ["carres-parfaits-et-zero", {
      coefficientRange: [1, 2], allowedRadicands: [4], radicalPosition: "b",
      allowPerfectSquareRadicands: true, allowZeroResult: true, shuffleFactors: false
    }],
    ["deux-racines-calculatrice", {
      radicalCount: 2, coefficientRange: [98, 99], radicandRange: [97, 98], calculationProfile: "calculator"
    }]
  ];
  return {
    title: "Calcul numérique avec une identité remarquable", preserveQcmOrder: true,
    evaluationPrintStyles: customDnbPilotPrintStyles, archivePrintStyles: customDnbPilotPrintStyles,
    questions: variants.map(([id, parameters, initialDraws], index) => {
      const random = seeded(seed + index * 100);
      const draws = [...(initialDraws ?? [])];
      const question = createDifferenceOfSquaresGenerator(parameters)(() => draws.shift() ?? random());
      return { ...question, id, correctionLabel: "Réponse :", question: `<div class="dnb-pilot-question">${question.question}</div>` };
    })
  };
}

function differenceOfSquaresIntegers(seed) {
  const examples = [
    [20, 1, "explicit"], [50, 2, "explicit"], [100, 3, "explicit"],
    [200, 4, "explicit"], [1000, 5, "explicit"], [50, 2, "numeric"], [12000, 10, "numeric"]
  ];
  return {
    title: "Identité remarquable et calcul mental", preserveQcmOrder: true,
    evaluationPrintStyles: customDnbPilotPrintStyles, archivePrintStyles: customDnbPilotPrintStyles,
    questions: examples.map(([a, b, statementForm], index) => {
      const build = createDifferenceOfSquaresGenerator({
        calculationProfile: "mental", radicalCount: 0, integerSquareStrategy: "decimal",
        allowedIntegerTerms: { a: [a], b: [b] }, statementForm
      });
      const random = seeded(seed + index * 100);
      const draws = statementForm === "numeric" ? [0, 0, 0, 0] : [0, 0, 0, .9];
      const question = build(() => draws.shift() ?? random());
      return { ...question, id: `entier-${a}-${statementForm}`, correctionLabel: "Réponse :",
        question: `<div class="dnb-pilot-question">${question.question}</div>` };
    })
  };
}

function linearEquationVariants(seed) {
  const cases = [
    ["translation", { allowedSolutions: [0], correctionStyle: "concise" }],
    ["scaling", { allowedSolutions: ["2/3"], allowNonTerminatingFractionSolution: true, correctionStyle: "concise" }],
    ["affine", { coefficientRange: [4, 4], constantRange: [5, 10], allowedSolutions: ["5/4"],
      allowDecimalSolution: true, requireIrreducible: true }],
    ["both-sides", { allowedSolutions: [-3], allowNegativeCoefficients: true, correctionStyle: "concise", shuffleMembers: true }],
    ["factored", { factorRange: ["1,5", "1,5"], allowedSolutions: ["1,5"], allowDecimalCoefficients: true,
      allowDecimalSolution: true }],
    ["factored-both-sides", { factorRange: ["2/3", "2/3"], allowedSolutions: ["2/3"], allowFractionalCoefficients: true,
      allowNonTerminatingFractionSolution: true, correctionStyle: "concise", shuffleTerms: true }],
    ["distributed-both-sides", { factorRange: ["3/2", "3/2"], coefficientRange: ["1/2", "1/2"],
      constantRange: ["1/2", 4], allowedSolutions: ["-5/7"], allowFractionalCoefficients: true,
      allowNegativeCoefficients: true, allowNonTerminatingFractionSolution: true, allowedVariables: ["t"],
      calculationProfile: "written-hard", shuffleMembers: true, shuffleTerms: true }]
  ];
  return {
    title: "Équations du premier degré", preserveQcmOrder: true,
    evaluationPrintStyles: customDnbPilotPrintStyles, archivePrintStyles: customDnbPilotPrintStyles,
    questions: cases.map(([equationTypes, options], index) => {
      const question = createLinearEquationGenerator({ equationTypes, ...options })(seeded(seed + index * 100));
      return { ...question, id: equationTypes, correctionLabel: "Réponse :",
        question: `<div class="dnb-pilot-question">${question.question}</div>` };
    })
  };
}

function squareVariants(seed) {
  const cases = [
    ["carre", { allowedRadicands:[49] }],
    ["vide", { allowedRadicands:[-7], allowNoSolution:true }],
    ["unique", { allowedRadicands:[0], allowSingleSolution:true }],
    ["brut", { allowedRadicands:[72], simplifyRadicals:false, correctionStyle:"concise" }],
    ["simplifie", { allowedRadicands:[72], requireSimplifiedRadicals:true }],
    ["multiple", { equationTypes:"scaled-square", coefficientRange:[9,9], allowedRadicands:["4/9"], requireIrreducible:true }],
    ["decale", { equationTypes:"shifted-square", coefficientRange:[2,2], constantRange:[5,5], allowedRadicands:[9] }],
    ["translation", { equationTypes:"translated-square", constantRange:[3,3], allowedRadicands:[16], allowNegativeCoefficients:true }],
    ["general", { equationTypes:"general-square", coefficientRange:[3,3], factorRange:[2,2], constantRange:[1,5], allowedRadicands:[9], correctionStyle:"concise" }],
    ["rationnel", { allowedRadicands:["8/9"], allowFractionalCoefficients:true }],
    ["affine", { equationTypes:"affine-square", coefficientRange:[2,2], constantRange:[3,3], allowedRadicands:[7] }],
    ["decimal", { allowedRadicands:["2.25"], allowDecimalCoefficients:true }]
  ];
  return {
    title: "Équations carrées", preserveQcmOrder: true,
    evaluationPrintStyles: customDnbPilotPrintStyles, archivePrintStyles: customDnbPilotPrintStyles,
    questions: cases.map(([id, options], index) => {
      const question = createSquareEquationGenerator({ allowDecimalSolutions: true, allowNonTerminatingFractionSolutions: true, ...options })(seeded(seed + index * 100));
      return { ...question, id, correctionLabel: "Réponse :", question: Object.fromEntries(
        Object.entries(question.question).map(([mode, html]) => [mode, `<div class="dnb-pilot-question">${html}</div>`])) };
    })
  };
}

function zeroProductVariants(seed) {
  const cases = [
    ["deux-simples", { equationTypes: "two-simple", allowedSolutions: [-7, 3], solutionCount: 2 }],
    ["une-affine", { equationTypes: "one-affine", allowedSolutions: ["-5/2", 3], coefficientRange: [2, 2],
      allowDecimalSolution: true, solutionCount: 2, requireIrreducible: true }],
    ["deux-affines", { equationTypes: "two-affines", allowedSolutions: ["-2/3", "5/3"], coefficientRange: [3, 3],
      allowNonTerminatingFractionSolution: true, solutionCount: 2, shuffleTerms: true, correctionStyle: "concise" }],
    ["facteur-x", { equationTypes: "factor-x", allowedSolutions: [0, "-5/2"], coefficientRange: [2, 2],
      allowDecimalSolution: true, correctionStyle: "concise" }],
    ["facteur-ax", { equationTypes: "factor-ax", allowedSolutions: [0, "7/3"], coefficientRange: [3, 3],
      allowNonTerminatingFractionSolution: true, shuffleFactors: true }],
    ["proportionnels", { equationTypes: "proportional", allowedSolutions: [3], coefficientRange: [2, 3] }],
    ["carre", { equationTypes: "square", allowedSolutions: ["5/2"], coefficientRange: [2, 2],
      allowDecimalSolution: true }],
    ["trois-racines", { equationTypes: "one-affine", factorCount: 3, solutionCount: 3, allowedSolutions: ["-5/2", 3, -7],
      coefficientRange: [2, 2], allowDecimalSolution: true, allowedVariables: ["t"] }],
    ["trois-deux-racines", { equationTypes: "proportional", factorCount: 3, solutionCount: 2, allowedSolutions: [3, -5],
      coefficientRange: [2, 3], correctionStyle: "concise" }],
    ["trois-zero", { equationTypes: "factor-x", factorCount: 3, allowedSolutions: [0], coefficientRange: [2, 3],
      correctionStyle: "concise" }],
    ["coefficients-fractionnaires", { equationTypes: "factor-ax", factorCount: 3, solutionCount: 3,
      allowedSolutions: [0, "-5/7", "3/2"], coefficientRange: ["2/3", "2/3"], allowFractionalCoefficients: true,
      allowDecimalSolution: true, allowNonTerminatingFractionSolution: true, calculationProfile: "written-hard" }],
    ["coefficients-decimaux", { equationTypes: "one-affine", allowedSolutions: [-2, 1], coefficientRange: ["1,5", "1,5"],
      solutionCount: 2, allowDecimalCoefficients: true }]
  ];
  return {
    title: "Équations produits nuls", preserveQcmOrder: true,
    evaluationPrintStyles: customDnbPilotPrintStyles, archivePrintStyles: customDnbPilotPrintStyles,
    questions: cases.map(([id, options], index) => {
      const question = createZeroProductEquationGenerator({ allowNegativeCoefficients: true, ...options })(seeded(seed + index * 100));
      return { ...question, id, correctionLabel: "Réponse :", question: Object.fromEntries(
        Object.entries(question.question).map(([mode, html]) => [mode, `<div class="dnb-pilot-question">${html}</div>`])) };
    })
  };
}

function parameterBank(seed) {
  const builders = [
    ["angle-decimal", createAngleGenerator("supplementary", {
      calculationProfile: "written-hard", measures: [83.47], requireDegree: false, explain: false
    })],
    ["complement-decimal", createAngleGenerator("complementary", { calculationProfile: "written-intermediate", measures: [27.6] })],
    ["angle-egal", createAngleGenerator("supplementary", { measures: [90] })],
    ["divisibilite-aucun", createDivisibilityGenerator({ allowNone: true, min: 1001, max: 1001, divisors: [2, 3, 5, 9, 10] })],
    ["divisibilite-dix", createDivisibilityGenerator({ min: 1020, max: 1020, divisors: [2, 3, 5, 9, 10] })],
    ["fraction-entiere", createFractionOperationGenerator({ allowedOperations: ["divide"], equalProbabilities: { divide: 1 } })],
    ["fraction-equivalente", createFractionOperationGenerator({ requireIrreducible: false, acceptIntegerAnswer: false })],
    ["fraction-negative", createFractionOperationGenerator({
      numerators: [-2, 3], denominators: [5], allowNegativeOperands: true, equalProbabilities: { multiply: 0 }
    })],
    ["pythagore-texte", createPythagorasGenerator({ showFigure: false, rightAnglePosition: 1, allowTransposedEquality: true })],
    ["scratch-six", createScratchNumberGenerator({
      sequence: ["add", "subtract", "multiply", "divide", "square", "cube"], initial: [4], defaultOperands: [2],
      minFinal: -100000, maxFinal: 100000
    })],
    ["scratch-decimal", createScratchNumberGenerator({
      calculationProfile: "written-intermediate", sequence: ["add", "divide", "cube"], initial: [2.5],
      operands: { add: [2.5], divide: [2] }, maxDecimals: 3
    })],
    ["pro-pythagore-oui", () => createPythagorasClassificationQuestion(() => 0.1)],
    ["pro-pythagore-non", () => createPythagorasClassificationQuestion(() => 0.9)],
    ["pro-probabilite-sac", createMarbleProbabilityQuestion]
  ];
  return {
    title: "Variantes DNB", correctionMode: "progressive", preserveQcmOrder: true,
    questions: builders.map(([id, build], index) => {
      const question = build(seeded(seed + index * 100));
      const wrap = html => `<div class="dnb-pilot-question">${html}</div>`;
      return {
        ...question, id,
        question: typeof question.question === "string" ? wrap(question.question)
          : Object.fromEntries(Object.entries(question.question).map(([mode, html]) => [mode, wrap(html)]))
      };
    })
  };
}

function verticalSpreadsheet(seed) {
  return {
    ...spreadsheet,
    title: "Formules de tableur — orientation verticale",
    questions: Array.from({ length: 10 }, (_, index) => createSpreadsheetQuestion(index + 1, seeded(seed + index), "vertical"))
  };
}

function powerSignVariants() {
  return {
    title: "Calcul numérique avec des puissances de 10", correctionMode: "progressive", preserveQcmOrder: true,
    questions: [true, false].map(simplifySigns => {
      const build = createPowerOfTenExpressionGenerator({
        termCount: 3, allowedExponents: [-1, 0, 2], coefficientRange: ["4.4", "7.7"], coefficientDecimalPlaces: 1,
        allowNegativeCoefficients: true, allowNegativeResult: true, simplifySigns
      });
      // Même tirage témoin pour comparer les deux présentations dans le lecteur et à l'impression.
      const draws = [0, 0, .99, .99, 0, 22.5 / 31, 0, 0, 0, 0, 0, 0, .99, .75, 0];
      const question = build(() => draws.shift() ?? .4);
      return {
        ...question, id: "signes-" + simplifySigns, correctionLabel: "Réponse :",
        correctionMode: "progressive", question: '<div class="dnb-pilot-question">' + question.question + "</div>"
      };
    })
  };
}

function powerExpressionVariants(seed) {
  const variants = [
    ["exposants-zero-un", {
      termCount: 2, allowedExponents: [0, 1], coefficientRange: [2, 2],
      allowedOperations: ["add"], showZeroExponent: true, showOneExponent: true, requireCanonicalDecimal: true
    }],
    ["coefficients-negatifs-et-repetition", {
      termCount: 2, allowedExponents: [-2], coefficientRange: ["1,5", "1,5"],
      allowedOperations: ["subtract"], allowRepeatedExponents: true, allowNegativeCoefficients: true,
      allowTrivialCancellation: true, allowZeroResult: true
    }],
    ["quatre-termes", {
      termCount: 4, allowedExponents: [-2, 0, 1, 3], coefficientRange: ["9.99", "9.99"],
      allowNegativeCoefficients: true, allowNegativeResult: true
    }],
    ["grands-ecarts", {
      termCount: 4, allowedExponents: [-6, -2, 3, 6], coefficientRange: ["8.123", "8.123"],
      calculationProfile: "calculator", allowNegativeCoefficients: true, allowNegativeResult: true
    }]
  ];
  return {
    title: "Calcul numérique avec des puissances de 10", correctionMode: "progressive", preserveQcmOrder: true,
    questions: variants.map(([id, parameters], index) => {
      const question = createPowerOfTenExpressionGenerator(parameters)(seeded(seed + index * 100));
      return { ...question, id, correctionLabel: "Réponse :" };
    })
  };
}

function fractionSumVariants(seed) {
  const signed = { allowNegativeOperands: true, allowNegativeResult: true };
  const variants = [
    ["addition-memes-denominateurs", {
      allowedOperations: ["add"], allowedDenominators: [4], numeratorRange: [1, 1],
      requireSimplification: true, allowIntegerResult: false
    }],
    ["soustraction-multiple", {
      ...signed, allowedOperations: ["subtract"], denominatorRelations: ["multiple"], signPatterns: ["+-"],
      allowedDenominators: [3, 6], requireIrreducible: false
    }],
    ["soustraction-premiers-entre-eux", {
      ...signed, allowedOperations: ["subtract"], denominatorRelations: ["coprime"], signPatterns: ["-+"],
      allowedDenominators: [4, 5]
    }],
    ["addition-diviseur-commun", {
      ...signed, allowedOperations: ["add"], denominatorRelations: ["non-coprime"], signPatterns: ["--"],
      allowedDenominators: [8, 12], calculationProfile: "written-easy"
    }],
    ["addition-second-negatif", {
      ...signed, allowedOperations: ["add"], denominatorRelations: ["coprime"], signPatterns: ["+-"],
      allowedDenominators: [4, 5], allowIntegerResult: false
    }],
    ["resultat-entier", { allowedOperations: ["add"], allowedDenominators: [3], numeratorRange: [3, 3], irreducibleOperands: false }],
    ["resultat-nul-fractionnaire", {
      allowedOperations: ["subtract"], allowedDenominators: [7], numeratorRange: [2, 2],
      allowZeroResult: true, allowIntegerResult: false, requireIrreducible: false
    }]
  ];
  return {
    title: "Addition et soustraction de fractions — variantes",
    correctionMode: "progressive", preserveQcmOrder: true,
    questions: variants.map(([id, parameters], index) => {
      const question = createFractionSumGenerator(parameters)(seeded(seed + index * 100));
      return { ...question, id, correctionLabel: "Réponse :" };
    })
  };
}

export function fieldsFor(question, mode) {
  return mode === "direct" ? (question.answerFields ?? []).flatMap(field => [field.label, ...(field.options ?? []).map(option => option.label)]) : [];
}

export function fragmentsFor(question, mode, selected) {
  const statement = getQuestionText(question, mode);
  const correction = getDisplayAnswer(question, mode, selected);
  const choices = mode === "qcm" && !question.answerCheckboxes && !question.qcmPoints
    ? (question.qcmAnswersOrder ?? question.possible_answers ?? []).map(value => formatQCMAnswer(value, question)) : [];
  const descriptor = question.progressiveCorrection;
  return { statement, correction, choices, fields: fieldsFor(question, mode),
    steps: descriptor?.steps?.map(step => step.html).filter(html => html != null) ?? [],
    conclusion: descriptor?.conclusion };
}

export function sourceSurfaces(question, mode, options) {
  const { statement, correction, choices, fields, steps, conclusion } = fragmentsFor(question, mode);
  const output = {};
  const labels = [...statement.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/gi)];
  output.statement = sourceManifest(statement.replace(/<label\b[^>]*>[\s\S]*?<\/label>/gi, ""), options);
  if (mode === "direct" && question.directInputHelp) output.inputHelp = sourceManifest(question.directInputHelp, options);
  for (const [prefix, items] of [["checkbox", labels.map(match => match[1])], ["choice", choices], ["field", fields], ["step", steps]]) {
    items.forEach((html, index) => { output[`${prefix}:${index + 1}`] = sourceManifest(html, options); });
  }
  if (correction != null) output.correction = sourceManifest(correction, options);
  if (conclusion != null) output.conclusion = sourceManifest(conclusion, options);
  return output;
}
