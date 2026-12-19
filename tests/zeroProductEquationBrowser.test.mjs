import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import test from 'node:test';
import { launchBrowser, mathJaxOutputDirectory, openProbe } from './helpers/mathJaxBrowserProbe.mjs';

const require = createRequire(import.meta.url);
let available = true;
try { require.resolve(process.env.PLAYWRIGHT_MODULE || 'playwright'); } catch { available = false; }

async function checkBranches(page, scope) {
  const lines = await page.locator(`${scope} mjx-mrow.zero-product-line`).evaluateAll(nodes => nodes.map(line => {
    const baseline = token => {
      const marker = document.createElement('span');
      marker.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
      token.append(marker);
      const y = marker.getBoundingClientRect().top;
      marker.remove();
      return y;
    };
    const rows = [...line.querySelectorAll('mjx-mrow.dnb-linear-equation-row')].map(row => {
      const { left, right } = row.getBoundingClientRect();
      const equals = row.querySelector('.dnb-linear-equation-equals');
      const tokens = [...row.querySelectorAll('mjx-mn,mjx-mi,mjx-mo,mjx-frac')]
        .filter(token => !token.closest('mjx-assistive-mml'));
      const y = baseline(equals);
      return {
        baseline: y,
        equalX: equals.getBoundingClientRect().x,
        overflow: tokens.some(token => {
          const box = token.getBoundingClientRect();
          return box.left < left - .6 || box.right > right + .6;
        }),
        shifted: tokens.filter(token => !token.closest('mjx-frac,mjx-script')).some(token => {
          // Le crochet extensible est décalé par MathJax. Mesurer la racine
          // entière et le radicande, qui partagent la ligne de base du corps.
          const delta = Math.abs(baseline(token.closest('mjx-surd') ? token.closest('mjx-msqrt') : token) - y);
          return delta >= .6 && delta < 5;
        }),
        fractions: row.querySelectorAll('mjx-frac').length
      };
    });
    const separators = [...line.querySelectorAll('.zero-product-or')].map(word => word.getBoundingClientRect().x);
    return { rows, separators, simultaneous: getComputedStyle(line).gridTemplateColumns.split(' ').length > 1 };
  }));
  assert.ok(lines.length, scope);
  for (const { rows, separators, simultaneous } of lines) {
    assert.ok(rows.every((row, i) => Math.abs(row.equalX - lines[0].rows[i].equalX) < .6 && !row.overflow && !row.shifted),
      `${scope} ${JSON.stringify({ first: lines[0].rows, rows })}`);
    assert.ok(separators.every((x, i) => Math.abs(x - lines[0].separators[i]) < .6));
    if (simultaneous) assert.ok(rows.every(row => Math.abs(row.baseline - rows[0].baseline) < .6));
  }
  return { simultaneous: lines[0].simultaneous,
    fractions: lines.flatMap(line => line.rows).reduce((sum, row) => sum + row.fractions, 0) };
}

