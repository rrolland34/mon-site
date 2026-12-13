import test from "node:test";
import assert from "node:assert/strict";
import { readProofRational } from "../core/proofRational.js";
import { customDnbQuestionGenerators } from "../exercices/generators/dnbCustomQuestionGenerators.js";
import { createFractionSumGenerator } from "../exercices/generators/fractionSum.js";
import { buildCase, parameterCases, seeded } from "./fixtures/mathJaxCases.mjs";

const accepts = (question, userInput) =>
  question.answerRule.validate({ userInput, validAnswers: question.answers }).valid;
const gcd = (a, b) => b === 0 ? Math.abs(a) : gcd(b, a % b);
const profileLimits = {
  mental: [9, 8, 12, 3, 18, 24, 6],
  "written-easy": [12, 10, 30, 5, 35, 50, 12],
  "written-intermediate": [16, 14, 60, 8, 80, 120, 24],
  "written-hard": [22, 20, 132, 12, 180, 250, 60],
  calculator: [30, 30, 400, 25, 600, 900, 400]
};

test("les quatre relations et les quatre configurations de signes pour les deux opérations", () => {
  for (const [relation, denominators] of [
    ["equal", [4]], ["multiple", [3, 6]], ["coprime", [4, 5]], ["non-coprime", [8, 12]]
  ]) {
    for (const operation of ["add", "subtract"]) for (const signs of ["++", "+-", "-+", "--"]) {
      const build = createFractionSumGenerator({
        allowedOperations: [operation], denominatorRelations: [relation], allowedDenominators: denominators,
        signPatterns: [signs], allowNegativeOperands: true, allowNegativeResult: true, allowZeroResult: true
      });
      for (let seed = 0; seed < 16; seed++) {
        const q = build(seeded(seed * 120319));
        const { left, right, raw, result } = q.sourceData;
        const [a, b] = left.map(Number), [c, d] = right.map(Number);
        const sign = operation === "add" ? 1 : -1;
        assert.equal(q.sourceData.operation, operation);
        assert.equal(q.sourceData.relation, relation);
        assert.ok(denominators.includes(b) && denominators.includes(d));
        assert.equal([a, c].map(n => n < 0 ? "-" : "+").join(""), signs);
        assert.equal(gcd(a, b), 1);
        assert.equal(gcd(c, d), 1);
        assert.equal(Number(raw[1]), b * d / gcd(b, d));
        assert.equal(Number(raw[0]), a * Number(raw[1]) / b + sign * c * Number(raw[1]) / d);
        assert.equal(Number(result[0]) * b * d, (a * d + sign * b * c) * Number(result[1]));
        assert.equal(gcd(...result.map(Number)), 1);
        assert.equal(q.question.includes(String.raw`\bigl(-\dfrac`), signs[1] === "-");
        assert.equal(accepts(q, q.answers[0]), true);
        const values = q.qcmOptions.map(option => readProofRational(option.text));
        assert.equal(values.length, 4);
        for (const [i, x] of values.entries()) for (const y of values.slice(i + 1)) {
          assert.notEqual(x.numerator * y.denominator, y.numerator * x.denominator);
        }
        const correct = readProofRational(q.qcmOptions.find(option => option.id === q.qcmAnswer).text);
        assert.equal(correct.numerator * BigInt(result[1]), correct.denominator * BigInt(result[0]));
      }
    }
  }
});

test("profils, exactitude et reproductibilité sur 4 096 graines réparties entre les cinq profils", () => {
  for (const [profileIndex, [profile, limits]] of Object.entries(profileLimits).entries()) {
    const [maxD, maxN, maxLCM, maxFactor, maxScaled, maxRaw, maxSimplification] = limits;
    const build = createFractionSumGenerator({
      calculationProfile: profile, allowImproperFractions: true, allowNegativeOperands: true, allowNegativeResult: true,
      allowZeroResult: true, irreducibleOperands: false
    });
    const seenOperations = new Set(), seenSigns = new Set(), seenRelations = new Set();
    for (let seed = profileIndex; seed < 4096; seed += 5) {
      const key = seed * 104729;
      const data = build.drawData(seeded(key));
      assert.deepEqual(data, build.drawData(seeded(key)));
      const { left, right, raw, result, leftFactor, rightFactor } = data;
      seenOperations.add(data.operation);
      seenRelations.add(data.relation);
      seenSigns.add([left, right].map(({ numerator }) => numerator < 0n ? "-" : "+").join(""));
      assert.equal(data.calculationProfile, profile);
      assert.ok(raw.denominator <= maxLCM);
      for (const [operand, factor] of [[left, leftFactor], [right, rightFactor]]) {
        assert.ok(operand.denominator >= 2 && operand.denominator <= maxD);
        assert.ok(operand.numerator !== 0n && Math.abs(Number(operand.numerator)) <= maxN);
        assert.ok(factor <= maxFactor && Math.abs(Number(operand.numerator * factor)) <= maxScaled);
        assert.equal(operand.denominator * factor, raw.denominator);
      }
      assert.ok(Math.abs(Number(raw.numerator)) <= maxRaw);
      assert.equal(result.numerator * raw.denominator, raw.numerator * result.denominator);
      assert.ok(result.denominator === 1n || raw.denominator / result.denominator <= maxSimplification);
    }
    assert.equal(seenOperations.size, 2);
    assert.equal(seenSigns.size, 4);
    assert.equal(seenRelations.size, 4);
  }
});

