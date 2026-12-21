import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { launchBrowser, openProbe, mathJaxOutputDirectory } from './helpers/mathJaxBrowserProbe.mjs';

let available = true;
try { createRequire(import.meta.url).resolve(process.env.PLAYWRIGHT_MODULE || 'playwright'); }
catch { available = false; }

async function inspect(scope) {
  const { measureEqualityTypography } = await import('/tests/helpers/mathJaxTypography.mjs');
  await document.fonts.ready;
  const rows = [...document.querySelectorAll(scope + ' .algebra-step-formula')];
  if (!rows.length) throw Error('Calcul absent');
  return rows.flatMap(row => {
    const issues = measureEqualityTypography(row).issues;
    if (row.scrollWidth > row.clientWidth + 2) issues.push('débordement');
    return issues.map(issue => [issue, row.outerHTML.slice(0,120)]);
  });
}

test('2E.5 — typographie des modèles DNB et variantes génériques', {skip:!available,timeout:240000}, async () => {
  const output = await mathJaxOutputDirectory(process.env.ALGEBRA_OUTPUT);
  const browser = await launchBrowser();
  try {
    const {page} = await openProbe(browser,1440,{reader:true});
    const count = await page.evaluate(async () => {
      const { algebraVariants, suites } = await import('/tests/fixtures/mathJaxCases.mjs');
      const exercise = algebraVariants(17);
      const bank = suites.find(s=>s.id==='perso').build(17);
      exercise.questions.push(...bank.questions.filter(q=>q.id.startsWith('dnb.algebra-')));
      mathJaxProbe.configure(exercise,'direct','response',17);
      return exercise.questions.length;
    });
    for (const width of [320,375,1440]) {
      await page.setViewportSize({width,height:950});
      for (let i=0;i<count;i++) {
        await page.evaluate(i=>{
          mathJaxProbe.show(i);
          mathJaxProbe.answer(i);
        },i);
        await page.locator('#feedback .algebra-step-formula').last().locator('mjx-container').first().waitFor();
        assert.deepEqual(await page.evaluate(inspect,':is(#question,#feedback)'),[],width+' / '+i);
        const {offsets,equals}=await geometry(page);
        assert.ok(offsets.length>=2 && Math.max(...offsets)<1.5,JSON.stringify({width,i,offsets}));
        assert.ok(equals.length && Math.max(...equals)-Math.min(...equals)<1.5,JSON.stringify({width,i,equals}));
        if (output && (i>=32 || [1,6,10,23].includes(i))) {
          await page.locator('#feedback').screenshot({path:join(output,'lecteur-'+width+'-'+i+'.png')});
        }
      }
    }
    for (const variant of ['correction','archive']) {
      const [popup] = await Promise.all([page.waitForEvent('popup'),page.evaluate(v=>mathJaxProbe.export(v),variant)]);
      await popup.waitForFunction(()=>document.documentElement.hasAttribute('data-export-ready'));
      await popup.setViewportSize({width:658,height:1123});
      await popup.emulateMedia({media:'print'});
      assert.deepEqual(await popup.evaluate(inspect,'.evaluation-question'),[]);
      await popup.close();
    }
  } finally { await browser.close(); }
});

// Mesures sur les boîtes CHTML visibles, après libération de la règle temporaire.
async function geometry(page) {
  await page.waitForFunction(()=>document.querySelector('#feedback .algebra-step-formula mjx-math') &&
    !document.querySelector('#feedback [aria-hidden=true] > .algebra-step-formula'));
  return page.evaluate(async()=>{
    await document.fonts.ready;
    const rect=node=>node.getBoundingClientRect();
    const center=node=>rect(node).x+rect(node).width/2;
    const offsets=[], equals=[];
    for (const row of document.querySelectorAll('#question .algebra-step-formula,#feedback .algebra-step-formula')) {
      const math=row.querySelector('mjx-mrow.algebra-step-chain');
      const parent=row.closest('#question,#feedback');
      const single=parent.id==='question'||row.hasAttribute('data-identity');
      offsets.push(Math.abs(center(single?math:row)-center(parent)));
      if(!single) equals.push(rect(row.querySelector('.mjx-c3D')).x);
    }
    return {offsets,equals};
  });
}

