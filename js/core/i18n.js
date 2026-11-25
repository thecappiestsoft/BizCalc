/**
 * i18n.js — tłumaczenia (PL/EN) i formatowanie liczb.
 *
 * Słowniki rejestrują się same w plikach js/i18n/<lang>.js przez BizCalc.i18n.register().
 * Statyczne elementy HTML:
 *   data-i18n="klucz"                       → textContent
 *   data-i18n-attr="aria-label:klucz;title:klucz2" → atrybuty
 * Dynamiczne teksty: BizCalc.i18n.t('klucz', { param: wartość }).
 */
(function (root) {
  'use strict';
  const BizCalc = (root.BizCalc = root.BizCalc || {});

  const STORAGE_KEY = 'bizcalc.lang';
  const LOCALES = { pl: 'pl-PL', en: 'en-GB' };
  const dicts = {};
  const listeners = new Set();
  let lang = 'pl';
  const nfCache = new Map();

  function register(code, dict) {
    dicts[code] = Object.assign(dicts[code] || {}, dict);
  }

  function t(key, params) {
    const dict = dicts[lang] || {};
    let s = key in dict ? dict[key] : key in (dicts.pl || {}) ? dicts.pl[key] : key;
    if (params) s = s.replace(/\{(\w+)\}/g, (m, p) => (p in params ? params[p] : m));
    return s;
  }

  function has(key) {
    return key in (dicts[lang] || {});
  }

  function getLang() {
    return lang;
  }

  function locale() {
    return LOCALES[lang] || 'pl-PL';
  }

  function detectInitial() {
    try {
      const saved = root.localStorage && root.localStorage.getItem(STORAGE_KEY);
      if (saved && dicts[saved]) return saved;
    } catch (e) {
      /* brak localStorage */
    }
    const nav = (root.navigator && root.navigator.language) || 'pl';
    return nav.toLowerCase().startsWith('pl') ? 'pl' : 'en';
  }

  function setLang(code) {
    if (!dicts[code]) return;
    lang = code;
    try {
      root.localStorage && root.localStorage.setItem(STORAGE_KEY, code);
    } catch (e) {
      /* ignoruj */
    }
    apply(document);
    listeners.forEach((fn) => fn(code));
  }

  function apply(scope) {
    const rootEl = scope || document;
    document.documentElement.lang = lang;
    document.title = t('app.title');
    rootEl.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    rootEl.querySelectorAll('[data-i18n-attr]').forEach((el) => {
      el.getAttribute('data-i18n-attr')
        .split(';')
        .forEach((pair) => {
          const [attr, key] = pair.split(':').map((s) => s.trim());
          if (attr && key) el.setAttribute(attr, t(key));
        });
    });
  }

  function onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  /**
   * Odmiana przez liczbę. Klucz słownika zawiera formy rozdzielone „|”:
   *   PL: „rok|lata|lat” (1 / 2–4 / 5+),  EN: „year|years”.
   */
  function plural(n, key) {
    const forms = t(key).split('|');
    if (lang === 'pl') {
      if (n === 1) return forms[0];
      const d = n % 10;
      const dd = n % 100;
      if (d >= 2 && d <= 4 && !(dd >= 12 && dd <= 14)) return forms[1] || forms[0];
      return forms[2] || forms[1] || forms[0];
    }
    return n === 1 ? forms[0] : forms[1] || forms[0];
  }

  /* ---------- Formatowanie ---------- */
  function nf(opts) {
    const k = locale() + JSON.stringify(opts);
    if (!nfCache.has(k)) nfCache.set(k, new Intl.NumberFormat(locale(), opts));
    return nfCache.get(k);
  }

  const fmt = {
    /** Kwota w groszach → „1 234,56 zł” / „PLN 1,234.56”. */
    money(gr) {
      return nf({ style: 'currency', currency: 'PLN', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(gr / 100);
    },
    /** Kwota w PLN (liczba) — np. dla osi wykresów. */
    moneyPLN(pln, digits) {
      const d = digits === undefined ? 2 : digits;
      return nf({ style: 'currency', currency: 'PLN', minimumFractionDigits: d, maximumFractionDigits: d }).format(pln);
    },
    compact(n) {
      return nf({ notation: 'compact', maximumFractionDigits: 1 }).format(n);
    },
    number(n, digits) {
      const d = digits === undefined ? 0 : digits;
      return nf({ minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
    },
    /** Ułamek → procent, np. 0.1371 → „13,71%”. */
    percent(fraction, digits) {
      const d = digits === undefined ? 2 : digits;
      return nf({ style: 'percent', minimumFractionDigits: d, maximumFractionDigits: d }).format(fraction);
    },
  };

  BizCalc.i18n = { register, t, has, plural, getLang, setLang, apply, onChange, locale, detectInitial, fmt, dicts };
})(typeof globalThis !== 'undefined' ? globalThis : window);
