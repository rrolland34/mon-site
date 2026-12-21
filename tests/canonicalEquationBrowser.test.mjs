import test from 'node:test';
import { qualifyEquations } from './helpers/qualifyEquations.mjs';

test('2G.3 — lecteur et impressions A4',{timeout:150000},
  t=>qualifyEquations(t,'/tests/fixtures/canonicalEquation.mjs'));
