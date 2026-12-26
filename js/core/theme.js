/**
 * theme.js — przełącznik motywu jasny/ciemny (atrybut data-theme na <html>).
 * Wybór zapisywany w localStorage; domyślnie zgodny z ustawieniem systemu.
 */
(function (root) {
  'use strict';
  const BizCalc = (root.BizCalc = root.BizCalc || {});
  const STORAGE_KEY = 'bizcalc.theme';

  function systemTheme() {
    return root.matchMedia && root.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function saved() {
    try {
      return root.localStorage && root.localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      return null;
    }
  }

  function get() {
    return document.documentElement.getAttribute('data-theme') || 'light';
  }

  function set(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      root.localStorage && root.localStorage.setItem(STORAGE_KEY, theme);
    } catch (e) {
      /* ignoruj */
    }
    updateButton();
    document.dispatchEvent(new CustomEvent('bizcalc:themechange', { detail: theme }));
  }

  function updateButton() {
    const btn = document.getElementById('themeToggle');
    if (!btn) return;
    const dark = get() === 'dark';
    btn.setAttribute('data-pressed', String(dark)); // cappy-a11y v1: stan mówi sama nazwa („Włącz tryb jasny”)
    btn.setAttribute('data-i18n-attr', `aria-label:${dark ? 'theme.toLight' : 'theme.toDark'};title:${dark ? 'theme.toLight' : 'theme.toDark'}`);
    if (BizCalc.i18n) {
      const label = BizCalc.i18n.t(dark ? 'theme.toLight' : 'theme.toDark');
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
    }
  }

  function init() {
    document.documentElement.setAttribute('data-theme', saved() || systemTheme());
    const btn = document.getElementById('themeToggle');
    if (btn) btn.addEventListener('click', () => set(get() === 'dark' ? 'light' : 'dark'));
    updateButton();
  }

  BizCalc.theme = { init, get, set };
})(typeof globalThis !== 'undefined' ? globalThis : window);
