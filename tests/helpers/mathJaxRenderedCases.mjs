import { inspectRendered, rawTeX, renderedIssues, sourceManifest } from "./mathJaxConformity.mjs";
import { buildCase, fragmentsFor, modes, presentations, sourceSurfaces } from "../fixtures/mathJaxCases.mjs";
import { createEvaluationContent } from "../../core/export/exportContent.js";
import { createEvaluationStatement, createEvaluationWithCorrection } from "../../core/export/exportEvaluationContent.js";

const controls = ".answer-checkboxes label";
const status = ".answer-feedback-status,.answer-feedback-message,.answer-feedback-label,.progressive-correction-counter,.progressive-correction-toolbar,.progressive-correction-actions";
const interfacePrefix = /^(?:(?:Réponse non saisie\.|Bonne réponse !|Réponse incorrecte !|Pas de réponse|Réponse\s*:|Solution\s*:)\s*)+/i;

async function settled(selector, options = {}) {
  await MathJax.startup.promise;
  for (let frame = 0; frame < 60; frame++) {
    const snapshot = inspectRendered([...document.querySelectorAll(selector)], options);
    if (!snapshot.plain.some(text => rawTeX.test(text))) return snapshot;
    await new Promise(resolve => requestAnimationFrame(resolve));
  }
  return inspectRendered([...document.querySelectorAll(selector)], options);
}

function observations(parts, meta) {
  return Object.entries(parts).map(([surface, issues]) => ({ ...meta, surface, issues }));
}

async function inspectScenario({ suite, seed, mode, presentation }) {
  const exercise = await buildCase(suite, seed);
  const options = { spreadsheet: suite.spreadsheet };
  const entries = [];
  window.mathJaxProbe.configure(exercise, mode, presentation, seed);
  for (const [index, question] of exercise.questions.entries()) {
    const effective = window.mathJaxProbe.show(index);
    if (suite.filter && !suite.filter.includes(question.id)) continue;
    const expected = sourceSurfaces(question, effective, options);
    await settled("#question,#qcm-buttons,#multi-answer-container", options);
    const helpSelector = "#zero-product-input-help";
    const statement = inspectRendered([document.getElementById("question")], { ...options, exclude: `${controls},${helpSelector}` });
    const parts = { statement: renderedIssues(expected.statement, statement) };
    const inputHelp = document.querySelector(helpSelector);
    if (expected.inputHelp && presentation === "response") {
      parts.inputHelp = renderedIssues(expected.inputHelp, inspectRendered(inputHelp ? [inputHelp] : [], options));
    } else if (inputHelp) {
      parts.inputHelp = [{ code: "extra-pedagogy" }];
    }
    if (document.documentElement.scrollWidth > innerWidth + 1) {
      parts.statement.push({ code: "page-overflow", detail: document.documentElement.scrollWidth - innerWidth });
    }
    const choices = "#qcm-options #qcm-buttons button";
    for (const [selector, prefix] of [[controls, "checkbox"], [choices, "choice"]]) {
      const actual = [...document.querySelectorAll(selector)].filter(node => node.getClientRects().length);
      const targets = Object.keys(expected).filter(key => key.startsWith(prefix + ":"));
      for (let slot = 0; slot < Math.max(actual.length, targets.length); slot++) {
        const key = `${prefix}:${slot + 1}`;
        parts[key] = expected[key] && actual[slot]
          ? renderedIssues(expected[key], inspectRendered([actual[slot]], options))
          : [{ code: expected[key] ? "missing-pedagogy" : "extra-pedagogy" }];
      }
    }
    const labels = [...document.querySelectorAll("#multi-answer-container label")].filter(node => node.getClientRects().length);
    const fields = labels.flatMap(label => [inspectRendered([label], { ...options, exclude: "select,input" }),
      ...[...label.querySelectorAll("option:not([value=''])")].map(option => {
        // Les options d'un menu fermé n'ont pas de boîte mesurable. Ce constat est
        // enregistré séparément de la composition visible du libellé et du menu.
        return { literal: [], tex: [], native: [], plain: [option.textContent.trim()], issues: [] };
      })]);
    Object.keys(expected).filter(key => key.startsWith("field:")).forEach((key, slot) => {
      if (fields[slot]) parts[key] = renderedIssues(expected[key], fields[slot]);
      else if (presentation === "response") parts[key] = [{ code: "missing-pedagogy" }];
    });
    const fragments = fragmentsFor(question, effective);
    if (options.spreadsheet) {
      const sourceGrid = document.createElement("template");
      sourceGrid.innerHTML = fragments.statement;
      parts.table = spreadsheetGridIssues(sourceGrid.content, document.getElementById("question"));
    }
    if (presentation === "response") {
      window.mathJaxProbe.answer(index);
      const actual = await settled("#feedback", { ...options, exclude: status });
      // En QCM classique et en Point, certains parcours présentent seulement un
      // verdict ou un tracé. Le corrigé statique est contrôlé à la source et au PDF.
      if (effective === "direct" || question.renderResponseCorrection) {
        const html = question.renderResponseCorrection?.({
          isCorrect: false, isNotAnswered: true, userAnswer: "", answerMode: effective
        }) ?? fragments.correction;
        if (html != null) parts.correction = renderedIssues(sourceManifest(html, options), actual, { structuralPrefix: interfacePrefix });
      }
    } else {
      window.mathJaxProbe.correction(index);
      const graphical = effective === "point" || (effective === "qcm" && question.qcmPoints);
      const showsExplanation = effective !== "qcm" || fragments.steps.length > 0 ||
        (question.correctionMode ?? exercise.correctionMode) === "answer-only" || question.correctionLabel;
      let step = 0;
      do {
        const actual = await settled("#feedback", { ...options, exclude: status });
        const key = `step:${++step}`;
        const projected = expected[key] ?? (step === 1 ? expected.correction : undefined);
        if (projected && !graphical && showsExplanation) {
          parts[key] = renderedIssues(projected, actual, { structuralPrefix: interfacePrefix });
        }
        if (step > fragments.steps.length + 2) throw new Error(`Progression inattendue pour ${question.id}`);
      } while (window.mathJaxProbe.next());
      for (let missing = step; missing < fragments.steps.length; missing++) parts[`step:${missing + 1}`] = [{ code: "missing-pedagogy" }];
    }
    entries.push(...observations(parts, { suite: suite.id, question: question.id, seed, mode, presentation, width: innerWidth }));
  }
  return entries;
}

