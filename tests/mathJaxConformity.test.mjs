import test from "node:test";
import assert from "node:assert/strict";
import { renderedIssues, sourceIssues, sourceManifest } from "./helpers/mathJaxConformity.mjs";
import { buildCase, parameterCases, sourceSurfaces } from "./fixtures/mathJaxCases.mjs";

const math = tex => String.raw`\(${tex}\)`;
const labels = {
  "énoncé entièrement HTML": ["<p>Donner la mesure.</p>", "html-pedagogy"],
  "phrase hybride": [`Donner la mesure ${math("30^\\circ")}.`, "hybrid-pedagogy"],
  "choix QCM textuel": ["<button>Une translation.</button>", "html-pedagogy"],
  "libellé de case": ["<label><input type='checkbox'>Aucun de ces critères</label>", "html-pedagogy"],
  "correction statique": [`<div>Donc ${math("x=7")}.</div>`, "hybrid-pedagogy"],
  "étape progressive": [`<p>On élève ${math("x")} au carré.</p>`, "hybrid-pedagogy"],
  "phrase à côté d’un SVG": ["<svg><text>A</text></svg><p>Calculer l’aire.</p>", "html-pedagogy"],
  "prose dans un tableau ordinaire": ["<table><tr><td>Nombre de valeurs</td></tr></table>", "html-pedagogy"],
  "code sans exception tableur": ["<code class='sheet-formula'>=B2*2</code>", "html-pedagogy"],
  "commande TeX brute": [String.raw`<p>\dfrac{1}{2}</p>`, "raw-tex"],
  "contenu absent": ["<p><input></p>", "missing-pedagogy"]
};
for (const [label, [html, verdict]] of Object.entries(labels)) {
  test(`source détectée — ${label}`, () => {
    assert.ok(sourceIssues(sourceManifest(html)).some(issue => issue.code === verdict));
  });
}

for (const [label, html, options] of [
  ["phrase intégrale", math(String.raw`\text{Donner la mesure de }30^\circ\text{.}`)],
  ["groupes repliables", `${math(String.raw`\text{Déterminer}`)} ${math(String.raw`\text{la mesure.}`)}`],
  ["figure SVG", `${math(String.raw`\text{Calculer l’aire.}`)}<svg><text>A</text></svg>`],
  ["Scratch", `${math(String.raw`\text{Quel résultat affiche le lutin ?}`)}<pre class="blocks">dire (résultat)</pre>`],
  ["contrôle interactif", `<label><input type="checkbox">${math(String.raw`\text{Aucun de ces critères}`)}</label>`],
  ["tableur", `${math(String.raw`\text{Quelle formule a été saisie ?}`)}<div class="spreadsheet-figure"><table><tr><td>1</td></tr></table></div><code class="sheet-formula">=B2*2</code>`, { spreadsheet: true }]
]) {
  test(`source acceptée — ${label}`, () => assert.deepEqual(sourceIssues(sourceManifest(html, options)), []));
}

test("la comparaison détecte une formule, une phrase et un code disparus indépendamment", () => {
  const expected = sourceManifest(`<p>Donc ${math("x=7")}.</p><code class="sheet-formula">=B2*2</code>`, { spreadsheet: true });
  const actual = { tex: [], plain: [], literal: [], native: [], issues: [] };
  assert.deepEqual(renderedIssues(expected, actual).map(issue => issue.code), [
    "missing-pedagogy", "changed-math", "changed-prose", "changed-literal"
  ]);
});

test("l’exception tableur conserve la formule mais signale la consigne HTML voisine", () => {
  const manifest = sourceManifest(
    '<div class="spreadsheet-figure"><table><tr><td>12</td></tr></table><p>Quelle formule a été saisie ?</p></div>' +
    '<code class="sheet-formula">=B2*2</code>', { spreadsheet: true }
  );
  assert.deepEqual(manifest.literal, ["=B2*2"]);
  assert.deepEqual(sourceIssues(manifest), [{ code: "html-pedagogy", detail: "Quelle formule a été saisie ?" }]);
});

test("les paramètres de la fixture produisent les variantes annoncées", async () => {
  const { questions } = await buildCase(parameterCases[0], 17);
  const byId = Object.fromEntries(questions.map(q => [q.id, q]));
  assert.equal(byId["angle-decimal"].sourceData.angle, 83.47);
  assert.equal(byId["angle-egal"].sourceData.result, 90);
  assert.deepEqual(byId["divisibilite-aucun"].answerCheckboxes, ["none"]);
  assert.ok(byId["divisibilite-dix"].answerCheckboxes.includes("10"));
  assert.equal(byId["fraction-entiere"].answers[0], "1");
  assert.equal(byId["scratch-six"].sourceData.steps.length, 6);
  const parts = sourceSurfaces(byId["divisibilite-aucun"], "direct");
  assert.deepEqual(parts["checkbox:6"].tex, [String.raw`\text{Aucun de ces critères}`]);
  assert.deepEqual(parts["step:6"].tex, [String.raw`\text{Aucun de ces critères.}`]);
  assert.deepEqual(sourceIssues(parts["checkbox:6"]), []);
  assert.deepEqual(sourceIssues(parts["step:6"]), []);
});
