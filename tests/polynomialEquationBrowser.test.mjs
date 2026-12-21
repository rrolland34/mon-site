import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchBrowser,openProbe,mathJaxOutputDirectory } from './helpers/mathJaxBrowserProbe.mjs';

async function inspect({print,index,correctionStyle}) {
  const {inspectRendered,renderedIssues,sourceManifest} = await import('/tests/helpers/mathJaxConformity.mjs');
  const {measurePowerBaselines} = await import('/tests/helpers/mathJaxTypography.mjs');
  const {witnesses} = await import('/tests/fixtures/polynomialEquation.mjs');
  await document.fonts.ready;
  const questions = witnesses({correctionStyle}).questions;
  const sections = print ? [...document.querySelectorAll('.evaluation-question')] : [document.querySelector('#feedback')];
  if (print && sections.length !== questions.length) throw Error('Pagination incomplète');
  return sections.flatMap((section,i)=>{
    const rows = [...section.querySelectorAll('.dnb-linear-equation')].slice(print ? 1 : 0);
    const issues = renderedIssues(sourceManifest(questions[index ?? i].display_answer),inspectRendered(rows));
    const equals = rows.flatMap(r=>[...r.querySelectorAll('mjx-math .dnb-linear-equation-equals')]);
    const positions = equals.map(e=>e.getBoundingClientRect().x);
    if (!positions.length || Math.max(...positions)-Math.min(...positions)>2) issues.push(['alignement',positions]);
    for (const row of rows) {
      if (print && getComputedStyle(row).color !== 'rgb(17, 17, 17)') issues.push('couleur du calcul');
      for (const focus of row.querySelectorAll('mjx-math .algebra-step-focus')) {
        if (getComputedStyle(focus).color !== (print ? 'rgb(255, 0, 0)' : 'rgb(255, 138, 128)'))
          issues.push('couleur de transformation');
      }
      const {fontSizes,lines} = measurePowerBaselines(row);
      if (fontSizes.length>1 || lines.some(line=>line.delta>.6)) issues.push(['typographie',fontSizes,lines]);
      const box = row.getBoundingClientRect();
      if (row.scrollWidth > row.clientWidth+2 || box.left < -1 || box.right > innerWidth+1)
        issues.push([index ?? i,innerWidth,row.scrollWidth,row.clientWidth,row.textContent]);
    }
    return issues;
  });
}

test('2G.1 — lecteur et impressions A4',{timeout:150000},async t=>{
  const output = await mathJaxOutputDirectory(process.env.ALGEBRA_OUTPUT);
  let browser;
  try { browser = await launchBrowser(); }
  catch (error) {
    if (error.code === 'MODULE_NOT_FOUND' && !process.env.PLAYWRIGHT_MODULE) return t.skip('Playwright absent');
    throw error;
  }
  try {
    const {page} = await openProbe(browser,1440,{reader:true});
    for (const correctionStyle of ['detailed','concise']) {
      const count = await page.evaluate(async correctionStyle=>{
        const {witnesses} = await import('/tests/fixtures/polynomialEquation.mjs');
        const exercise = witnesses({correctionStyle});
        mathJaxProbe.configure(exercise,'direct','slideshow',2026);
        for (const i of exercise.questions.keys()) mathJaxProbe.show(i);
        return exercise.questions.length;
      },correctionStyle);
      for (const variant of ['correction','archive']) {
        const [popup] = await Promise.all([page.waitForEvent('popup'),page.evaluate(v=>mathJaxProbe.export(v),variant)]);
        await popup.waitForFunction(()=>document.documentElement.hasAttribute('data-export-ready'));
        await popup.emulateMedia({media:'print'});
        assert.deepEqual(await popup.evaluate(inspect,{print:true,correctionStyle}),[]);
        const pdf = await popup.pdf({preferCSSPageSize:true,path:output && join(output,variant+correctionStyle+'.pdf') || undefined});
        const boxes = [...pdf.toString('latin1').matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)/g)];
        assert.ok(boxes.length && boxes.every(([,w,h])=>Math.abs(w-595)<3 && Math.abs(h-842)<3));
        await popup.close();
      }
      for (const mode of ['slideshow','response']) {
        await page.evaluate(async ({mode,correctionStyle})=>{
          const {witnesses} = await import('/tests/fixtures/polynomialEquation.mjs');
          mathJaxProbe.configure(witnesses({correctionStyle}),'direct',mode,2026);
        },{mode,correctionStyle});
        for (const width of [320,375,1440]) {
        await page.setViewportSize({width,height:900});
        for (let index=0;index<count;index++) {
          await page.evaluate(({i,mode})=>{
            mathJaxProbe.show(i);
            if (mode==='response') return mathJaxProbe.answer(i);
            mathJaxProbe.correction(i);
            const steps = mathJaxProbe.exportData().questions[i].progressiveCorrection.steps;
            for (let k=1;k<steps.length;k++) if (!mathJaxProbe.next()) throw Error('Étape manquante');
            mathJaxProbe.showAll();
          },{i:index,mode});
          await page.locator('#feedback .dnb-linear-equation').last().locator('mjx-container').first().waitFor();
          assert.deepEqual(await page.evaluate(inspect,{index,correctionStyle}),[]);
          if (output && [1,4,5].includes(index)) await page.locator('#feedback').screenshot({
            path:join(output,[mode,correctionStyle,width,index].join('-')+'.png')});
        }
        }
      }
    }
  } finally { await browser.close(); }
});
