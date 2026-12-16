import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import test from "node:test";
import { checkAnswerSmart } from "../core/correcteur.js";
import { createDifferenceOfSquaresGenerator as createGenerator } from "../exercices/generators/differenceOfSquares.js";
import { customDnbQuestionGenerators } from "../exercices/generators/dnbCustomQuestionGenerators.js";
import { buildCase, parameterCases, seeded } from "./fixtures/mathJaxCases.mjs";

const constant = () => 0;
const model = customDnbQuestionGenerators.find(({ id }) => id === "dnb.difference-of-squares-evaluation");
const fixture = parameterCases.find(({ id }) => id === "difference-carres-variantes");

test("l’import, la préparation et la génération injectée ignorent la source aléatoire globale", () => {
  execFileSync(process.execPath, ["--input-type=module", "-e", `
    Math.random = () => { throw Error('Tirage global'); };
    const { createDifferenceOfSquaresGenerator } = await import('./exercices/generators/differenceOfSquares.js');
    createDifferenceOfSquaresGenerator({ radicalCount: [0, 1, 2] })(() => 0);
  `], { cwd: new URL("../", import.meta.url) });
});

test("les branches de présentation ont des témoins mathématiques indépendants", async () => {
  const { questions } = await buildCase(fixture, 17);
  const expected = [
    [String.raw`(3+2)(3-2)`, String.raw`3^2-2^2`, "9-4", 5],
    [String.raw`(5+2\sqrt{3})(5-2\sqrt{3})`, String.raw`5^2-(2\sqrt{3})^2`, "25-12", 13],
    [String.raw`(2\sqrt{3}-5)(2\sqrt{3}+5)`, String.raw`(2\sqrt{3})^2-5^2`, "12-25", -13],
    [String.raw`(\sqrt{5}+\sqrt{2})(\sqrt{5}-\sqrt{2})`, String.raw`(\sqrt{5})^2-(\sqrt{2})^2`, "5-2", 3],
    [String.raw`(2+\sqrt{4})(2-\sqrt{4})`, String.raw`2^2-(\sqrt{4})^2`, "4-4", 0]
  ];
  for (const [index, [expression, squares, subtraction, result]] of expected.entries()) {
    const question = questions[index];
    const statement = question.question.match(/\\\(([\s\S]*?)\\\)/)[1];
    const parts = [...statement.matchAll(/-statement-part\}\{(.*?)\}(?=\\class|\}\}$)/g)].map(match => match[1]);
    const [first, second] = expression.split(/(?<=\))(?=\()/);
    assert.deepEqual(parts, [String.raw`\text{Calculer}`, first, second + String.raw`\text{.}`], question.id);
    const steps = [...question.display_answer.direct.matchAll(/-term\}\{(?:\{\}=)?(.*?)\}(?=\\class|\}\\\))/g)]
      .map(match => match[1]);
    assert.deepEqual(steps, [first, second, squares, subtraction, `${result}.`], question.id);
    assert.equal(question.display_answer.direct, question.display_answer.qcm);
    assert.ok(question.renderResponseCorrection().includes(question.display_answer.direct));
    assert.deepEqual(question.answers, [String(result)]);
  }
  const wide = questions.at(-1);
  assert.equal(wide.sourceData.radicalCount, 2);
  assert.match(wide.question, /9[89]\\sqrt\{9[78]\}/);
});

test("la permutation des facteurs conserve les termes, la différence et les choix", () => {
  const options = { radicalCount: 2, coefficientRange: [1, 3], allowedRadicands: [2, 5], allowNegativeResult: true };
  const render = (shuffleFactors, reverseDraw) => {
    const draws = [0, 0, 0.6, ...(shuffleFactors ? [reverseDraw] : [])];
    return createGenerator({ ...options, shuffleFactors })(() => draws.shift() ?? 0.4);
  };
  const original = render(false);
  const unchanged = render(true, .9);
  const swapped = render(true, .1);
  assert.deepEqual(original.sourceData, unchanged.sourceData);
  assert.deepEqual(swapped.sourceData, { ...original.sourceData, factorsReversed: true });
  assert.notEqual(swapped.question, original.question);
  assert.deepEqual(swapped.answers, original.answers);
  assert.deepEqual(swapped.qcmOptions, original.qcmOptions);
  assert.equal(swapped.display_answer.direct.split('{}=')[1], original.display_answer.direct.split('{}=')[1]);
});

