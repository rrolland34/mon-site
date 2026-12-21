import test from 'node:test';
import { qualifyEquations } from './helpers/qualifyEquations.mjs';

test('2G.2 — lecteur et impressions A4',{timeout:150000},
  t=>qualifyEquations(t,'/tests/fixtures/recursiveEquation.mjs'));