test("PPCM, liste ou intervalle, simplification et forme de réponse sont indépendants", () => {
  for (const requireSimplification of [true, false]) for (const requireIrreducible of [true, false]) {
    const q = createFractionSumGenerator({
      allowedOperations: ["add"], allowedDenominators: { min: 4, max: 4 }, numeratorRange: { min: 1, max: 1 },
      requireSimplification, requireIrreducible, allowIntegerResult: false
    })(seeded(17));
    assert.deepEqual(q.sourceData.raw, ["2", "4"]);
    assert.equal(accepts(q, "1/2"), true);
    assert.equal(accepts(q, "2/4"), !requireIrreducible);
    assert.equal(accepts(q, "0,5"), false);
    assert.equal(accepts(q, "1/3"), false);
    assert.equal(accepts(q, "1/2 kg"), false);
  }
  const reduced = createFractionSumGenerator({
    allowedOperations: ["add"], allowedDenominators: [4, 5], denominatorRelations: ["coprime"], maxLCM: 20,
    numeratorRange: [1, 1], requireIrreducible: false
  })(seeded(17));
  assert.deepEqual(reduced.sourceData.raw, ["9", "20"]);
  assert.equal(accepts(reduced, "18/40"), true);
});

test("entiers, zéro, formes équivalentes et signe moins Unicode", () => {
  const cases = [
    ["add", [3, 3], true, "2", ["2", "2/1"], ["4/2", "8/4"], ["3", "2,0"]],
    ["subtract", [2, 2], true, "0", ["0", "0/1"], ["0/2"], ["1", "0,0"]],
    ["subtract", [2, 2], false, "0/1", ["0/1"], ["0/2"], ["0", "0,0"]]
  ];
  for (const [operation, numeratorRange, allowIntegerResult, expected, both, loose, neither] of cases) {
    for (const requireIrreducible of [true, false]) {
      const q = createFractionSumGenerator({
        allowedOperations: [operation], allowedDenominators: [3], numeratorRange,
        irreducibleOperands: false, allowZeroResult: true, allowIntegerResult, requireIrreducible
      })(seeded(17));
      assert.deepEqual(q.answers, [expected]);
      for (const answer of both) assert.equal(accepts(q, answer), true);
      for (const answer of loose) assert.equal(accepts(q, answer), !requireIrreducible);
      for (const answer of neither) assert.equal(accepts(q, answer), false);
    }
  }
  const negative = createFractionSumGenerator({
    allowedOperations: ["add"], allowedDenominators: [4], numeratorRange: [1, 1],
    allowNegativeOperands: true, signPatterns: ["--"], allowNegativeResult: true
  })(seeded(17));
  for (const answer of ["-1/2", "−1/2", String.raw`-\dfrac{1}{2}`]) assert.equal(accepts(negative, answer), true);
  for (const answer of ["-0,5", "1/2", "–1/2", "-1/0", "-2/4", "(-1)^1/2"]) assert.equal(accepts(negative, answer), false);
});

test("contraintes impossibles explicites, opérandes impropres et nuls sur demande", () => {
  for (const [parameters, message] of [
    [{ allowedDenominators: [0, 3] }, /allowedDenominators/],
    [{ allowedDenominators: [3.5] }, /allowedDenominators/],
    [{ allowedDenominators: [40] }, /Aucun tirage/],
    [{ maxLCM: 0 }, /PPCM/],
    [{ numeratorRange: [-1, 1] }, /numeratorRange/],
    [{ calculationProfile: "inconnu" }, /Profil/],
    [{ allowedOperations: ["multiply"] }, /allowedOperations/],
    [{ signPatterns: ["--"] }, /signPatterns/],
    [{ requireIrreducible: "false" }, /booléen/],
    [{ denominatorRelations: ["coprime"], allowedDenominators: [4, 5], maxLCM: 19 }, /Aucun tirage/],
    [{ denominatorRelations: ["equal", "coprime"], allowedDenominators: [4] }, /Relation impossible/],
    [{ allowedDenominators: [4, 5], denominatorRelations: ["coprime"], requireSimplification: true }, /Aucun tirage/],
    [{ allowedOperations: ["subtract"], allowedDenominators: [7], numeratorRange: [2, 2] }, /Aucun tirage/],
    [{ allowedOperations: ["add"], allowedDenominators: [7], numeratorRange: [8, 8] }, /Aucun tirage/],
    [{ allowedOperations: ["add"], allowedDenominators: [4], numeratorRange: [2, 2], irreducibleOperands: false,
      allowIntegerResult: false }, /Aucun tirage/]
  ]) assert.throws(() => createFractionSumGenerator(parameters), message);
  const settings = { allowedOperations: ["add"], allowedDenominators: [7], numeratorRange: [8, 8] };
  assert.deepEqual(createFractionSumGenerator({ ...settings, allowImproperFractions: true })(seeded(17)).answers, ["16/7"]);
  const zero = createFractionSumGenerator({
    allowedOperations: ["add"], allowedDenominators: [9], numeratorRange: [0, 0],
    irreducibleOperands: false, allowZeroResult: true
  })(seeded(17));
  assert.deepEqual(zero.sourceData.left, ["0", "9"]);
  assert.deepEqual(zero.answers, ["0"]);
});

