import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { checkAnswerSmart } from '../core/correcteur.js';
import { getDnbSources, loadExercise } from '../core/exerciseLoader.js';
import { createMixedModeDistribution } from '../core/mixedMode.js';
import { drawSession } from '../exercices/dnb/automatismes_dnb_entrainement_01_pro.js';

const trainingId = 'automatismes_dnb_entrainement_01_pro';
const correct = (question, userInput, qcm = false) => checkAnswerSmart({
  userInput,
  validAnswers: qcm ? [question.qcmAnswer] : question.answers,
  answerRule: qcm ? question.qcmAnswerRule : question.answerRule
}).correct;

test('Série professionnelle différée, hors banque DNB et autonome à l’import', () => {
  const training = loadExercise(trainingId);
  assert.equal(training.series, 'Professionnelle');
  assert.equal(training.questionCapacity, 9);
  assert.equal(training.questions, undefined);
  assert.equal(getDnbSources().length, 17);
  assert.ok(!getDnbSources().some(source => source.sourceId === trainingId));
  const url = new URL('../exercices/dnb/' + trainingId + '.js', import.meta.url).href;
  execFileSync(process.execPath, ['--input-type=module', '-e', `
    Math.random = () => { throw Error('Tirage global'); };
    crypto.getRandomValues = () => { throw Error('Tirage prématuré'); };
    const {default:exercise} = await import(${JSON.stringify(url)});
    for (const key of Object.keys(exercise)) void exercise[key];
    exercise.drawSession(17);
  `]);
});

test('Tirages historiques et état aléatoire identiques aux témoins avant extraction', async () => {
  const { generatePythagorasConverseExercise } = await import('../exercices/generators/pythagorasConverseGenerator.js');
  const ids = ['reperage_repere_orthonorme', 'ecriture_scientifique', 'vitesse_moyenne', 'statistiques'];
  const witnesses = [
    [17, 315, 2369718950, '5f03ba956f9428f39bbff1d855b35b9a33074da720ff985d4b2851a450ed56c4'],
    [2026, 323, 159038299, 'd44c64f025c0427bf1520114a25159fb95ce390323dbbc680f014ebf14961c23'],
    [98765, 320, 3440206093, 'd7c191390240213b92f2f02a1dc422c0b4393e844940e8843db8264ac6ece17e']
  ];
  const saved = Math.random;
  try {
    for (const [seed, expectedCalls, expectedState, expectedHash] of witnesses) {
      let state = seed;
      let calls = 0;
      Math.random = () => {
        calls++;
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 2 ** 32;
      };
      drawSession(seed);
      const data = [
        ...ids.map(id => loadExercise(id).generateQuestions()),
        ...['converse', 'contrapositive', 'random'].map(generatePythagorasConverseExercise)
      ];
      assert.equal(calls, expectedCalls);
      assert.equal(state, expectedState);
      assert.equal(createHash('sha256').update(JSON.stringify(data)).digest('hex'), expectedHash);
    }
  } finally {
    Math.random = saved;
  }
});

test('Graine, répartition du Mixte et permutation des deux pages', () => {
  const snapshot = seed => {
    const { questions, mixedRandom } = drawSession(seed);
    return [JSON.parse(JSON.stringify(questions)), createMixedModeDistribution(9, 4, mixedRandom)];
  };
  assert.deepEqual(snapshot(1234), snapshot(1234));
  assert.notDeepEqual(snapshot(1234), snapshot(2345));
  for (let seed = 0; seed < 40; seed++) {
    const [questions, modes] = snapshot(seed);
    assert.equal(modes.filter(mode => mode === 'qcm').length, 4);
    assert.equal(new Set(questions.map(q => q.id)).size, 9);
    assert.equal(questions[0].id, 'q1');
    assert.ok(questions.slice(5).some(q => q.id === 'q9'));
    assert.ok(questions.slice(0, 5).some(q => q.id === 'q5'));
    assert.ok(questions.slice(5).some(q => q.id === 'q6'));
    assert.equal(questions.slice(0, 5).filter(q => ['q4', 'q8'].includes(q.id)).length, 1);
    questions.forEach((q, index) => {
      const html = typeof q.question === 'string' ? q.question : q.question.direct;
      assert.equal(html.includes(' dnb-pro-page-two'), index === 5);
    });
  }
});

