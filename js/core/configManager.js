/**
 * configManager.js — zarządzanie stawkami (localStorage + import/eksport JSON).
 *
 * API: BizCalc.config.get(), set(cfg), reset(), exportJSON(), importFromFile(file),
 *      onChange(fn), sanitize(obj), fileName()
 */
(function (root) {
  'use strict';
  const BizCalc = (root.BizCalc = root.BizCalc || {});

  const STORAGE_KEY = 'bizcalc.taxConfig.v1';
  const listeners = new Set();
  let current = null;

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

  /**
   * Przepuszcza dane przez „szablon” domyślny: zachowuje tylko znane klucze
   * i poprawne typy. Chroni przed uszkodzonym lub złośliwym plikiem JSON.
   */
  function sanitize(def, val) {
    if (Array.isArray(def)) {
      if (!Array.isArray(val)) return clone(def);
      const nums = val.map(Number).filter((n) => Number.isFinite(n) && n > 0 && n <= 1);
      return nums.length ? nums : clone(def);
    }
    if (isPlainObject(def)) {
      const out = {};
      const src = isPlainObject(val) ? val : {};
      for (const key of Object.keys(def)) out[key] = sanitize(def[key], src[key]);
      return out;
    }
    if (typeof def === 'number') {
      const n = Number(val);
      return Number.isFinite(n) && n >= 0 && n <= 100000000 ? n : def;
    }
    if (typeof def === 'string') {
      return typeof val === 'string' && val.trim() ? val.trim().slice(0, 80) : def;
    }
    return def;
  }

  function deepFreeze(o) {
    Object.values(o).forEach((v) => v && typeof v === 'object' && deepFreeze(v));
    return Object.freeze(o);
  }

  function storageGet() {
    try {
      return root.localStorage ? root.localStorage.getItem(STORAGE_KEY) : null;
    } catch (e) {
      return null;
    }
  }
  function storageSet(value) {
    try {
      if (!root.localStorage) return;
      if (value === null) root.localStorage.removeItem(STORAGE_KEY);
      else root.localStorage.setItem(STORAGE_KEY, value);
    } catch (e) {
      /* tryb prywatny / brak dostępu — działamy w pamięci */
    }
  }

  function load() {
    let parsed = null;
    const raw = storageGet();
    if (raw) {
      try {
        parsed = JSON.parse(raw);
      } catch (e) {
        parsed = null;
      }
    }
    current = deepFreeze(sanitize(BizCalc.DEFAULT_TAX_CONFIG, parsed));
    return current;
  }

  function get() {
    return current || load();
  }

  function notify() {
    listeners.forEach((fn) => fn(current));
  }

  function set(cfg) {
    current = deepFreeze(sanitize(BizCalc.DEFAULT_TAX_CONFIG, cfg));
    storageSet(JSON.stringify(current));
    notify();
    return current;
  }

  /** Przywraca ustawienia fabryczne: czyści klucz w localStorage. */
  function reset() {
    storageSet(null);
    current = deepFreeze(clone(BizCalc.DEFAULT_TAX_CONFIG));
    notify();
    return current;
  }

  function isCustom() {
    return storageGet() !== null;
  }

  function fileName() {
    const m = String(get().yearLabel).match(/\d{4}/);
    return `stawki_${m ? m[0] : '2026'}.json`;
  }

  function exportJSON() {
    BizCalc.utils.downloadFile(fileName(), JSON.stringify(get(), null, 2), 'application/json');
  }

  /** Wczytuje plik JSON. Rzuca Error('invalid') gdy struktura nie przypomina TaxConfig. */
  function importFromFile(file) {
    return file.text().then((text) => {
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        throw new Error('invalid');
      }
      if (!isPlainObject(data) || !(isPlainObject(data.pit) || isPlainObject(data.zusEmployee))) {
        throw new Error('invalid');
      }
      return set(data);
    });
  }

  function onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  BizCalc.config = { get, set, reset, load, isCustom, exportJSON, importFromFile, onChange, sanitize, fileName, STORAGE_KEY };
})(typeof globalThis !== 'undefined' ? globalThis : window);
