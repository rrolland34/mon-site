import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { launchBrowser, openProbe } from './helpers/mathJaxBrowserProbe.mjs';

const require = createRequire(import.meta.url);
let available = true;
try { require.resolve(process.env.PLAYWRIGHT_MODULE || 'playwright'); } catch { available = false; }

test('clavier partagé des équations carrées, sélection, curseur et focus', { skip: !available, timeout: 90000 }, async () => {
  const browser = await launchBrowser();
  try {
    for (const width of [320, 375, 1440]) {
      const { context, page } = await openProbe(browser, width, { reader: true });
      try {
        await page.evaluate(async () => {
          const { parameterCases, buildCase } = await import('/tests/fixtures/mathJaxCases.mjs');
          window.squareFixture = await buildCase(parameterCases.find(c => c.id === 'equations-carrees'), 17);
          mathJaxProbe.configure(squareFixture, 'direct', 'response', 17);
          mathJaxProbe.show(0);
        });
        const field = page.locator('#user-answer');
        const root = page.getByRole('button', { name: 'Racine carrée' });
        const separator = page.getByRole('button', { name: 'Point-virgule' });
        const state = () => field.evaluate(el => [el.value, el.selectionStart, el.selectionEnd, document.activeElement === el]);
        await field.fill('1+2');
        await field.evaluate(el => el.setSelectionRange(2, 2));
        await root.click();
        assert.deepEqual(await state(), ['1+√()2', 4, 4, true]);
        await field.fill('1+2+3');
        await field.evaluate(el => el.setSelectionRange(2, 3));
        await root.click();
        assert.deepEqual(await state(), ['1+√(2)+3', 5, 5, true]);
        await field.press('End');
        await separator.click();
        assert.deepEqual(await state(), ['1+√(2)+3;', 9, 9, true]);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        for (const [mode, presentation] of [['qcm', 'response'], ['direct', 'slideshow']]) {
          await page.evaluate(([mode, presentation]) => {
            mathJaxProbe.configure(squareFixture, mode, presentation, 17);
            mathJaxProbe.show(0);
          }, [mode, presentation]);
          assert.equal(await page.locator('#math-keyboard').isVisible(), false);
        }
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
});
