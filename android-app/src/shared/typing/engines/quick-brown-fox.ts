// AUTO-COPIED from the website by scripts/sync-shared.mjs. Edit the website file, then run npm run sync-shared.
/**
 * Quick Brown Fox Typing Practice
 * Net-speed qualifying test. English 30 WPM / Hindi 25 WPM in 5 minutes.
 * Touch-typing practice on pangrams.
 *
 * Edit this file to change ONLY this exam. Shared math lives in ../core.ts;
 * the default net-speed rule lives in ./_standard.ts.
 */
import type { CategoryConfig } from '../types';
import { makeStandardEngine } from './_standard';

export const config: CategoryConfig = {
  key: 'quick-brown-fox',
  slug: 'quick-brown-fox',
  name: 'Quick Brown Fox Typing Practice',
  durationMinutes: 5,
  qualifyingSpeed: { en: 30, hi: 25 },
  backspaceAllowed: true,
  language: 'both',
  notes: 'Touch-typing practice on pangrams.',
};

const engine = makeStandardEngine(config);
export const evaluate = engine.evaluate;
export default engine;