for (const square of [false, true]) test((square ? "carrés" : "produits nuls") + ' dans les trois modes, alignement des branches et largeur utile A4', { skip: !available, timeout: 180000 }, async () => {
  const output = await mathJaxOutputDirectory(square ? process.env.MATHJAX_SQUARE_OUTPUT : process.env.MATHJAX_ZERO_PRODUCT_OUTPUT);
  const browser = await launchBrowser();
  try {
    for (const width of [320, 375, 1440]) {
      const { context, page } = await openProbe(browser, width, { reader: true });
      try {
        await page.evaluate(async square => {
          const { parameterCases, buildCase } = await import('/tests/fixtures/mathJaxCases.mjs');
          window.productFixture = await buildCase(parameterCases.find(suite => suite.id === (square ? 'equations-carrees' : 'equations-produits-nuls')), 17);
          mathJaxProbe.configure(productFixture, 'direct', 'response', 17);
          mathJaxProbe.show(10);
        }, square);
        const answer = page.locator('#user-answer');
        await answer.fill('99');
        await answer.press('Enter');
        const feedback = page.locator('#feedback');
        await feedback.locator('.zero-product-resolution mjx-container').last().waitFor();
        await page.evaluate(() => document.fonts.ready);
        const layout = await checkBranches(page, '#feedback');
        assert.ok(layout.fractions >= (square ? 2 : 3));
        assert.equal(layout.simultaneous, width === 1440);
        assert.ok(await page.locator('#question mjx-mtext, #feedback mjx-mtext').evaluateAll(nodes =>
          nodes.every(node => !getComputedStyle(node).display.includes('flex'))), 'Les mots restent composés comme du texte.');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        if (output) await page.screenshot({ path: join(output, `lecteur-${width}.png`), fullPage: true });

        for (const [mode, index] of [['direct', 3], ['qcm', 3], ['mixed', 3], ['mixed', 4]]) {
          const question = await page.evaluate(({ mode, index }) => {
            mathJaxProbe.configure(productFixture, mode, 'response', 17);
            for (let i = 0; i < index; i++) mathJaxProbe.show(i);
            return { effective: mathJaxProbe.show(index), ...productFixture.questions[index] };
          }, { mode, index });
          const help = page.locator('#zero-product-input-help');
          if (question.effective === 'direct') await help.locator('mjx-container').waitFor();
          else assert.equal(await help.count(), 0);
          if (question.effective === 'qcm') {
            const buttons = page.locator('#qcm-buttons button:visible');
            assert.equal(await buttons.count(), 4);
            await buttons.nth(question.possible_answers.indexOf(question.qcmAnswer)).click();
            await page.locator('#submit').click();
          } else {
            await answer.fill(index === 3 ? square ? '√72 ; -√72' : 'S={x=0 ; x=−2,5}' : question.answers[0]);
            await answer.press('Enter');
          }
          await page.locator('#feedback').getByText('Bonne réponse !', { exact: false }).first().waitFor();
        }
        await page.evaluate(() => {
          mathJaxProbe.configure(productFixture, 'direct', 'slideshow', 17);
          for (let i = 0; i <= 3; i++) mathJaxProbe.show(i);
          mathJaxProbe.correction(3);
        });
        assert.equal(await page.locator('#zero-product-input-help').count(), 0);
        assert.equal(await feedback.locator('.zero-product-resolution').count(), 0);
        await page.evaluate(() => mathJaxProbe.next());
        await feedback.locator('.zero-product-resolution mjx-mrow.zero-product-branch').last().waitFor();
        assert.equal(await feedback.locator('.zero-product-resolution').count(), 1);
        assert.equal(await feedback.locator('mjx-mrow.zero-product-branch').count(), 2);
        assert.ok(await page.evaluate(() => mathJaxProbe.showAll()));
        const complete = await page.evaluate(() => productFixture.questions[3].progressiveCorrection.steps.length - 2);
        assert.equal(await feedback.locator('.zero-product-resolution').count(), complete);
        if (output && width === 1440) {
          for (const [index, label] of square ? [[1,'vide'],[4,'simplifie'],[8,'general'],[10,'affine']] : [[3, 'deux-synthetique'], [4, 'deux-detaille'], [8, 'trois-synthetique'], [10, 'trois-detaille']]) {
            await page.evaluate(index => {
              mathJaxProbe.configure(productFixture, 'direct', 'response', 17);
              for (let i = 0; i <= index; i++) mathJaxProbe.show(i);
            }, index);
            await answer.fill('99');
            await answer.press('Enter');
            await feedback.locator(square && index === 1 ? 'mjx-container' : '.zero-product-resolution mjx-container').last().waitFor();
            await page.screenshot({ path: join(output, `${label}.png`), fullPage: true });
          }
        }
        if (width === 1440) {
          await page.evaluate(() => {
            mathJaxProbe.configure(productFixture, 'mixed', 'response', 17);
            productFixture.questions.forEach((question, i) => mathJaxProbe.show(i));
          });
          for (const variant of ['statement', 'correction', 'archive']) {
            const [print] = await Promise.all([page.waitForEvent('popup'), page.evaluate(variant => mathJaxProbe.export(variant), variant)]);
            try {
              await print.waitForFunction(() => document.documentElement.hasAttribute('data-export-ready'));
              await print.setViewportSize({ width: 658, height: 1123 });
              await print.emulateMedia({ media: 'print' });
              await print.evaluate(() => document.fonts.ready);
              assert.equal(await print.locator('.evaluation-question').count(), 12);
              assert.doesNotMatch(await print.locator('body').innerHTML(), /par un point-virgule/);
              if (variant !== 'statement') assert.ok((await checkBranches(print, '.evaluation-question:nth-of-type(11) .evaluation-answer')).fractions >= (square ? 2 : 3));
              else assert.equal(await print.locator('.evaluation-answer').count(), 0);
              if (output) await print.pdf({ path: join(output, `${variant}.pdf`), preferCSSPageSize: true, printBackground: true });
            } finally { await print.close(); }
          }
        }
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
});
