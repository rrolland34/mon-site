import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile, mkdir, realpath } from 'node:fs/promises';
import { extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { getCorrectQCMAnswer } from '../core/answerEvaluation.js';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')); } catch {}
const root = resolve(import.meta.dirname,'..');
const origin = 'http://localhost';
const subject = 'amerique_du_sud_novembre_2026_gen';
const modes = ['direct','qcm','mixed'];
const presentations = ['response','slideshow'];
const output = process.env.DNB_SUD_OUTPUT && resolve(process.env.DNB_SUD_OUTPUT);
let browser;
test.before(async () => {
  if (!chromium) return;
  if (output) {
    const parent = await realpath(resolve(output,'..'));
    const destination = join(parent,relative(resolve(output,'..'),output));
    const fromRepo = relative(root,destination);
    assert.ok((fromRepo.startsWith('..'+sep) || isAbsolute(fromRepo)) && !/(onedrive|dropbox|google drive)/i.test(destination));
    await mkdir(output,{recursive:true});
  }
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_TEST_EXECUTABLE});
});
test.after(async () => { await browser?.close(); });

async function open(width) {
  const context = await browser.newContext({viewport:{width,height:960}});
  await context.route('**/*',async route => {
    const url = new URL(route.request().url());
    const mathJax = url.origin === 'https://cdn.jsdelivr.net' && url.pathname.startsWith('/npm/mathjax@3/es5/');
    if (!mathJax && url.origin !== origin) return route.abort();
    const pathname = mathJax ? url.pathname.replace('/npm/mathjax@3/es5/','/assets/vendor/mathjax-3.2.2/es5/') : url.pathname;
    const file = resolve(root,'.' + decodeURIComponent(pathname));
    if (!file.startsWith(root+sep)) return route.abort();
    try {
      let body = await readFile(file);
      if (pathname === '/main.js') body = body.toString() + `
        window.readSouth = () => ({
          questions:tableauSelectionne, index:currentQuestionIndex, mode:currentQuestionAnswerMode,
          history:userAnswers, score, correctionIndex:currentCorrectionIndex,
          correctionStep, mixedModeDistribution
        });
      `;
      const formats = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff':'font/woff'};
      await route.fulfill({body,contentType:formats[extname(file)] ?? 'application/octet-stream'});
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      await route.fulfill({status:404});
    }
  });
  const errors = [];
  context.on('page',page => page.on('pageerror',error => errors.push(error.message)));
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  return {context,page,errors};
}

const state = page => page.evaluate(() => readSouth());
const range = (page,id,value) => page.locator('#'+id).evaluate((input,value) => {
  input.value = value === 'max' ? input.max : String(value);
  input.dispatchEvent(new Event('input',{bubbles:true}));
},value);

