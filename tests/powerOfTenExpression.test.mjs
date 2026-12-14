import test from "node:test";
import assert from "node:assert/strict";
import { checkAnswerSmart } from "../core/correcteur.js";
import { createPowerOfTenExpressionGenerator } from "../exercices/generators/powerOfTenExpression.js";
import { customDnbQuestionGenerators } from "../exercices/generators/dnbCustomQuestionGenerators.js";
import { buildCase, parameterCases, seeded } from "./fixtures/mathJaxCases.mjs";

// Témoin indépendant de la conversion de chaque terme et du résultat.
function scaled(value, exponent = 0) {
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole + fraction) * 10n ** BigInt(12 + exponent - fraction.length);
}

const check = (question, userInput) => checkAnswerSmart({
  userInput, validAnswers: question.answers, answerRule: question.answerRule
}).correct;

test("les cinq profils produisent des questions exactes et reproductibles sur 2 500 graines", () => {
  const limits = {
    mental: [3, 2, 3, 1, 3, 2, 4, 2],
    "written-easy": [4, 3, 5, 2, 4, 4, 5, 4],
    "written-intermediate": [4, 4, 7, 2, 6, 6, 7, 6],
    "written-hard": [4, 5, 9, 2, 7, 7, 8, 8],
    calculator: [4, 6, 12, 3, 8, 9, 9, 17]
  };
  for (const [profile, [count, exponent, span, places, whole, decimals, resultWhole, overlap]] of Object.entries(limits)) {
    const build = createPowerOfTenExpressionGenerator({
      calculationProfile: profile, allowNegativeCoefficients: true, allowNegativeResult: true
    });
    const seen = new Set(), sorts = new Set();
    for (let seed = 0; seed < 500; seed++) {
      const randomSeed = seed * 97987;
      const { sourceData: data, qcmOptions, qcmAnswer, answers } = build(seeded(randomSeed));
      assert.deepEqual(data, build.drawData(seeded(randomSeed)));
      const { terms, result } = data;
      seen.add(terms.length);
      assert.ok(terms.length >= 2 && terms.length <= count);
      const exponents = terms.map(term => term.exponent);
      assert.equal(new Set(exponents).size, terms.length);
      assert.ok(Math.max(...exponents) - Math.min(...exponents) <= span);
      assert.ok(terms.every(term => Math.abs(term.exponent) <= exponent));
      assert.ok(data.overlap <= overlap);
      const signed = terms.map(({ coefficient, exponent, operation, value }) => {
        const [left, right = ""] = value.replace("-", "").split(".");
        assert.ok(left.length <= whole && right.length <= decimals);
        assert.ok((coefficient.split(".")[1] ?? "").length <= places);
        assert.equal(scaled(coefficient, exponent), scaled(value));
        if (operation) sorts.add(operation);
        return (operation === "subtract" ? -1n : 1n) * scaled(value);
      });
      assert.equal(terms[0].operation, null);
      assert.ok(signed.every(value => !signed.includes(-value)));
      assert.equal(signed.reduce((a, b) => a + b), scaled(result));
      assert.notEqual(scaled(result), 0n);
      assert.ok(result.replace("-", "").split(".")[0].length <= resultWhole);
      assert.equal(answers[0], result);
      assert.equal(qcmOptions.find(option => option.id === qcmAnswer).value, result);
      assert.equal(new Set(qcmOptions.map(option => scaled(option.value))).size, 4);
    }
    assert.deepEqual([...seen].sort(), [2, 3, 4].filter(n => n <= count));
    assert.equal(sorts.size, 2);
  }
});

