/**
 * money.js — biblioteka operacji na groszach.
 *
 * Wszystkie kwoty w silnikach obliczeniowych są liczbami całkowitymi (grosze),
 * co eliminuje błędy zmiennoprzecinkowe IEEE 754 (np. 0.1 + 0.2 !== 0.3).
 *
 * Konwencja nazw: zmienne z sufiksem `Gr` przechowują grosze.
 */
(function (root) {
  'use strict';
  const BizCalc = (root.BizCalc = root.BizCalc || {});

  /** Stabilne zaokrąglenie: usuwa „szum” typu 100.49999999 przed Math.round. */
  function stableRound(x) {
    return Math.round(Number(x.toFixed(6)));
  }

  /** PLN (liczba) → grosze (int). Wartości nieliczbowe dają 0. */
  function toGr(pln) {
    const n = Number(pln);
    if (!Number.isFinite(n)) return 0;
    return stableRound(n * 100);
  }

  /** Grosze (int) → PLN (liczba). */
  function fromGr(gr) {
    return gr / 100;
  }

  function add(...values) {
    return values.reduce((s, v) => s + v, 0);
  }

  function sub(a, ...values) {
    return values.reduce((s, v) => s - v, a);
  }

  /** Mnożenie kwoty w groszach przez współczynnik (np. stawkę %), wynik zaokrąglony do grosza. */
  function mul(gr, factor) {
    return stableRound(gr * factor);
  }

  /** Zaokrąglenie kwoty w groszach do pełnych złotych (końcówki < 50 gr pomija się, ≥ 50 gr w górę). */
  function roundPLN(gr) {
    return stableRound(gr / 100) * 100;
  }

  /** Suma pola `gr` w tablicy pozycji [{ key, gr }]. */
  function sumItems(items) {
    return items.reduce((s, it) => s + it.gr, 0);
  }

  BizCalc.money = { toGr, fromGr, add, sub, mul, roundPLN, sumItems, stableRound };
})(typeof globalThis !== 'undefined' ? globalThis : window);
