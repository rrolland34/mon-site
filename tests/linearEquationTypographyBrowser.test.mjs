import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import test from 'node:test';
import { launchBrowser, mathJaxOutputDirectory, openProbe } from './helpers/mathJaxBrowserProbe.mjs';

const require = createRequire(import.meta.url);
let available = true;
try { require.resolve(process.env.PLAYWRIGHT_MODULE || 'playwright'); } catch { available = false; }

async function measurements(page, scope) {
  return page.locator(scope + ' mjx-mrow.dnb-linear-equation-row').evaluateAll(rows => {
    const position = node => {
      const marker = document.createElement('span');
      marker.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
      node.append(marker);
      const top = marker.getBoundingClientRect().top;
      marker.remove();
      return top;
    };
    return rows.map(row => {
      const { left, right } = row.getBoundingClientRect();
      const equalsCell = row.querySelector('.dnb-linear-equation-equals');
      const column = equalsCell.getBoundingClientRect();
      const equals = equalsCell.matches('mjx-mo') ? equalsCell : equalsCell.querySelector('mjx-mo');
      const tokens = [...row.querySelectorAll('mjx-mn,mjx-mi,mjx-mo')]
        .filter(token => !token.closest('mjx-frac,mjx-script,mjx-assistive-mml'));
      const overflow = [...row.querySelectorAll('mjx-mn,mjx-mi,mjx-mo,mjx-frac')].some(token => {
        const box = token.getBoundingClientRect();
        return box.left < left - .6 || box.right > right + .6;
      });
      const baseline = position(equals);
      const shifted = tokens.map(position).some(y => Math.abs(y - baseline) >= .6 && Math.abs(y - baseline) < 5);
      return { equalX: column.x, overflow, shifted, fractions: row.querySelectorAll('mjx-frac').length };
    });
  });
}

test('équations alignées dans le lecteur et à la largeur utile A4', { skip: !available, timeout: 120000 }, async () => {
  const browser = await launchBrowser();
  const output = await mathJaxOutputDirectory(process.env.MATHJAX_LINEAR_OUTPUT);
  const verify = (rows, label) => {
    assert.ok(rows.length >= 2, label);
    assert.ok(rows.every(row => Math.abs(row.equalX - rows[0].equalX) < .6), `${label} ${JSON.stringify(rows)}`);
    assert.ok(rows.every(row => !row.overflow && !row.shifted), `${label} ${JSON.stringify(rows)}`);
  };
  try {
    for (const width of [320, 375, 1440]) {
      const { context, page } = await openProbe(browser, width, { reader: true });
      try {
        await page.evaluate(async () => {
          const { parameterCases, buildCase } = await import('/tests/fixtures/mathJaxCases.mjs');
          const exercise = await buildCase(parameterCases.find(suite => suite.id === 'equations-lineaires'), 17);
          mathJaxProbe.configure(exercise, 'direct', 'response', 17);
          for (let index = 0; index < exercise.questions.length; index++) mathJaxProbe.show(index);
        });
        for (const [index, style] of [[2, 'detaille'], [5, 'synthetique'], [6, 'fractionnaire']]) {
          await page.evaluate(index => { mathJaxProbe.show(index); mathJaxProbe.answer(index); }, index);
          await page.locator('#feedback mjx-mrow.dnb-linear-equation-row').last().waitFor();
          await page.evaluate(() => document.fonts.ready);
          const rows = await measurements(page, '#feedback');
          verify(rows, `${width} px ${style}`);
          assert.ok(rows.some(row => row.fractions), style);
          if (output) await page.screenshot({ path: join(output, `${style}-${width}.png`), fullPage: true });
        }
        if (width === 1440) for (const variant of ['correction', 'archive']) {
          await page.evaluate(() => { for (let i = 0; i < 7; i++) mathJaxProbe.show(i); });
          const [print] = await Promise.all([page.waitForEvent('popup'), page.evaluate(variant => mathJaxProbe.export(variant), variant)]);
          try {
            await print.waitForFunction(() => document.documentElement.hasAttribute('data-export-ready'));
            await print.setViewportSize({ width: 658, height: 1123 });
            await print.emulateMedia({ media: 'print' });
            await print.evaluate(() => document.fonts.ready);
            for (const index of [3, 6, 7]) verify(await measurements(print,
              `.evaluation-question:nth-of-type(${index}) .evaluation-answer`), `${variant} n°${index}`);
            if (output) await print.pdf({ path: join(output, `${variant}-equations.pdf`), preferCSSPageSize: true, printBackground: true });
          } finally { await print.close(); }
        }
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
});
