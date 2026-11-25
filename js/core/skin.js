/**
 * skin.js — przełącznik wyglądu (skórki): „zeszyt” (domyślna) lub „kasa”.
 * Atrybut data-skin na <html>; wybór zapamiętywany w localStorage.
 * Przyciski: [data-skin] w nagłówku (tylko ikony).
 *
 * Nowa skórka: dodaj wartość do SKINS, tokeny w css/variables.css,
 * plik css/skins/<nazwa>.css, przycisk w index.html i etykietę skin.<nazwa> w i18n.
 */
(function (root) {
  'use strict';
  const BizCalc = (root.BizCalc = root.BizCalc || {});
  const STORAGE_KEY = 'bizcalc.skin';
  const SKINS = ['zeszyt', 'kasa'];
  const DEFAULT_SKIN = 'zeszyt';

  function get() {
    const s = document.documentElement.getAttribute('data-skin');
    return SKINS.includes(s) ? s : DEFAULT_SKIN;
  }

  function updateButtons() {
    const current = get();
    document.querySelectorAll('button[data-skin]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.skin === current)));
  }

  function set(skin) {
    const value = SKINS.includes(skin) ? skin : DEFAULT_SKIN;
    document.documentElement.setAttribute('data-skin', value);
    try {
      root.localStorage && root.localStorage.setItem(STORAGE_KEY, value);
    } catch (e) {
      /* ignoruj */
    }
    updateButtons();
    document.dispatchEvent(new CustomEvent('bizcalc:skinchange', { detail: value }));
  }

  function init() {
    let saved = null;
    try {
      saved = root.localStorage && root.localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      saved = null;
    }
    document.documentElement.setAttribute('data-skin', SKINS.includes(saved) ? saved : DEFAULT_SKIN);
    document.querySelectorAll('button[data-skin]').forEach((b) => b.addEventListener('click', () => set(b.dataset.skin)));
    updateButtons();
  }

  BizCalc.skin = { init, get, set, SKINS };
})(typeof globalThis !== 'undefined' ? globalThis : window);