test("témoins indépendants des énoncés, propositions et chaînes de correction MathJax", async () => {
  const fixture = parameterCases.find(({ id }) => id === "fractions-sommes-variantes");
  const { questions } = await buildCase(fixture, 17);
  const [same, multiple, coprime, common, plusNegative, integer, zero] = questions;
  assert.deepEqual(questions.map(q => q.sourceData.relation), [
    "equal", "multiple", "coprime", "non-coprime", "coprime", "equal", "equal"
  ]);
  const prose = question => [...question.question.matchAll(/\\text\{([^}]+)\}/g)].map(match => match[1]).join(" ");
  assert.match(prose(same), /Donner le résultat sous forme d’une fraction irréductible/);
  assert.match(prose(multiple), /Donner le résultat sous forme d’une fraction ou d’un nombre entier/);
  assert.ok(same.question.includes(String.raw`\dfrac{1}{4}+\dfrac{1}{4}.`));
  assert.equal(same.display_answer.direct,
    String.raw`<span class="dnb-fraction-sum-formula">\(\class{dnb-fraction-sum-chain}{\class{dnb-fraction-sum-term}{\dfrac{1}{4}+\dfrac{1}{4}}\class{dnb-fraction-sum-term}{{}=\dfrac{2}{4}}\class{dnb-fraction-sum-term}{{}=\dfrac{1}{2}.}}\)</span>`);
  assert.deepEqual(new Set(same.qcmOptions.map(({ text }) => text)),
    new Set([String.raw`\(\dfrac{1}{2}\)`, String.raw`\(\dfrac{1}{4}\)`, String.raw`\(\dfrac{0}{1}\)`, String.raw`\(-\dfrac{1}{2}\)`]));
  assert.match(multiple.display_answer.direct, /-\\bigl\(-\\dfrac[^=]+\{\}=\\dfrac[^=]+\+\\dfrac/);
  assert.match(plusNegative.display_answer.direct, /\+\\bigl\(-\\dfrac[^=]+\{\}=\\dfrac[^=]+-\\dfrac/);
  assert.deepEqual(integer.answers, ["2"]);
  assert.deepEqual(zero.answers, ["0/1"]);
  for (const q of [same, multiple, coprime, common, plusNegative, integer, zero]) {
    assert.deepEqual(q.progressiveCorrection.steps, [{ html: q.display_answer.direct }]);
  }
});

test("les deux modèles DNB publient les deux profils de calcul et partagent leurs réglages", () => {
  const models = customDnbQuestionGenerators.filter(({ id }) => /fraction-(addition|subtraction)$/.test(id));
  assert.equal(models.length, 2);
  for (const [index, model] of models.entries()) {
    assert.deepEqual(model.profiles, ["Générale", "Professionnelle"]);
    assert.equal(model.title, "Calcul numérique");
    assert.equal(model.subtitle, index ? "Soustraction de fractions" : "Addition de fractions");
    assert.deepEqual(model.calculationProfiles, ["mental", "written-easy"]);
    const data = Array.from({ length: 64 }, (_, seed) => model.generate(seeded(seed * 104729)).sourceData);
    assert.deepEqual(new Set(data.map(item => item.calculationProfile)), new Set(model.calculationProfiles));
    assert.deepEqual(new Set(data.map(item => item.operation)), new Set([index ? "subtract" : "add"]));
    assert.equal(new Set(data.map(item => item.relation)).size, 4);
    assert.ok(data.some(({ result }) => BigInt(result[0]) < 0n));
    assert.ok(data.some(({ result }) => BigInt(result[0]) > 0n));
    for (const profile of model.calculationProfiles) {
      assert.ok(data.some(({ calculationProfile, left, right }) => calculationProfile === profile &&
        [left, right].some(([n, d]) => Math.abs(Number(n)) > Number(d))));
    }
  }
});