export async function inspectReader(page, suiteId, seed) {
  return page.evaluate(async ({ suiteId, seed, modes, presentations }) => {
    const { suites, parameterCases } = await import("/tests/fixtures/mathJaxCases.mjs");
    const { inspectScenario } = await import("/tests/helpers/mathJaxRenderedCases.mjs");
    const suite = [...suites, ...parameterCases].find(test => test.id === suiteId);
    const entries = [];
    for (const mode of modes) for (const presentation of presentations) {
      entries.push(...await inspectScenario({ suite, seed, mode, presentation }));
    }
    return entries;
  }, { suiteId, seed, modes, presentations });
}

export { inspectScenario };

// Le parseur HTML ferme un p dès qu'il rencontre un div ou un autre bloc.
// Dans une Archive, les frères suivants appartiennent encore au corrigé.
function exportSurfaces(section) {
  const question = section.querySelector(":scope > .archive-question-content")
    ?? section.querySelector(":scope > div:first-of-type");
  const anchor = section.querySelector(":scope > .evaluation-answer");
  return {
    statement: question ? [question] : [],
    choices: [...section.querySelectorAll(":scope > .archive-qcm > div")],
    labels: question ? [...question.querySelectorAll(controls)] : [],
    correction: anchor ? [...section.childNodes].slice([...section.childNodes].indexOf(anchor)) : []
  };
}

function spreadsheetGrid(section, rendered) {
  return [...section.querySelectorAll(".spreadsheet-figure table")].map(table =>
    [...table.rows].map(row => [...row.cells].map(cell => {
      const tex = rendered ? [...MathJax.startup.document.getMathItemsWithin([cell])].map(item => item.math)
        : sourceManifest(cell.innerHTML, { spreadsheet: true }).tex;
      return [cell.tagName, cell.className, cell.colSpan, cell.rowSpan, tex.length ? tex : cell.textContent.trim()];
    })));
}