test("les couples admissibles sont tous accessibles, y compris les égalités entre écritures distinctes", () => {
  const allowedRadicands = [4, 3, 2, 4];
  const terms = [1, 2, 3].map(coefficient => ({ coefficient, radicand: null, square: coefficient ** 2 }));
  const radicals = [1, 2, 3].flatMap(coefficient => [2, 3, 4].map(radicand => ({
    coefficient, radicand, square: coefficient ** 2 * radicand
  })));
  for (const [radicalCount, radicalPosition, left, right] of [
    [0, "either", terms, terms], [1, "a", radicals, terms], [1, "b", terms, radicals], [2, "either", radicals, radicals]
  ]) {
    for (const [allowNegativeResult, allowZeroResult] of [[false, false], [true, false], [false, true], [true, true]]) {
      const build = createGenerator({
        radicalCount, radicalPosition, coefficientRange: [1, 3], allowedRadicands, allowPerfectSquareRadicands: true,
        allowNegativeResult, allowZeroResult, shuffleFactors: false
      });
      const key = ({ a, b }) => JSON.stringify([a.coefficient, a.radicand, b.coefficient, b.radicand]);
      const expected = left.flatMap(a => right.filter(b => a.square > b.square ||
        (allowZeroResult && a.square === b.square) || (allowNegativeResult && a.square < b.square)).map(b => key({ a, b })));
      const actual = expected.map((_, index) => {
        const draws = [0, 0, (index + .5) / expected.length];
        return key(build.drawData(() => draws.shift()));
      });
      assert.deepEqual(actual.sort(), expected.sort(), [radicalCount, radicalPosition, allowNegativeResult, allowZeroResult].join("/"));
    }
  }
});

test("les cinq profils bornent coefficients, radicandes, produits k²n et soustraction", () => {
  for (const [calculationProfile, coefficientCap, radicandCap, squareCap, resultCap] of [
    ["mental", 10, 9, 100, 100], ["written-easy", 12, 12, 240, 200],
    ["written-intermediate", 20, 20, 750, 600], ["written-hard", 30, 30, 2400, 2000],
    ["calculator", 99, 99, 980000, 980000]
  ]) {
    const options = { calculationProfile, radicalCount: [0, 1, 2], coefficientRange: [1, 1000],
      radicandRange: [1, 1000], allowNegativeResult: true };
    const build = createGenerator(options);
    const random = seeded(98765);
    const data = Array.from({ length: 300 }, () => build.drawData(random));
    assert.deepEqual(new Set(data.map(item => item.radicalCount)), new Set([0, 1, 2]));
    for (const { a, b, result } of data) {
      for (const { coefficient, radicand, square } of [a, b]) {
        assert.ok(coefficient <= coefficientCap);
        assert.equal(square, coefficient ** 2 * (radicand ?? 1));
        if (radicand !== null) assert.ok(radicand <= radicandCap && square <= squareCap && !Number.isInteger(Math.sqrt(radicand)));
      }
      assert.ok(Math.abs(result) <= resultCap);
    }
    assert.throws(() => createGenerator({ ...options, coefficientRange: [coefficientCap + 1, coefficientCap + 1] }), /Aucun couple/);
    assert.throws(() => createGenerator({ ...options, radicalCount: 2, radicandRange: [radicandCap + 1, radicandCap + 1] }), /Aucun couple/);
  }
  const profileEdge = { radicalPosition: "a", coefficientRange: [10, 10], allowedRadicands: [2] };
  assert.throws(() => createGenerator({ ...profileEdge, calculationProfile: "mental" }), /Aucun couple/);
  assert.equal(createGenerator(profileEdge).drawData(constant).result, 100);
  // 15² = 225 est sous le plafond du profil intermédiaire et 15² × 3 = 675 aussi,
  // mais le résultat de 675 − 1 dépasse le plafond de la soustraction.
  const atIntermediate = createGenerator({ calculationProfile: "written-intermediate", radicalPosition: "a",
    coefficientRange: [1, 15], allowedRadicands: [3] });
  assert.ok(Array.from({ length: 1000 }, (_, i) => {
    const draws = [0, 0, i / 1000, 0];
    return atIntermediate.drawData(() => draws.shift());
  }).every(({ a, b }) => a.square !== 675 || b.square >= 75));
});

test("une configuration impossible échoue avant le tirage", () => {
  for (const options of [
    { radicalCount: [] }, { radicalCount: [0, 3] }, { radicalPosition: "premier" },
    { coefficientRange: [0, 3] }, { coefficientRange: [5, 2] }, { radicandRange: [2.5, 5] },
    { allowedRadicands: [] }, { allowedRadicands: [0, 2] }, { allowedRadicands: [2], radicandRange: [2, 2] },
    { allowedRadicands: [1, 4, 9] }, { radicalCount: 1, radicalPosition: "b", coefficientRange: [2, 2] },
    { radicalCount: [0, 1], coefficientRange: [2, 2], radicalPosition: "a" },
    { radicalCount: 2, coefficientRange: [1, 1], allowedRadicands: [3], allowNegativeResult: true },
    { allowZeroResult: "false" }, { calculationProfile: "inconnu" }
  ]) assert.throws(() => createGenerator(options), RangeError, JSON.stringify(options));
  assert.equal(createGenerator({ coefficientRange: [2, 2] }).drawData(constant).b.radicand, null);
  assert.equal(createGenerator({ radicalCount: 0, allowedRadicands: [4] }).drawData(constant).radicalCount, 0);
});

