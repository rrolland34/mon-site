import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createDnbBank, getDnbDomains, getDnbPools, generateDnbSeries } from "../core/dnbGenerator.js";
import { getDnbSources } from "../core/exerciseLoader.js";
import { customDnbQuestionGenerators } from "../exercices/generators/dnbCustomQuestionGenerators.js";

const sources = getDnbSources();
const fixedBank = createDnbBank(sources);
const pilots = customDnbQuestionGenerators;
const bank = createDnbBank(sources, pilots);

function seeded(state) {
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

for (const [profiles, counts] of [
  [["Générale"], [136, 29, 107]],
  [["Professionnelle"], [63, 17, 46]],
  [["Générale", "Professionnelle"], [182, 29, 153]]
]) {
  for (const [index, nature] of ["all", "random", "fixed"].entries()) {
    test(`réservoir ${profiles.join(" + ")} / ${nature}`, () => {
      const sourceSet = new Set(profiles);
      const available = getDnbDomains(bank, sourceSet, nature);
      const domains = new Map([...available.keys()].map(title => [title, new Set()]));
      const criteria = { sources: sourceSet, nature, domains, count: counts[index] };
      const entries = [...getDnbPools(bank, criteria).values()].flat();
      assert.equal(entries.length, criteria.count);
      if (!entries.length) return assert.throws(() => generateDnbSeries(bank, criteria));
      const result = generateDnbSeries(bank, criteria, seeded(2026));
      assert.equal(result.questions.length, entries.length);
      const fixed = entries.filter(entry => entry.nature === "fixed").map(entry => entry.question);
      assert.deepEqual(new Set(result.questions.filter(q => q.dataNature !== "random")), new Set(fixed));
      const ids = result.questions.filter(q => q.dataNature === "random").map(q => q.id);
      assert.equal(new Set(ids).size, ids.length);
      assert.deepEqual(new Set(ids), new Set(entries.filter(entry => entry.nature === "random").map(entry => entry.generatorId)));
    });
  }
}

test("les sous-domaines masqués contribuent zéro sans élargir le tirage ni bloquer les autres domaines", () => {
  const hidden = new Set(["Angle supplémentaire"]);
  const criteria = {
    sources: new Set(["Générale"]), nature: "fixed", count: 1,
    domains: new Map([["Géométrie", hidden], ["Probabilités", new Set()]])
  };
  assert.equal(getDnbPools(bank, criteria).get("Géométrie").length, 0);
  assert.equal(generateDnbSeries(bank, criteria, seeded(1)).questions[0].title, "Probabilités");
  criteria.nature = "random";
  assert.equal(generateDnbSeries(bank, criteria, seeded(1)).questions[0].id, "dnb.supplementary-angle");
  assert.deepEqual([...hidden], ["Angle supplémentaire"]);
});

test("tirages fixes identiques à la banque historique, y compris les appels aléatoires", () => {
  const sourceSet = new Set(["Générale", "Professionnelle"]);
  const domains = new Map([...getDnbDomains(fixedBank, sourceSet).keys()].map(title => [title, new Set()]));
  const criteria = { sources: sourceSet, domains, count: 20 };
  const draw = (bank, criteria, seed) => {
    const random = seeded(seed);
    let calls = 0;
    const series = generateDnbSeries(bank, criteria, () => { calls++; return random(); });
    return { series, calls };
  };
  for (const seed of [17, 2026, 98765]) {
    assert.deepEqual(draw(bank, { ...criteria, nature: "fixed" }, seed), draw(fixedBank, criteria, seed));
  }
});

test("validation des identités et comptage unique des générateurs dans deux profils", () => {
  assert.throws(() => createDnbBank([], [pilots[0], pilots[0]]), /Identité DNB répétée/);
  assert.throws(() => createDnbBank([], [{ ...pilots[0], subtitle: "" }]), /Métadonnées/);
  const shared = createDnbBank([], [{ ...pilots[0], profiles: ["Générale", "Professionnelle"] }]);
  assert.equal(getDnbDomains(shared, new Set(["Générale", "Professionnelle"])).get("Géométrie").entries.length, 1);
});

test("instanciation unique des entrées retenues et indépendance de la consommation de chaque fabrique", () => {
  const calls = new Map();
  function generator(id, draws, title) {
    return {
      id, title, subtitle: "S", profiles: ["Générale"],
      generate(random) {
        calls.set(id, (calls.get(id) ?? 0) + 1);
        const [answer] = Array.from({ length: draws }, random);
        return { title, subtitle: "S", answer };
      }
    };
  }
  function draw(draws) {
    calls.clear();
    const bank = createDnbBank([], [
      generator("dnb.first", draws, "D"), generator("dnb.second", 1, "D"),
      generator("dnb.excluded", 1, "Autre")
    ]);
    const criteria = { sources: new Set(["Générale"]), nature: "random", domains: new Map([["D", new Set()]]), count: 2 };
    assert.equal(getDnbPools(bank, criteria).get("D").length, 2);
    assert.equal(calls.size, 0);
    const { questions } = generateDnbSeries(bank, criteria, seeded(17));
    assert.deepEqual([...calls].sort(), [["dnb.first", 1], ["dnb.second", 1]]);
    return questions;
  }
  assert.deepEqual(draw(2), draw(50));
});

test("Recommencer renouvelle chaque modèle sans nouveau choix ni changement d’ordre", () => {
  const profiles = ["Générale"];
  const fixed = { id: "q1", title: "D", subtitle: "S" };
  const sources = [{ sourceId: "test", exercise: { series: profiles[0], questions: [fixed] } }];
  const counts = [0, 0];
  const generators = counts.map((_, index) => ({
    id: "dnb.test-" + index, title: "D", subtitle: "S", profiles,
    generate(random) {
      counts[index]++;
      const value = random();
      return { question: String(value), answers: [value], possible_answers: [value, 0], display_answer: String(value) };
    }
  }));
  const criteria = { sources: new Set(profiles), nature: "all", domains: new Map([["D", new Set()]]), count: 3 };
  for (const [nature, count] of [["fixed", 1], ["random", 2], ["all", 3]]) {
    counts.fill(0);
    // Graines identiques d’une session à l’autre : un résultat répété reste valable.
    let calls = 0;
    const series = generateDnbSeries(createDnbBank(sources, generators), { ...criteria, nature, count },
      () => { calls++; return 0.25; });
    const initialCalls = calls;
    if (nature === "fixed") {
      assert.deepEqual(series.questions, [fixed]);
      assert.equal(series.generateQuestions, undefined);
      assert.deepEqual(counts, [0, 0]);
      continue;
    }
    for (let restart = 1; restart <= 3; restart++) {
      const regenerated = series.generateQuestions();
      assert.deepEqual(regenerated, series.questions);
      for (const [index, question] of regenerated.entries()) {
        if (question === fixed) assert.equal(series.questions[index], fixed);
        else assert.notEqual(question, series.questions[index]);
      }
      assert.deepEqual(counts, [restart + 1, restart + 1]);
      assert.equal(calls, initialCalls + restart);
    }
  }
});

test("les vingt-neuf modèles ont une identité stable, des métadonnées et une question complète", () => {
  assert.deepEqual(pilots.map(pilot => pilot.id), [
    "dnb.supplementary-angle", "dnb.divisibility-criteria", "dnb.fraction-multiplication",
    "dnb.pythagoras-equality", "dnb.scratch-square-product", "dnb.complementary-angle", "dnb.fraction-division",
    "dnb.fraction-addition", "dnb.fraction-subtraction", "dnb.power-of-ten-expression",
    "dnb.difference-of-squares-evaluation", "dnb.linear-equation", "dnb.zero-product-equation", "dnb.square-equation",
    "dnb.algebra-simplification",
    "dnb.algebra-reduction",
    "dnb.algebra-parentheses",
    "dnb.algebra-numeric-distributivity",
    "dnb.algebra-literal-distributivity",
    "dnb.algebra-double-expansion",
    "dnb.algebra-sum-square",
    "dnb.algebra-difference-square",
    "dnb.algebra-conjugate-product",
    "dnb.algebra-factor-common-numeric",
    "dnb.algebra-factor-common-literal",
    "dnb.algebra-factor-common-mixed",
    "dnb.algebra-factor-sum-square",
    "dnb.algebra-factor-difference-square",
    "dnb.algebra-factor-difference-of-squares"
  ]);
  for (const pilot of pilots) {
    assert.equal(pilot.nature, "random");
    assert.deepEqual(pilot.profiles, ["dnb.difference-of-squares-evaluation", "dnb.zero-product-equation", "dnb.square-equation",
      "dnb.algebra-parentheses",
      "dnb.algebra-literal-distributivity",
      "dnb.algebra-double-expansion",
      "dnb.algebra-sum-square",
      "dnb.algebra-difference-square",
      "dnb.algebra-conjugate-product",
      "dnb.algebra-factor-sum-square",
      "dnb.algebra-factor-difference-square",
      "dnb.algebra-factor-difference-of-squares"].includes(pilot.id)
      ? ["Générale"] : ["Générale", "Professionnelle"]);
    const entry = bank.find(({ generatorId }) => generatorId === pilot.id);
    assert.equal(entry.calculationProfiles, pilot.calculationProfiles);
    assert.notEqual(entry.calculationProfile, "calculator");
    assert.ok(!entry.calculationProfiles?.includes("calculator"));
    for (const seed of [0, 17, 2026, 98765]) {
      const actual = pilot.generate(seeded(seed));
      for (const html of typeof actual.question === "string" ? [actual.question] : [actual.question.direct, actual.question.qcm]) {
        assert.match(html, /^<div class="dnb-pilot-question">/);
      }
      assert.equal(actual.title, pilot.title);
      assert.equal(actual.subtitle, pilot.subtitle);
      assert.equal(actual.preserveQcmOrder, true);
      assert.equal(actual.correctionMode, actual.progressiveCorrection ? "progressive" : undefined);
      assert.equal(actual.correctionLabel, "Réponse :");
      assert.ok(actual.display_answer.direct);
      assert.ok(actual.answerCheckboxes ?? actual.qcmOptions);
      assert.deepEqual(JSON.parse(JSON.stringify(actual)), JSON.parse(JSON.stringify(pilot.generate(seeded(seed)))));
    }
  }
});

test("les dix modèles conservent leurs données, choix, corrections et consommation aléatoire", () => {
  const previous = pilots.slice(0, 14).filter(model => !["dnb.difference-of-squares-evaluation", "dnb.linear-equation", "dnb.zero-product-equation", "dnb.square-equation"].includes(model.id)).map(model =>
    [model.id, [0, 17, 2026, 98765, 2434534].map(seed => {
      const random = seeded(seed);
      let consumed = 0;
      const question = model.generate(() => { consumed++; return random(); });
      return { question, consumed };
    })]);
  // Témoin T1 établi sur les dix modèles de 64136d3, après comparaison hors
  // blocs CSS. Le hachage couvre toujours les données et le HTML complet.
  assert.equal(createHash("sha256").update(JSON.stringify(previous)).digest("hex"),
    "8ac177c0f0b3e1e34ea7a997a7ee746788bd0a7ca1eab13f57c94d94cc0facb1");
});

test("l’import et le filtrage ne tirent rien et l’import préalable conserve le flux des autres séries", () => {
  const script = `
    const {createHash} = await import("node:crypto");
    let calls = 0, state = 17;
    Math.random = () => {
      calls++;
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 2 ** 32;
    };
    crypto.getRandomValues = () => { throw Error("Tirage crypto à l’import"); };
    if (process.argv[1] === "registry") {
      const { customDnbQuestionGenerators } = await import("./exercices/generators/dnbCustomQuestionGenerators.js");
      const { createDnbBank, getDnbDomains, getDnbPools } = await import("./core/dnbGenerator.js");
      const bank = createDnbBank([], customDnbQuestionGenerators);
      const sources = new Set(["Générale"]);
      if (getDnbDomains(bank, sources, "random").size !== 5) throw Error("Domaines incomplets");
      getDnbPools(bank, { sources, nature: "fixed", domains: new Map([["Géométrie", new Set()]]) });
      if (calls) throw Error("Tirage à la lecture des métadonnées");
    }
    const { loadExercise, getDnbSources } = await import("./core/exerciseLoader.js");
    const trainings = ["01", "02", "01_pro"].map(name => [17, 2026, 98765].map(seed =>
      loadExercise("automatismes_dnb_entrainement_" + name).drawSession(seed).questions));
    const content = createHash("sha256").update(JSON.stringify({ sources: getDnbSources(), trainings })).digest("hex");
    if (content !== "7ff39c2c8702e0eb7d03dd83400df2397ef1ad3be43fdcc862b3e621b0450660") {
      throw Error("Sources ou tirages historiques différents du témoin T1.");
    }
    console.log(JSON.stringify({ calls, state, content }));
  `;
  const run = name => execFileSync(process.execPath, ["--input-type=module", "-e", script, name], {
    cwd: new URL("../", import.meta.url)
  });
  assert.deepEqual(run("registry"), run("control"));
});