async function start(page,mode,presentation,custom,quota) {
  await page.goto(origin+'/questions_flash.html?table='+(custom ? 'dnb_personnalisee' : subject));
  if (custom) {
    await page.locator('[name="dnb-nature"][value="fixed"]').check();
    await page.getByRole('button',{name:'Sous-domaines : Transformations',exact:true}).click();
    await page.getByRole('checkbox',{name:/^Symétrie centrale \(/}).check();
    await range(page,'dnb-count','max');
    await page.getByRole('button',{name:'Générer la série'}).click();
  }
  await page.locator('#mode-'+mode).click();
  await page.locator('#mode-'+presentation).click();
  await range(page,'time-slider','max');
  if (!custom) await range(page,'question-count-slider','max');
  if (mode === 'mixed') await range(page,'mixed-qcm-slider',quota);
  await page.locator('#start').click();
  await page.evaluate(() => document.activeElement.blur());
}

async function composed(page,scope='#question,#feedback,#qcm-buttons') {
  await page.waitForFunction(() => window.MathJax?.startup?.document);
  await page.evaluate(() => MathJax.startup.promise);
  await page.waitForFunction(scope => [...document.querySelectorAll(scope)]
    .every(node => !/\\[()[\]]/.test(node.innerText)),scope);
  assert.equal(await page.locator('mjx-merror,[data-mjx-error]').count(),0);
  const layout = await page.evaluate(scope => {
    const math = [...document.querySelectorAll(scope)].flatMap(node =>
      [...node.querySelectorAll('mjx-container, svg')]).filter(node => node.getBoundingClientRect().width);
    return {width:innerWidth,scroll:document.documentElement.scrollWidth,
      overflow:math.filter(node => {
        const {left,right} = node.getBoundingClientRect();
        return left < -1 || right > innerWidth+1;
      }).map(node => node.textContent.slice(0,80))};
  },scope);
  assert.ok(layout.scroll <= layout.width+1,JSON.stringify(layout));
  assert.deepEqual(layout.overflow,[]);
}

async function checkFigures(page,question,correcting) {
  if (question.id === 'q3') {
    const sides = await page.locator('#question [data-triangle-side]').evaluateAll(lines =>
      lines.map(line => {
        const p = (x,y) => new DOMPoint(Number(line.getAttribute(x)),Number(line.getAttribute(y))).matrixTransform(line.getCTM());
        const a = p('x1','y1'), b = p('x2','y2');
        return {name:line.dataset.triangleSide,length:Math.hypot(b.x-a.x,b.y-a.y),
          angle:Math.atan2(a.y-b.y,b.x-a.x)*180/Math.PI,color:getComputedStyle(line).stroke};
      }));
    const [leg1,leg2,hypotenuse] = sides;
    assert.ok(Math.abs(leg1.length/leg2.length-4/3)<1e-5);
    assert.ok(Math.abs(hypotenuse.length/leg2.length-5/3)<1e-5);
    assert.ok(Math.abs(leg1.angle-20)<1e-5);
    assert.ok(Math.abs(leg2.angle-110)<1e-5);
    assert.deepEqual(sides.filter(side => side.color === 'rgb(255, 138, 128)').map(side => side.name),
      correcting ? ['leg1','leg2'] : []);
    assert.equal(await page.locator('#feedback .dnb-sud-figure svg').count(),0);
  }
  if (question.answerMode === 'qcm') {
    const figure = page.locator('#question .dnb-sud-symmetry-figure');
    assert.equal(await figure.locator('polyline:visible').count(),correcting ? 5 : 2);
    const segments = await figure.locator('polyline:nth-child(n+3)').evaluateAll(lines =>
      lines.map(line => ({
        points:[...line.points].map(p => [p.x,p.y]),
        color:getComputedStyle(line).stroke
      })));
    for (const {points,color} of segments) {
      const [[x1,y1],[x2,y2]] = points;
      assert.ok(Math.abs((x1+x2)/2-350)<1e-5 && Math.abs((y1+y2)/2-107.5)<1e-5);
      if (correcting) assert.equal(color,'rgb(255, 138, 128)');
    }
    assert.equal(await page.locator('#feedback .dnb-sud-figure svg').count(),0);
  }
}

async function captureFigure(page,width,id,stage) {
  const figure = page.locator('#question .dnb-sud-figure svg');
  await figure.evaluate(async svg => {
    svg.scrollIntoView({block:'center',behavior:'instant'});
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  await figure.screenshot({path:join(output,'figure-'+width+'-'+id+'-'+stage+'.png')});
}

async function exportPdfs(page,mode,seen,custom) {
  for (const variant of ['archive','statement','correction']) {
    await page.locator('#export-evaluation').click();
    if (variant !== 'archive') {
      await page.locator('[name="export-type"][value="evaluation"]').check();
      await page.locator('[name="evaluation-mode"][value="'+variant+'"]').check();
    }
    const [popup] = await Promise.all([page.waitForEvent('popup'),page.locator('[data-action="export"]').click()]);
    try {
      await popup.waitForFunction(() => document.documentElement.hasAttribute('data-export-ready'));
      await popup.emulateMedia({media:'print'});
      const sections = popup.locator('.evaluation-question');
      assert.equal(await sections.count(),seen.length);
      assert.equal(await popup.locator('mjx-merror,[data-mjx-error]').count(),0);
      assert.equal(await popup.locator('.evaluation-student-identity').count(),Number(variant==='statement'));
      for (const [index,{question,choices,mode:effectiveMode}] of seen.entries()) {
        const section = sections.nth(index);
        const printedChoices = (await section.locator('.archive-qcm > div').allInnerTexts()).map(s => s.replace(/^[A-Z]\.\s*/,''));
        if (custom || variant==='archive' || question.answerMode==='qcm') assert.deepEqual(printedChoices,choices);
        else assert.deepEqual(printedChoices.sort(),[...choices].sort());
        assert.equal(await section.locator('.evaluation-response-space').count(),
          Number(variant==='statement' && effectiveMode==='direct'));
        if (question.question.includes('dnb-sud-question') && variant !== 'statement') {
          const correction = section.locator('.evaluation-answer');
          assert.match(await correction.innerText(),/Réponse :/);
          assert.equal(await correction.evaluate(el => getComputedStyle(el).color),'rgb(255, 138, 128)');
          if (question.id==='q5') assert.match(await correction.innerText(),/33[\s\S]*99/);
        }
        if ((question.id==='q3' && question.question.includes('dnb-sud-question')) || question.answerMode==='qcm') {
          assert.equal(await section.locator('.dnb-sud-figure:visible svg').count(),1);
        }
      }
      if (output) await popup.pdf({path:join(output,(custom?'personnalise':'officiel')+'-'+mode+'-'+variant+'.pdf'),
        preferCSSPageSize:true,printBackground:true});
    } finally { await popup.close(); }
  }
}

async function run(width,mode,presentation,custom,print=false) {
  const {context,page,errors} = await open(width);
  try {
    const quota = !custom && width===1440 ? 3 : 0;
    await start(page,mode,presentation,custom,quota);
    const {questions,mixedModeDistribution} = await state(page);
    assert.ok(questions.some(q => q.answerMode==='qcm'));
    if (mode==='mixed') assert.equal(mixedModeDistribution.filter(mode => mode==='qcm').length,Math.max(1,quota));
    const seen = [];
    for (const [index,question] of questions.entries()) {
      const actual = await state(page);
      assert.equal(actual.index,index);
      const expected = question.answerMode==='qcm' ? 'qcm' : mode==='mixed' ? mixedModeDistribution[index] : mode;
      assert.equal(actual.mode,expected);
      await composed(page);
      const isSouth = question.question.includes('dnb-sud-question');
      const qcm = page.locator('#qcm-buttons button:visible');
      assert.equal(await qcm.count(),expected==='qcm' ? question.possible_answers.length : 0);
      if (question.answerMode==='qcm') {
        assert.equal(await page.locator('#user-answer').isVisible(),false);
        await checkFigures(page,question,false);
      } else if (isSouth && question.id==='q3') await checkFigures(page,question,false);
      if (output && !custom && mode==='direct' && presentation==='response' && ['q3','q4'].includes(question.id)) {
        await captureFigure(page,width,question.id,'enonce');
      }
      seen.push({question,mode:actual.mode,choices:await qcm.allInnerTexts()});
      if (presentation==='slideshow') {
        await page.keyboard.press('Shift+Enter');
        continue;
      }
      if (actual.mode==='qcm') {
        const correct = getCorrectQCMAnswer({question});
        const values = await qcm.evaluateAll(nodes => nodes.map(node => node.dataset.answer));
        await qcm.nth(values.indexOf(String(correct))).click();
        await page.locator('#submit').click();
      } else {
        const field = page.locator('#user-answer');
        const pasteUnicode = isSouth && question.id==='q6' && mode==='direct';
        if (pasteUnicode) {
          await context.grantPermissions(['clipboard-read','clipboard-write'],{origin});
          const previous = await page.evaluate(() => navigator.clipboard.readText());
          try {
            await page.evaluate(() => navigator.clipboard.writeText('−7'));
            await field.press('Control+v');
            await page.waitForFunction(() => document.getElementById('user-answer').value === '−7');
          } finally {
            await page.evaluate(text => navigator.clipboard.writeText(text),previous);
          }
        } else await field.fill(String(question.answers[0]));
        await field.press('Enter');
        if (pasteUnicode) assert.match(await page.locator('#feedback').innerText(),/Bonne réponse/);
      }
      if (isSouth) {
        await composed(page);
        assert.match(await page.locator('#feedback').innerText(),/Réponse :/);
        await checkFigures(page,question,true);
      }
      if (index+1<questions.length) await page.locator('#next').click();
    }
    if (presentation==='slideshow') {
      await page.keyboard.press('Enter');
      for (const [index,question] of questions.entries()) {
        const feedback = page.locator('#feedback');
        assert.equal((await state(page)).correctionIndex,index);
        await page.keyboard.press('Enter');
        await composed(page);
        assert.doesNotMatch(await feedback.innerText(),/Bonne réponse|Réponse incorrecte|Étape 1\/1/);
        if (question.question.includes('dnb-sud-question') && question.progressiveCorrection) {
          const count = question.progressiveCorrection.steps.length;
          const counter = feedback.locator('.progressive-correction-counter');
          assert.match(await counter.innerText(),new RegExp('1/'+count));
          await checkFigures(page,question,true);
          if (output && !custom && mode==='direct' && ['q3','q4'].includes(question.id)) {
            await captureFigure(page,width,question.id,'corrige');
          }
          await page.keyboard.press('Enter');
          assert.match(await counter.innerText(),new RegExp('2/'+count));
          if (question.id==='q9') assert.equal(await feedback.locator('.dnb-sud-highlight').count(),2);
          await page.keyboard.press('ArrowUp');
          assert.match(await counter.innerText(),new RegExp('1/'+count));
          await page.keyboard.press('Shift+Enter');
          assert.match(await counter.innerText(),/Correction complète/);
        }
        await page.keyboard.press('Enter');
      }
      await page.locator('#export-evaluation').waitFor();
      if (print) await exportPdfs(page,mode,seen,custom);
    }
    if (!custom && presentation==='response') assert.equal((await state(page)).score,9);
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }
}

const options = {skip:!chromium && 'Playwright requis', timeout:360000,concurrency:3};
test('Sujet officiel, 320, 375, 1440 px, six parcours et neuf PDF',options,async t => {
  const jobs = [320,375,1440].flatMap(width => modes.flatMap(mode => presentations.map(presentation =>
    [width,mode,presentation])));
  await Promise.all(jobs.map(([width,mode,presentation]) =>
    t.test([width,mode,presentation].join(' '),() => run(width,mode,presentation,false,width===1440 && presentation==='slideshow'))));
});
test('Série personnalisée : QCM imposé dans les six parcours et leurs exports',options,async t => {
  await Promise.all(modes.flatMap(mode => presentations.map(presentation =>
    t.test([mode,presentation].join(' '),() => run(375,mode,presentation,true,presentation==='slideshow')))));
});

test('Signe moins saisi au clavier : entiers, coordonnées, algèbre et notation scientifique',options,async t => {
  for (const [source, index, input] of [
    [subject,5,'−7'],
    ['sujet_0_num_1_decembre_2025_pro',0,'(3;−1)'],
    ['sujet_de_reference_num_1_septembre_2026_gen',5,'−5a−13'],
    ['polynesie_juin_2026_pro',2,'6,47*10^−3']
  ]) await t.test(source,async () => {
    const {context,page} = await open(375);
    try {
      await page.goto(origin+'/questions_flash.html?table='+source);
      await page.locator('#mode-direct').click();
      await page.locator('#mode-response').click();
      await range(page,'question-count-slider','max');
      await range(page,'time-slider','max');
      await page.locator('#start').click();
      const field = page.locator('#user-answer');
      for (let i=0;i<index;i++) {
        if ((await state(page)).mode === 'qcm') {
          await page.locator('#qcm-buttons button').first().click();
          await page.locator('#submit').click();
        } else {
          await field.fill('0');
          await field.press('Enter');
        }
        await page.locator('#next').click();
      }
      const before = (await state(page)).score;
      await field.fill('');
      await field.pressSequentially(input);
      assert.equal(await field.inputValue(),input);
      await field.press('Enter');
      assert.match(await page.locator('#feedback').innerText(),/Bonne réponse/);
      assert.equal((await state(page)).score,before+1);
    } finally { await context.close(); }
  });
});