test("la validation exacte et les choix distincts passent par les règles du lecteur", async () => {
  const { questions } = await buildCase(fixture, 17);
  const positive = questions[1], negative = questions[2];
  const check = ({ answers: validAnswers, answerRule }, userInput) =>
    checkAnswerSmart({ userInput, validAnswers, answerRule }).correct;
  for (const value of ["13", "+13", "013", "13,00", "13.0", "26/2", String.raw`\dfrac{26}{2}`]) {
    assert.ok(check(positive, value), value);
  }
  for (const value of ["−13", " -13,00 ", "26/-2"]) assert.ok(check(negative, value), value);
  for (const value of ["-13", "13,00000000000000001", "13 cm", "13/0", "10+3", "25-12", "13^1", ""]) {
    assert.equal(check(positive, value), false, value);
  }
  assert.ok(check(questions[4], "−0,00"));
  assert.deepEqual(positive.qcmOptions.map(option => option.value).sort((a, b) => a - b), [-13, 13, 19, 37]);
  for (const question of questions) {
    assert.equal(new Set(question.qcmOptions.map(option => option.value)).size, 4);
    for (const option of question.qcmOptions) {
      const correct = checkAnswerSmart({ userInput: option.id, validAnswers: [question.qcmAnswer], answerRule: question.qcmAnswerRule }).correct;
      assert.equal(correct, option.value === question.sourceData.result);
    }
  }
});

const decimalMental = { radicalCount: 0, calculationProfile: "mental", integerSquareStrategy: "decimal" };

test("les cinq calculs mentaux demandés et les deux énoncés ont des corrections exactes", async () => {
  const integers = parameterCases.find(({ id }) => id === "difference-carres-entiers");
  const { questions } = await buildCase(integers, 17);
  assert.deepEqual(questions.map(q => q.answers[0]), ["399", "2496", "9991", "39984", "999975", "2496", "143999900"]);
  const [first, explicit, , , thousands, numeric, largest] = questions;
  assert.match(first.question, /\(20\+1\)/);
  assert.match(explicit.question, /\(50\+2\).*\(50-2\)/);
  assert.match(numeric.question, /48\\times 52/);
  const steps = question => [...question.display_answer.direct.matchAll(/-term\}\{(?:\{\}=)?(.*?)\}(?=\\class|\}\\\))/g)]
    .map(match => match[1]);
  assert.deepEqual(steps(numeric), [String.raw`48\times 52`, "(50-2)", "(50+2)", "50^2-2^2", "2~500-4", "2~496."]);
  assert.deepEqual(steps(thousands).slice(-3), ["1~000^2-5^2", "1~000~000-25", "999~975."]);
  assert.deepEqual(steps(largest).slice(-3), ["12~000^2-10^2", "144~000~000-100", "143~999~900."]);
});

test("les domaines par rôle, les profils et les limites de la soustraction restent indépendants", () => {
  const options = { ...decimalMental, integerTermRange: { a: [20, 200], b: [1, 4] },
    integerSquareFamilies: { a: ["hundreds"], b: ["usual"] } };
  const build = createGenerator(options);
  const replay = () => { const random = seeded(2026); return Array.from({ length: 60 }, () => build.drawData(random)); };
  const sample = replay();
  assert.deepEqual(replay(), sample);
  assert.deepEqual(new Set(sample.map(({ a }) => a.coefficient)), new Set([100, 200]));
  assert.deepEqual(new Set(sample.map(({ b }) => b.coefficient)), new Set([1, 2, 3, 4]));
  const fixed = (a, b, options = {}) => ({ ...decimalMental, allowedIntegerTerms: { a: [a], b: [b] }, ...options });
  for (const invalid of [fixed(370, 2), fixed(100, 11), fixed(50, 3, { mentalSmallTermMax: 2 }),
    fixed(95, 4), fixed(95, 6, { integerSquareFamilies: { a: ["ending-five"] } }),
    fixed(50, 2, { calculationProfile: "written-easy" }), fixed(50, 2, { integerSquareStrategy: "ordinary" }),
    { ...options, allowedIntegerTerms: { a: [100] } }, { ...options, integerTermRange: { c: [1, 2] } }
  ]) assert.throws(() => createGenerator(invalid), RangeError);
  assert.equal(createGenerator(fixed(95, 4, { integerSquareFamilies: { a: ["ending-five"] } })).drawData(constant).result, 9009);
  assert.equal(createGenerator(fixed(2, 100, { allowNegativeResult: true })).drawData(constant).result, -9996);
  const mixed = createGenerator({ radicalCount: 1, radicalPosition: "b", coefficientRange: [2, 2],
    allowedIntegerTerms: { a: [5, 5] }, allowedRadicands: [3] }).drawData(constant);
  assert.equal(mixed.a.coefficient, 5);
  assert.equal(mixed.b.coefficient, 2);
  for (const [calculationProfile, a, b, result] of [
    ["mental", 10, 4, 84], ["written-easy", 12, 3, 135], ["written-intermediate", 20, 11, 279],
    ["written-hard", 30, 13, 731], ["calculator", 90, 7, 8051]
  ]) assert.equal(createGenerator({ radicalCount: 0, calculationProfile,
    allowedIntegerTerms: { a: [a], b: [b] } }).drawData(constant).result, result);
});

