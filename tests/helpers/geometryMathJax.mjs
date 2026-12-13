import assert from "node:assert/strict";
import { join } from "node:path";
import { correctionHtml } from "../../core/correctionColors.js";
import { mathJaxOutputDirectory } from "./mathJaxBrowserProbe.mjs";
import { renderedIssues, sourceIssues, sourceManifest } from "./mathJaxConformity.mjs";

export async function checkGeometryFragment(page, selector, html) {
  const expected = sourceManifest(html);
  assert.deepEqual(sourceIssues(expected), [], `Source : ${selector}`);
  const fragment = page.locator(selector);
  await fragment.locator("mjx-container").first().waitFor();
  const actual = await fragment.evaluate(async element => {
    await MathJax.startup.promise;
    const { inspectRendered } = await import("/tests/helpers/mathJaxConformity.mjs");
    return inspectRendered([element]);
  });
  assert.deepEqual(renderedIssues(expected, actual), [], selector);
}

export async function checkGeometryScene(page, scene) {
  if (scene.html) await checkGeometryFragment(page, ".step-correction-content", scene.html);
  if (scene.sideContent?.html) await checkGeometryFragment(page, ".step-correction-side", scene.sideContent.html);
}

export async function checkGeometryPdf(page, { name, statement, correction, stage }) {
  const output = await mathJaxOutputDirectory(process.env.GEOMETRY_MATHJAX_OUTPUT);
  await page.locator("#export-exercise").click();
  if (correction) await page.locator('[name="evaluation-mode"][value="correction"]').check();
  if (stage !== undefined) await page.locator("#trigonometry-export-stage").selectOption(String(stage));
  const [popup] = await Promise.all([page.waitForEvent("popup"), page.locator('[data-action="export"]').click()]);
  try {
    await popup.waitForFunction(() => document.documentElement.hasAttribute("data-export-ready"));
    await popup.setViewportSize({ width: 1440, height: 1000 });
    await popup.emulateMedia({ media: "print" });
    await checkGeometryFragment(popup, correction ? ".evaluation-question:first-of-type > div:first-child"
      : ".evaluation-statement", statement);
    if (correction) await checkGeometryFragment(popup, ".evaluation-answer", correctionHtml(correction, { target: "export" }));
    const figures = popup.locator(".evaluation-figure svg");
    assert.equal(await figures.count(), correction ? 2 : 1);
    for (const figure of await figures.all()) {
      const bounds = await figure.boundingBox();
      assert.ok(bounds?.width > 0 && bounds.height > 0 && bounds.x >= 0 && bounds.x + bounds.width <= 1441);
    }
    const pdf = await popup.pdf({ preferCSSPageSize: true, printBackground: true, path: output ? join(output, name + ".pdf") : undefined });
    const a4 = [...pdf.toString("latin1").matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)];
    assert.ok(a4.length && a4.every(([, w, h]) => Math.abs(w - 595) <= 3 && Math.abs(h - 842) <= 3), name);
  } finally { await popup.close(); }
}
