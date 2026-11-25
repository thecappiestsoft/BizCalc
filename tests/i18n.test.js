/**
 * i18n.test.js — sprawdza, czy słowniki PL i EN mają identyczny zestaw kluczy
 * i czy każde pole schematu ustawień ma etykietę.
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

globalThis.BizCalc = globalThis.BizCalc || {};
require(path.join(__dirname, '..', 'js', 'core', 'i18n.js'));
require(path.join(__dirname, '..', 'js', 'i18n', 'pl.js'));
require(path.join(__dirname, '..', 'js', 'i18n', 'en.js'));
require(path.join(__dirname, '..', 'js', 'core', 'defaultConfig.js'));

const { dicts } = globalThis.BizCalc.i18n;

test('PL i EN mają te same klucze', () => {
  const pl = Object.keys(dicts.pl).sort();
  const en = Object.keys(dicts.en).sort();
  assert.deepEqual(
    pl.filter((k) => !en.includes(k)),
    [],
    'brak w en.js'
  );
  assert.deepEqual(
    en.filter((k) => !pl.includes(k)),
    [],
    'brak w pl.js'
  );
});

test('Każdy parametr DEFAULT_TAX_CONFIG ma etykietę cfg.*', () => {
  const paths = [];
  (function walk(obj, prefix) {
    for (const [k, v] of Object.entries(obj)) {
      const p = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, p);
      else paths.push(p);
    }
  })(globalThis.BizCalc.DEFAULT_TAX_CONFIG, '');
  const missing = paths.filter((p) => !(`cfg.${p}` in dicts.pl) || !(`cfg.${p}` in dicts.en));
  assert.deepEqual(missing, []);
});
