import { createRequire } from "node:module";
import { mkdir, readFile, realpath } from "node:fs/promises";
import { resolve, relative, isAbsolute, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../../", import.meta.url)).replace(/[\\/]$/, "");
const origin = "http://mathjax-conformite.test";
const types = {
  ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css",
  ".woff": "font/woff", ".woff2": "font/woff2", ".otf": "font/otf", ".svg": "image/svg+xml"
};
export const runtime = "/assets/vendor/mathjax-3.2.2/es5/tex-mml-chtml.js";

export async function mathJaxOutputDirectory(location) {
  if (!location) return null;
  const output = resolve(location);
  const parent = await realpath(resolve(output, ".."));
  const target = resolve(parent, relative(resolve(output, ".."), output));
  const outside = [root, process.env.OneDrive, process.env.OneDriveConsumer, process.env.OneDriveCommercial]
    .filter(Boolean).every(directory => {
      const path = relative(directory, target);
      return path.startsWith(".." + sep) || isAbsolute(path);
    });
  if (!outside || /(?:onedrive|dropbox|google drive)/i.test(target)) throw new Error("Rapport dans un dossier synchronisé ou dans le dépôt.");
  await mkdir(target, { recursive: true });
  const resolved = await realpath(target);
  if (relative(target, resolved)) throw new Error("Le dossier de rapport doit être un dossier local direct.");
  return resolved;
}

export async function launchBrowser() {
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
  return chromium.launch({ executablePath: process.env.CHROMIUM_TEST_EXECUTABLE });
}

export async function openProbe(browser, width, { reader = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    const cdn = url.origin === "https://cdn.jsdelivr.net" && url.pathname.startsWith("/npm/mathjax@3/es5/");
    if (!cdn && url.origin !== origin) return route.abort();
    const path = cdn ? url.pathname.replace("/npm/mathjax@3/es5/", "/assets/vendor/mathjax-3.2.2/es5/") : url.pathname;
    const file = resolve(root, "." + decodeURIComponent(path));
    if (!file.startsWith(root + sep)) return route.abort();
    try {
      let body = await readFile(file);
      if (reader && path === "/main.js") body = body.toString() + readerHook;
      return route.fulfill({ body, contentType: types[extname(file)] ?? "application/octet-stream" });
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      return route.fulfill({ status: 404 });
    }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  try {
    await page.goto(origin + (reader ? "/questions_flash.html?table=statistiques" : "/index.html"), {
      waitUntil: "domcontentloaded", timeout: 45000
    });
    if (reader) await page.waitForFunction(() => window.mathJaxProbe && MathJax?.startup?.document);
    return { context, page };
  } catch (error) {
    await context.close();
    throw error;
  }
}

// Raccordement réservé à la réponse HTTP de test. Utilise le vrai lecteur, ses
// contrôles et les trois voies d'export, avec une sélection déterministe.
const readerHook = `
window.mathJaxProbe = {
  configure(exercise, mode, presentation, seed) {
    exercice = exercise;
    answerMode = mode;
    presentationMode = presentation;
    userAnswers = [];
    sessionEntries = [];
    score = answeredCount = 0;
    mixedModeDistribution = exercise.questions.map((_, i) => (seed + i) % 2 ? "qcm" : "direct");
    tableauSelectionne = exercise.questions.map(q => ({
      ...q, time: 120, ...(q.possible_answers ? { qcmAnswersOrder: [...q.possible_answers] } : {})
    }));
    selectedQuestionCount = tableauSelectionne.length;
    document.querySelector(".main-content").hidden = false;
  },
  begin() {
    currentQuestionIndex = 0;
    awaitingNextQuestion = false;
    displayQuestion();
    stopTimer();
  },
  submit(value) {
    document.getElementById("user-answer").value = value;
    checkAnswer();
    checkAnswer();
    return { entries: sessionEntries, answeredCount, score };
  },
  advance() {
    awaitingNextQuestion = false;
    nextQuestion();
    stopTimer();
  },
  show(index) {
    currentQuestionIndex = answeredCount = index;
    score = 0;
    awaitingNextQuestion = false;
    displayQuestion();
    stopTimer();
    saveUnansweredQuestion();
    return currentQuestionAnswerMode;
  },
  answer(index) {
    processAnswer(false, userAnswers[index].correctAnswer, "", true);
  },
  correction(index) {
    currentCorrectionIndex = index;
    displayCorrectionQuestion();
    displayCorrectionAnswer();
  },
  next() { return progressiveCorrectionPlayer?.next() ?? false; },
  showAll() { return progressiveCorrectionPlayer?.showAll() ?? false; },
  export(variant) {
    exportExercise({
      exercice, questions: tableauSelectionne, userAnswers,
      exportType: variant === "archive" ? "archive" : "evaluation",
      includeCorrection: variant === "correction",
      answerMode, questionAnswerModes: userAnswers.map(q => q.answerMode)
    });
  },
  exportData() { return { exercice, userAnswers, questions: tableauSelectionne, answerMode }; }
};
`;

export async function checkSpreadsheetFont(page, context, selector) {
  await page.evaluate(async () => {
    await document.fonts.load('16px "Latin Modern Mono"');
    await document.fonts.ready;
  });
  const session = await context.newCDPSession(page);
  try {
    await session.send("DOM.enable");
    await session.send("CSS.enable");
    const { root: document } = await session.send("DOM.getDocument");
    const { nodeIds } = await session.send("DOM.querySelectorAll", { nodeId: document.nodeId, selector });
    if (!nodeIds.length) return [{ code: "missing-formula", detail: selector }];
    const results = await Promise.all(nodeIds.map(nodeId => session.send("CSS.getPlatformFontsForNode", { nodeId })));
    return results.flatMap(({ fonts }, index) =>
      fonts.length && fonts.every(font => font.isCustomFont && font.postScriptName === "LMMono10-Regular")
        ? [] : [{ code: "spreadsheet-font", detail: `${selector} #${index + 1} : ${fonts.map(font => font.postScriptName).join(", ")}` }]);
  } finally {
    await session.detach();
  }
}