test("la forme numérique écarte les facteurs triviaux et le mélange conserve les mêmes données", () => {
  for (const [a, b] of [[3, 2], [3, 3], [3, 4]]) {
    assert.throws(() => createGenerator({ radicalCount: 0, statementForm: "numeric",
      allowedIntegerTerms: { a: [a], b: [b] }, allowNegativeResult: true, allowZeroResult: true }), /Aucun couple/);
  }
  assert.throws(() => createGenerator({ radicalCount: [0, 1], statementForm: "numeric" }), /radicalCount=0/);
  const options = { ...decimalMental, allowedIntegerTerms: { a: [50], b: [2] } };
  const explicit = createGenerator(options)(constant);
  const numeric = createGenerator({ ...options, statementForm: "numeric" })(constant);
  const mixed = createGenerator({ ...options, statementForm: "mixed" });
  assert.deepEqual(numeric.sourceData, explicit.sourceData);
  assert.deepEqual(numeric.qcmOptions, explicit.qcmOptions);
  assert.equal(JSON.stringify(mixed(constant)), JSON.stringify(numeric));
  const draws = [0, 0, 0, 0, .9, 0, 0, 0];
  assert.equal(JSON.stringify(mixed(() => draws.shift())), JSON.stringify(explicit));
  assert.match(createGenerator({ radicalCount: 0, allowedIntegerTerms: { a: [3], b: [2] },
    statementForm: "mixed" })(constant).question, /\(3\+2\)/);
});

test("étude de 10 000 questions du modèle DNB et préservation de leur empreinte avant extension", t => {
  const draw = seeded(2026);
  let calls = 0;
  const random = () => { calls++; return draw(); };
  const hash = createHash("sha256");
  const distribution = { configurations: {}, signs: {}, profiles: {}, permutation: {}, secours: 0 };
  const examples = new Map();
  const answers = new Set();
  for (let index = 0; index < 10000; index++) {
    const question = model.generate(random);
    hash.update(JSON.stringify([calls, question]) + "\n");
    const { a, b, result, radicalCount, calculationProfile, factorsReversed, fallback } = question.sourceData;
    const configuration = radicalCount === 1 ? (a.radicand === null ? "1 (b)" : "1 (a)") : String(radicalCount);
    const sign = result < 0 ? "négatif" : result > 0 ? "positif" : "nul";
    for (const [counts, key] of [[distribution.configurations, configuration], [distribution.signs, sign],
      [distribution.profiles, calculationProfile], [distribution.permutation, factorsReversed ? "inversés" : "directs"]]) {
      counts[key] = (counts[key] ?? 0) + 1;
    }
    distribution.secours += Number(Boolean(fallback));
    examples.set(`${configuration}/${calculationProfile}`, question.sourceData);
    answers.add(result);
    assert.equal(result, a.coefficient ** 2 * (a.radicand ?? 1) - b.coefficient ** 2 * (b.radicand ?? 1));
    assert.equal(new Set(question.qcmOptions.map(option => option.value)).size, 4);
  }
  assert.equal(examples.size, 8);
  assert.equal(calls, 80000);
  assert.equal(hash.digest("hex"), "63736d2ef116c71f9edad9c042a61fac860df15dd9fe34746ed4a286a64083c6");
  assert.ok(answers.size > 200);
  assert.equal(distribution.secours, 0);
  assert.equal(distribution.signs.nul, undefined);
  for (const count of Object.values(distribution.profiles)) assert.ok(count > 4700 && count < 5300);
  for (const count of Object.values(distribution.signs)) assert.ok(count > 4700 && count < 5300);
  for (const key of ["0", "2"]) assert.ok(distribution.configurations[key] > 3050 && distribution.configurations[key] < 3600);
  for (const key of ["1 (a)", "1 (b)"]) assert.ok(distribution.configurations[key] > 1450 && distribution.configurations[key] < 1850);
  t.diagnostic(JSON.stringify({ ...distribution, resultsDistincts: answers.size }));
});