test('1 000 graines, exactitude des neuf questions et couverture des cas', () => {
  const coverage = Object.fromEntries(Array.from({ length: 9 }, (_, i) => ['q' + (i + 1), new Set()]));
  for (let seed = 0; seed < 1000; seed++) {
    for (const q of drawSession(Math.imul(seed + 1, 2654435761)).questions) {
      const data = q.sourceData;
      const options = q.qcmOptions.map(option => option.value);
      assert.equal(options.length, 4, q.id);
      assert.equal(new Set(options).size, 4, q.id);
      assert.ok(correct(q, q.answers[0]), q.id);
      const rightChoice = q.qcmOptions.find(option => option.id === q.qcmAnswer);
      for (const option of q.qcmOptions) assert.equal(correct(q, option.id, true), option === rightChoice);
      let expected = q.answers[0];
      switch (q.id) {
        case 'q1': {
          const { x, y } = data;
          assert.ok([x, y].every(n => Number.isInteger(n) && Math.abs(n) <= 4));
          expected = `A(${x};${y})`;
          assert.ok(correct(q, `(${x};${y})`));
          assert.ok(!correct(q, `B(${x};${y})`));
          assert.ok(!correct(q, `(${y};${x})`));
          assert.deepEqual(q.givenPoint, { x, y, name: 'A' });
          coverage.q1.add(`${Math.sign(x)};${Math.sign(y)}`);
          break;
        }
        case 'q2': {
          const { numerator: n, denominator: d } = data;
          expected = n / d;
          assert.ok(correct(q, expected.toFixed(4).replace('.', ',')));
          assert.ok(!correct(q, `${n}/${d}`));
          coverage.q2.add(`${n}/${d}`);
          break;
        }
        case 'q3': {
          assert.equal(data.notes.length, 4);
          assert.ok(data.notes.every(n => Number.isInteger(n) && n >= 0 && n <= 20));
          const [, a, b] = [...data.notes].sort((x, y) => x - y);
          expected = (a + b) / 2;
          assert.ok(correct(q, expected.toFixed(3).replace('.', ',')));
          assert.ok(!correct(q, `${a + b}/2`));
          coverage.q3.add(expected % 1);
          break;
        }
        case 'q4': {
          const { coefficient, exponent, value } = data;
          assert.equal(Math.round(coefficient * 10 ** exponent), value);
          assert.ok(Number.isInteger(value) && value > 1e9);
          assert.ok(!correct(q, String(value)));
          assert.ok(!correct(q, `${coefficient * 10}*10^${exponent - 1}`));
          assert.equal(options.filter(value => correct(q, value)).length, 1);
          coverage.q4.add(value);
          break;
        }
        case 'q5': {
          const total = data.counts.reduce((sum, n) => sum + n, 0);
          const favorable = data.counts[data.colorIndex];
          assert.ok(total >= 6 && total <= 10);
          expected = `${favorable}/${total}`;
          assert.ok(correct(q, `${favorable * 3}/${total * 3}`));
          assert.ok(!correct(q, '1/0'));
          const rationals = options.map(option => option.split('/').map(BigInt));
          assert.ok(rationals.every(([n, d]) => n > 0n && d > 0n && n <= d));
          assert.ok(rationals.every(([n, d], i) =>
            rationals.slice(0, i).every(([a, b]) => n * b !== a * d)));
          coverage.q5.add(data.colorIndex);
          break;
        }
        case 'q6': {
          const { bySide } = data;
          const [[side, c], [, b], [, a]] = Object.entries(bySide).sort(([, x], [, y]) => y - x);
          assert.ok(a + b > c && c <= 10);
          expected = a ** 2 + b ** 2 === c ** 2 ? 'ABC'.replace(new RegExp('[' + side + ']', 'g'), '') : 'non rectangle';
          assert.ok(correct(q, expected === 'non rectangle' ? 'pas rectangle' : 'en ' + expected));
          const proof = q.display_answer.direct;
          assert.ok(proof.includes(String.raw`[\mathrm{${side}}]`));
          assert.ok(proof.includes(String.raw`\boxed{${c ** 2}}`));
          assert.ok(proof.includes(String.raw`\boxed{${a ** 2 + b ** 2}}`));
          assert.match(proof, expected === 'non rectangle' ? /\\neq.*contraposée/ : /réciproque.*est rectangle/);
          const negativeChoice = q.qcmOptions.find(option => option.value === 'non rectangle');
          assert.match(negativeChoice.text, /\\text\{[^}]*n’est pas rectangle\./);
          coverage.q6.add(expected);
          break;
        }
        case 'q7': {
          const value = data.litres / 1000;
          expected = `${value} m3`;
          assert.ok(correct(q, value.toFixed(5).replace('.', ',') + ' m³'));
          assert.ok(!correct(q, String(value)));
          assert.ok(!correct(q, data.litres + ' dm3'));
          coverage.q7.add(data.litres);
          break;
        }
        case 'q8': {
          const { speed, duration } = data;
          assert.ok([60, 80, 100, 120].includes(speed));
          assert.ok(duration >= 1 && duration <= 4 && Number.isInteger(2 * duration));
          expected = `${speed * duration} km`;
          assert.ok(!correct(q, String(speed * duration)));
          coverage.q8.add(`${speed};${duration}`);
          break;
        }
        case 'q9': {
          const { start, multiplier } = data;
          assert.ok(start >= 1 && start <= 5 && multiplier >= 2 && multiplier <= 5);
          expected = start * start * multiplier;
          assert.equal(q.progressiveCorrection.blockIds.length, 6);
          assert.ok(q.progressiveCorrection.source.includes(`((résultat) * (${multiplier}))`));
          coverage.q9.add(`${start};${multiplier}`);
          break;
        }
      }
      assert.equal(q.answers[0], String(expected), q.id);
      const qcmValue = q.id === 'q7' ? rightChoice.value + ' m3' : String(rightChoice.value);
      assert.ok(correct(q, qcmValue), q.id);
    }
  }
  assert.deepEqual(Object.values(coverage).map(set => set.size), [8, 22, 2, 12, 3, 4, 8, 28, 20]);
});