test('alignement fixe par question et cadres des ensembles de solutions', {skip:!available,timeout:180000}, async()=>{
  const output=await mathJaxOutputDirectory(process.env.ALGEBRA_OUTPUT);
  const browser=await launchBrowser();
  try {
    const {page}=await openProbe(browser,1440,{reader:true});
    for(const width of [320,375,1440]) {
      await page.setViewportSize({width,height:900});
      for(const mode of ['direct','mixed','qcm']) {
        const indices=await page.evaluate(async mode=>{
          const {algebraVariants,parameterCases}=await import('/tests/fixtures/mathJaxCases.mjs');
          const exercise=algebraVariants(17);
          const cases=[['equations-lineaires',1],['equations-produits-nuls',2],['equations-carrees',1],['equations-carrees',4]];
          const indices=cases.map(([id,i])=>exercise.questions.push(parameterCases.find(c=>c.id===id).build(17).questions[i])-1);
          mathJaxProbe.configure(exercise,mode,'slideshow',17);
          exercise.questions.forEach((q,i)=>mathJaxProbe.show(i));
          return indices;
        },mode);
        for(const i of [6,10,24,25,32,35,36,37]) {
          const length=await page.evaluate(i=>{
            mathJaxProbe.correction(i);
            return mathJaxProbe.exportData().questions[i].progressiveCorrection.steps.length;
          },i);
          const positions=[];
          for(let j=0;j<=length;j++) {
            if(j) await page.evaluate(last=>last?mathJaxProbe.showAll():mathJaxProbe.next(),j===length);
            const {offsets,equals}=await geometry(page);
            assert.ok(offsets.length>=2 && Math.max(...offsets)<1.5,JSON.stringify({width,mode,i,j,offsets}));
            positions.push(...equals);
          }
          assert.ok(positions.length>1 && Math.max(...positions)-Math.min(...positions)<1.5,
            JSON.stringify({width,mode,i,positions}));
          if(output && mode==='direct' && [10,24,35].includes(i)) {
            for(const id of ['feedback','question']) await page.locator('#'+id).screenshot({path:join(output,id+'-'+width+'-'+i+'.png')});
          }
        }
        for(const i of indices) {
          await page.evaluate(i=>{
            mathJaxProbe.correction(i);
            mathJaxProbe.showAll();
          },i);
          const box=page.locator('#feedback mjx-menclose > mjx-box');
          await box.waitFor();
          assert.ok(await box.evaluate(e=>parseFloat(getComputedStyle(e).borderTopWidth)>0 &&
            e.getBoundingClientRect().right<=innerWidth+1 && e.getBoundingClientRect().left>=-1));
          if(output && mode==='direct') await page.locator('#feedback').screenshot({path:join(output,'equation-'+width+'-'+i+'.png')});
        }
      }
    }
  } finally {await browser.close();}
});
for(const [lot,build] of [['2F.4','factorVariants'],['2F.4 bis','extendedFactors'],['Exposants','exponentFactors']])
test(lot+' — stabilité des stratégies, typographie et impression', {skip:!available,timeout:300000}, async()=>{
  const output=await mathJaxOutputDirectory(process.env.ALGEBRA_OUTPUT);
  const browser=await launchBrowser();
  try {
    const {page}=await openProbe(browser,1440,{reader:true});
    const problems=[];
    const cases=await page.evaluate(async build=>{
      const fixtures=await import('/tests/fixtures/mathJaxCases.mjs');
      const exercise=fixtures[build](17);
      mathJaxProbe.configure(exercise,'direct','slideshow',17);
      exercise.questions.forEach((q,i)=>mathJaxProbe.show(i));
      return exercise.questions.map(q=>[q.id,q.progressiveCorrection.steps.length]);
    },build);
    for(const width of [320,375,1440]) {
      await page.setViewportSize({width,height:1000});
      for(const [i,[id,length]] of cases.entries()) {
        await page.evaluate(i=>mathJaxProbe.correction(i),i);
        const positions=[];
        for(let j=0;j<length;j++) {
          if(j) assert.ok(await page.evaluate(()=>mathJaxProbe.next()));
          const {offsets,equals}=await geometry(page);
          assert.ok(Math.max(...offsets)<1.5,JSON.stringify({id,width,j,offsets}));
          positions.push(...equals);
        }
        assert.ok(positions.length>1 && Math.max(...positions)-Math.min(...positions)<1.5,
          JSON.stringify({id,width,positions}));
        const issues=await page.evaluate(inspect,':is(#question,#feedback)');
        problems.push(...issues.map(([issue])=>[id,width,issue]));
        assert.equal(await page.locator('#feedback [data-result]').count(),1);
        await page.evaluate(()=>mathJaxProbe.showAll());
        await page.locator('#feedback [data-result] mjx-math').waitFor();
        await geometry(page);
        problems.push(...(await page.evaluate(inspect,'#feedback')).map(([issue])=>[id,width,issue]));
        if(output && id.endsWith('-0')) await page.locator('#feedback').screenshot({path:join(output,id+'-'+width+'.png')});
      }
    }
    assert.deepEqual(problems,[]);
    for(const variant of ['correction','archive']) {
      const [popup]=await Promise.all([page.waitForEvent('popup'),page.evaluate(v=>mathJaxProbe.export(v),variant)]);
      await popup.waitForFunction(()=>document.documentElement.hasAttribute('data-export-ready'));
      await popup.emulateMedia({media:'print'});
      assert.deepEqual(await popup.evaluate(inspect,'.evaluation-question'),[]);
      assert.equal(await popup.locator('.evaluation-question [data-result]').count(),cases.length);
      await popup.close();
    }
  } finally {await browser.close();}
});