function spreadsheetGridIssues(source, rendered) {
  const expected = spreadsheetGrid(source, false);
  const actual = spreadsheetGrid(rendered, true);
  return JSON.stringify(expected) === JSON.stringify(actual) ? [] : [{ code: "changed-table", expected, actual }];
}

export function printSource(suite, seed, mode, variant) {
  return buildCase(suite, seed).then(exercise => {
    window.mathJaxProbe.configure(exercise, mode, "slideshow", seed);
    const questionAnswerModes = exercise.questions.map((_, index) => window.mathJaxProbe.show(index));
    const { exercice, questions, userAnswers, answerMode } = window.mathJaxProbe.exportData();
    const settings = { exercice: { ...exercice, questions }, answerMode, questionAnswerModes };
    const html = variant === "archive" ? createEvaluationContent({ userAnswers, answerOnly: exercice.correctionMode === "answer-only" })
      : variant === "correction" ? createEvaluationWithCorrection(settings) : createEvaluationStatement(settings);
    return { html, ids: questions.map(q => q.id), filter: suite.filter, spreadsheet: suite.spreadsheet };
  });
}

export function inspectPrintDom({ html, ids, filter, spreadsheet }) {
  const raw = document.createElement("template");
  raw.innerHTML = html;
  const expectedSections = [...raw.content.querySelectorAll(".evaluation-question")];
  const sections = [...document.querySelectorAll(".evaluation-question")];
  const result = [];
  if (sections.length !== ids.length || expectedSections.length !== ids.length) {
    result.push({ question: "document", surface: "structure", issues: [{ code: "missing-question", expected: ids.length, actual: sections.length }] });
  }
  for (const [n, section] of sections.entries()) {
    if (filter && !filter.includes(ids[n])) continue;
    if (!expectedSections[n]) continue;
    const a = exportSurfaces(section);
    const b = exportSurfaces(expectedSections[n]);
    const printOptions = { spreadsheet };
    const sectionNative = inspectRendered([section], printOptions).native;
    const compare = (key, actual, expected, { prefix, exclude, sectionSupport = false } = {}) => {
      if (!actual.length && !expected.length) return;
      const source = expected.map(node => {
        if (node.nodeType === Node.TEXT_NODE) return node.nodeValue.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
        const copy = node.cloneNode(true);
        if (exclude) copy.querySelectorAll(exclude).forEach(n => n.remove());
        return copy.innerHTML;
      }).join(" ");
      const manifest = sourceManifest(source, { spreadsheet });
      if (prefix && manifest.plain.length) {
        manifest.plain[0] = manifest.plain[0].replace(prefix, "").trim();
        if (!manifest.plain[0]) manifest.plain.shift();
      }
      result.push({
        question: ids[n], surface: key, issues: renderedIssues(
          manifest, inspectRendered(actual, { spreadsheet, exclude }), { structuralPrefix: prefix, checkNative: !sectionSupport }
        )
      });
      if (sectionSupport) {
        // Scratch peut être remonté avant l'énoncé et un dessin de correction peut
        // remplacer celui de l'énoncé. Le support doit rester dans la même section.
        for (const support of new Set(manifest.native)) {
          if (!sectionNative.includes(support)) result.at(-1).issues.push({ code: "missing-support", detail: support });
        }
      }
    };
    compare("statement", a.statement, b.statement, { exclude: controls, sectionSupport: true });
    compare("correction", a.correction, b.correction, { prefix: interfacePrefix, sectionSupport: true });
    if (spreadsheet) {
      result.push({ question: ids[n], surface: "table", issues: spreadsheetGridIssues(expectedSections[n], section) });
    }
    for (const [kind, name, prefix] of [["choices", "choice", /^[A-Z]\.\s*/], ["labels", "checkbox"]]) {
      for (let i = 0; i < Math.max(a[kind].length, b[kind].length); i++) {
        compare(`${name}:${i + 1}`, [a[kind][i]].filter(Boolean), [b[kind][i]].filter(Boolean), { prefix });
      }
    }
  }
  return result;
}
