/**
 * utils.js — drobne narzędzia współdzielone: debounce, clamp, CSV, schowek, pobieranie plików.
 */
(function (root) {
  'use strict';
  const BizCalc = (root.BizCalc = root.BizCalc || {});

  function debounce(fn, wait) {
    let timer = null;
    return function debounced(...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function downloadFile(name, content, mime) {
    const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /** Tablica wierszy → tekst CSV (domyślnie separator „;” dla polskiego Excela). */
  function toCSV(rows, sep) {
    const s = sep || ';';
    return rows
      .map((row) =>
        row
          .map((cell) => {
            const v = cell === null || cell === undefined ? '' : String(cell);
            return /[";\n\t]/.test(v) || v.includes(s) ? `"${v.replace(/"/g, '""')}"` : v;
          })
          .join(s)
      )
      .join('\r\n');
  }

  /** Pobiera CSV z BOM UTF-8 (poprawne polskie znaki w Excelu). */
  function downloadCSV(name, rows) {
    downloadFile(name, '﻿' + toCSV(rows, ';'), 'text/csv;charset=utf-8');
  }

  /** Kopiuje tekst do schowka (z obejściem dla file://). Zwraca Promise<boolean>. */
  function copyText(text) {
    if (navigator.clipboard && root.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        () => true,
        () => fallbackCopy(text)
      );
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (e) {
      ok = false;
    }
    ta.remove();
    return ok;
  }

  /** Liczba do CSV zgodna z językiem (PL: przecinek dziesiętny). */
  function csvNumber(value, digits) {
    const d = digits === undefined ? 2 : digits;
    const s = Number(value).toFixed(d);
    return BizCalc.i18n && BizCalc.i18n.getLang() === 'pl' ? s.replace('.', ',') : s;
  }

  BizCalc.utils = { debounce, clamp, escapeHtml, downloadFile, toCSV, downloadCSV, copyText, csvNumber };
})(typeof globalThis !== 'undefined' ? globalThis : window);