test("exposants explicites de 0 et 1, écritures naturelles et forme de réponse décimale", async () => {
  const fixture = parameterCases.find(item => item.id === "puissances-dix-expressions");
  const { questions: [explicit] } = await buildCase(fixture, 17);
  assert.deepEqual(explicit.answers, ["22"]);
  assert.match(explicit.question, /10\^\{0\}/);
  assert.match(explicit.question, /10\^\{1\}/);
  assert.match(explicit.display_answer.direct, /\{\}=22\./);
  assert.equal((explicit.display_answer.direct.match(/\\\(/g) ?? []).length, 1);
  assert.equal(check(explicit, "22"), true);
  assert.equal(check(explicit, "22,0"), false);
  const natural = createPowerOfTenExpressionGenerator({
    termCount: 2, allowedExponents: [0, 1], coefficientRange: [1, 1],
    allowedOperations: ["add"]
  })(seeded(17));
  assert.deepEqual(natural.answers, ["11"]);
  assert.doesNotMatch(natural.question, /10\^\{[01]\}|1\\times/);
  const options = {
    termCount: 2, allowedExponents: [-2, 0], allowedOperations: ["add"],
    coefficientRange: ["2,1", "2,1"], coefficientDecimalPlaces: [1]
  };
  for (const requireCanonicalDecimal of [false, true]) {
    const question = createPowerOfTenExpressionGenerator({ ...options, requireCanonicalDecimal })(seeded(17));
    assert.deepEqual(question.answers, ["2.121"]);
    for (const input of ["2,121", "2.121", "02,121"]) assert.equal(check(question, input), true);
    assert.equal(check(question, "2,1210"), !requireCanonicalDecimal);
    for (const bad of ["2.12100000000000000000008", "2121/1000", "2.121e0", "2,121kg", "2,1+0,021", "2,122"]) {
      assert.equal(check(question, bad), false, bad);
    }
  }
});

test("annulations détectées après changement d’écriture et résultat nul contrôlé séparément", () => {
  const zeroOptions = {
    termCount: 2, allowedExponents: [0], coefficientRange: [2, 2],
    allowedOperations: ["subtract"], allowRepeatedExponents: true, allowZeroResult: true
  };
  assert.throws(() => createPowerOfTenExpressionGenerator(zeroOptions), /Aucun tirage/);
  const zero = createPowerOfTenExpressionGenerator({ ...zeroOptions, allowTrivialCancellation: true })(seeded(17));
  assert.equal(zero.answers[0], "0");
  assert.equal(check(zero, "0,00"), true);
  assert.throws(() => createPowerOfTenExpressionGenerator({
    ...zeroOptions, allowZeroResult: false, allowTrivialCancellation: true
  }), /Aucun tirage/);
  const draw = createPowerOfTenExpressionGenerator({
    termCount: 2, allowedExponents: [0, 1], coefficientRange: [1, 10], coefficientDecimalPlaces: [0],
    allowedOperations: ["subtract"], allowZeroResult: true, allowNegativeResult: true
  });
  for (let seed = 0; seed < 300; seed++) {
    const { terms, result } = draw.drawData(seeded(seed * 72533));
    assert.notEqual(terms[0].value, terms[1].value);
    assert.notEqual(result, "0");
  }
});

test("résultat nul sans paire qui s’annule et moins Unicode", () => {
  const zero = createPowerOfTenExpressionGenerator({
    termCount: 3, allowedExponents: [0], coefficientRange: [1, 2],
    allowedOperations: ["subtract"], allowRepeatedExponents: true, allowZeroResult: true
  });
  const samples = Array.from({ length: 60 }, (_, i) => zero.drawData(seeded(i * 50021)));
  assert.ok(samples.some(({ result }) => result === "0"));
  const build = createPowerOfTenExpressionGenerator({
    termCount: 2, allowedExponents: [-1], coefficientRange: [2, 2],
    allowedOperations: ["add"], allowRepeatedExponents: true, allowNegativeCoefficients: true, allowNegativeResult: true
  });
  const negative = Array.from({ length: 30 }, (_, i) => build(seeded(i * 80289))).find(q => q.answers[0] === "-0.4");
  assert.ok(negative);
  assert.ok(negative.question.includes("-addend}{{}-2\\times 10^{-1}"));
  assert.doesNotMatch(negative.display_answer.direct, /\\bigl/);
  assert.equal(check(negative, "−0,40"), true);
  assert.equal(check(negative, "–0,40"), false);
});

test("simplifier les signes change uniquement le rendu, avec ou sans puissance explicite", async () => {
  const fixture = parameterCases.find(item => item.id === "puissances-dix-signes");
  const { questions: [natural, explicit] } = await buildCase(fixture, 17);
  assert.deepEqual(natural.sourceData.terms.map(t => [t.coefficient, t.exponent, t.operation]),
    [["6.8", -1, null], ["4.4", 0, "add"], ["-7.7", 2, "add"]]);
  assert.deepEqual(natural.answers, ["-764.92"]);
  const stages = q => q.display_answer.direct.split("\\class{dnb-power-expression-term}").slice(1);
  assert.equal(stages(natural).length, 3);
  assert.equal(stages(explicit).length, 4);
  assert.ok(stages(natural)[0].includes("-addend}{{}-7{,}7\\times 10^{2}"));
  assert.ok(stages(explicit)[0].includes("-addend}{{}+\\bigl(-7{,}7\\times 10^{2}\\bigr)"));
  assert.ok(stages(explicit)[1].includes("-addend}{{}-7{,}7\\times 10^{2}"));
  assert.ok(stages(natural)[1].includes("-addend}{0{,}68}\\class{dnb-power-expression-addend}{{}+4{,}4}"));
  assert.ok(stages(natural)[1].includes("-addend}{{}-770}"));
  assert.ok(stages(natural)[2].includes("{}=-764{,}92."));
  assert.deepEqual(natural.qcmOptions, explicit.qcmOptions);
  for (const exponent of [0, 2]) {
    const config = {
      termCount: 2, allowedExponents: [exponent], allowRepeatedExponents: true, coefficientRange: ["4.4", "4.4"],
      allowNegativeCoefficients: true, allowNegativeResult: true, allowZeroResult: true, allowTrivialCancellation: true
    };
    const plain = createPowerOfTenExpressionGenerator(config);
    const grouped = createPowerOfTenExpressionGenerator({ ...config, simplifySigns: false });
    const seen = new Set();
    for (let i = 0; i < 100; i++) {
      const seed = i * 97531;
      const a = plain(seeded(seed)), b = grouped(seeded(seed));
      const [left, right] = a.sourceData.terms;
      const negative = right.coefficient.startsWith("-");
      const minus = right.operation === "subtract";
      seen.add([left.coefficient, right.coefficient, right.operation].join());
      assert.deepEqual([a.sourceData, a.answers, a.qcmOptions], [b.sourceData, b.answers, b.qcmOptions]);
      assert.ok(a.question.includes("-addend}{" + (left.coefficient.startsWith("-") ? "-" : "") + "4{,}4"));
      assert.ok(a.question.includes("-addend}{{}" + (negative !== minus ? "-" : "+") + "4{,}4"));
      assert.equal(b.question.includes("-addend}{{}" + (minus ? "-" : "+") + "\\bigl(-4{,}4"), negative);
      assert.equal(a.question.includes("\\bigl"), false);
    }
    assert.equal(seen.size, 8);
  }
});

test("répétition facultative, intervalles et configurations impossibles", () => {
  const build = createPowerOfTenExpressionGenerator({
    termCount: [2, 3], exponentRange: { min: -2, max: 1 }, allowedExponents: [-2, -1, 0, 1, 3],
    coefficientRange: { min: "1.1", max: "1.1" }, coefficientDecimalPlaces: 1, allowRepeatedExponents: true,
    allowNegativeResult: true
  });
  const cases = Array.from({ length: 100 }, (_, seed) => build.drawData(seeded(seed * 115733)));
  assert.ok(cases.some(({ terms }) => new Set(terms.map(term => term.exponent)).size < terms.length));
  assert.ok(cases.some(({ terms }) => new Set(terms.map(term => term.exponent)).size === terms.length));
  assert.ok(cases.every(({ terms }) => terms.every(term => term.exponent >= -2 && term.exponent <= 1)));
  for (const options of [
    { termCount: 5 }, { termCount: 4, calculationProfile: "mental" },
    { termCount: 3, allowedExponents: [0, 1] }, { exponentRange: [3, -1] },
    { allowedExponents: [] }, { coefficientRange: [0, 0] }, { coefficientRange: [9, 1] },
    { calculationProfile: "mental", coefficientDecimalPlaces: 2 }, { allowedOperations: ["multiply"] },
    { termCount: 2, allowedExponents: [0, 1], coefficientDecimalPlaces: 0, allowIntegerResult: false }
  ]) assert.throws(() => createPowerOfTenExpressionGenerator(options), RangeError);
});

test("le modèle DNB commun aux deux profils utilise ses réglages et ses deux profils de calcul", () => {
  const model = customDnbQuestionGenerators.find(item => item.id === "dnb.power-of-ten-expression");
  assert.deepEqual(model.profiles, ["Générale", "Professionnelle"]);
  assert.deepEqual(model.calculationProfiles, ["mental", "written-easy"]);
  const random = seeded(20261214);
  const data = Array.from({ length: 500 }, () => model.generate(random).sourceData);
  assert.deepEqual(new Set(data.map(item => item.calculationProfile)), new Set(model.calculationProfiles));
  assert.deepEqual(new Set(data.flatMap(item => item.terms.map(term => term.exponent))), new Set([-3, -2, -1, 0, 1, 2, 3]));
  assert.ok(data.some(({ terms }) => terms.length === 4));
  assert.ok(data.some(({ terms }) => new Set(terms.map(term => term.exponent)).size < terms.length));
  assert.ok(data.every(({ terms }) => terms.every(({ coefficient }) => {
    const absolute = scaled(coefficient.replace("-", ""));
    return absolute >= scaled("1") && absolute <= scaled("9.99");
  })));
});
