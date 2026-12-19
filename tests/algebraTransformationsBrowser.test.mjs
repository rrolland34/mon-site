import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { launchBrowser, openProbe, mathJaxOutputDirectory } from './helpers/mathJaxBrowserProbe.mjs';
import { examples, settings } from './fixtures/algebraTransformations.mjs';

let available = true;
try { createRequire(import.meta.url).resolve(process.env.PLAYWRIGHT_MODULE || 'playwright'); }
catch { available = false; }

test('2E.4 — lecteur, progression, corrigés et Archives', { skip: !available, timeout: 240000 }, async () => {
  const output = await mathJaxOutputDirectory(process.env.ALGEBRA_OUTPUT);
  const browser = await launchBrowser();
  try {
    const { page } = await openProbe(browser, 1440, { reader: true });
    async function configure(options, mode) {
      await page.evaluate(async ({ options, mode }) => {
        const { witnesses } = await import('/tests/fixtures/algebraTransformations.mjs');
        const exercise = witnesses(options);
        mathJaxProbe.configure(exercise, 'direct', mode, 2026);
        for (const i of exercise.questions.keys()) mathJaxProbe.show(i);
      }, { options, mode });
    }
    for (const [index, options] of settings.entries()) {
      await configure(options, 'slideshow');
      for (const variant of ['correction','archive']) {
        const [popup] = await Promise.all([page.waitForEvent('popup'), page.evaluate(v => mathJaxProbe.export(v), variant)]);
        await popup.waitForFunction(() => document.documentElement.hasAttribute('data-export-ready'));
        await popup.emulateMedia({ media: 'print' });
        const errors = await popup.evaluate(async options => {
          const { witnesses } = await import('/tests/fixtures/algebraTransformations.mjs');
          const { measureEqualityTypography } = await import('/tests/helpers/mathJaxTypography.mjs');
          const { inspectRendered, renderedIssues, sourceManifest } = await import('/tests/helpers/mathJaxConformity.mjs');
          const sections = document.querySelectorAll('.evaluation-question');
          return witnesses(options).questions.flatMap((q, i) => {
            const rows = [...sections[i].querySelectorAll('.algebra-step-formula')].slice(1);
            for (const row of rows) {
              if (getComputedStyle(row).color !== 'rgb(17, 17, 17)') throw Error('Fond de correction PDF');
              for (const focus of row.querySelectorAll('.algebra-step-focus')) {
                if (getComputedStyle(focus).color !== 'rgb(255, 0, 0)') throw Error('Couleur PDF');
              }
            }
            return [...renderedIssues(sourceManifest(q.display_answer), inspectRendered(rows)),
              ...rows.flatMap(row => measureEqualityTypography(row).issues)];
          });
        }, options);
        assert.deepEqual(errors, []);
        const pdf = await popup.pdf({ preferCSSPageSize: true, printBackground: true,
          path: output ? join(output, variant + '-' + index + '.pdf') : undefined });
        const boxes = [...pdf.toString('latin1').matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)/g)];
        assert.ok(boxes.length && boxes.every(([,w,h]) => Math.abs(w-595)<3 && Math.abs(h-842)<3));
        await popup.close();
      }
    }
    for (const width of [320,375,1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const mode of ['response','slideshow']) for (const [index, options] of settings.entries()) {
        await configure(options, mode);
        for (const i of examples.keys()) {
          await page.evaluate(({ i, mode }) => {
            mathJaxProbe.show(i);
            if (mode === 'response') mathJaxProbe.answer(i);
            else {
              mathJaxProbe.correction(i);
              const steps = mathJaxProbe.exportData().questions[i].progressiveCorrection.steps;
              for (let k = 1; k < steps.length; k++) {
                if (!mathJaxProbe.next()) throw Error('Étape manquante ' + k);
              }
              mathJaxProbe.showAll();
            }
          }, { i, mode });
          const selector = '#feedback .algebra-step-formula';
          const rows = page.locator(selector);
          await rows.last().locator('mjx-container').first().waitFor();
          const issues = await page.evaluate(async ({ selector, i }) => {
            const { inspectRendered, renderedIssues, sourceManifest } = await import('/tests/helpers/mathJaxConformity.mjs');
            const { measureEqualityTypography } = await import('/tests/helpers/mathJaxTypography.mjs');
            await document.fonts.ready;
            const rows = [...document.querySelectorAll(selector)];
            const q = mathJaxProbe.exportData().questions[i];
            const issues = renderedIssues(sourceManifest(q.display_answer), inspectRendered(rows));
            for (const row of rows) {
              issues.push(...measureEqualityTypography(row).issues);
              for (const focus of row.querySelectorAll('.algebra-step-focus')) {
                if (getComputedStyle(focus).color !== 'rgb(255, 138, 128)') issues.push('color');
              }
              if (row.scrollWidth > row.clientWidth + 2 || row.getBoundingClientRect().right > innerWidth + 1)
                issues.push([row.scrollWidth,row.clientWidth,i,innerWidth]);
            }
            return issues;
          }, { selector, i });
          assert.deepEqual(issues, []);
          if (output && [0,7].includes(index) && [3,7,8].includes(i))
            await page.locator('#feedback').screenshot({ path: join(output,
              (mode === 'response' ? 'reponse-' : '') + [width,index,i].join('-') + '.png') });
        }
      }
    }
  } finally { await browser.close(); }
});
