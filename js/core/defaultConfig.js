/**
 * defaultConfig.js — wbudowany obiekt stawek prawnych (DEFAULT_TAX_CONFIG).
 *
 * Wszystkie kwoty w PLN, stawki jako ułamki (0.0976 = 9,76%).
 * Nauczyciel może je nadpisać w zakładce „Ustawienia” (zapis w localStorage).
 * Aby dodać nowy parametr: dopisz go tutaj, w schemacie js/views/settingsView.js
 * oraz etykietę `cfg.<ścieżka>` w plikach js/i18n/*.js.
 */
(function (root) {
  'use strict';
  const BizCalc = (root.BizCalc = root.BizCalc || {});

  BizCalc.DEFAULT_TAX_CONFIG = Object.freeze({
    yearLabel: 'Rok podatkowy 2026',
    minimumWage: 4806.0,
    averageWage: 9420.0, // prognozowane przeciętne wynagrodzenie (znacznik na suwaku płac)
    zusEmployee: {
      emerytalne: 0.0976,
      rentowe: 0.015,
      chorobowe: 0.0245,
      zdrowotne: 0.09,
    },
    zusEmployer: {
      emerytalne: 0.0976,
      rentowe: 0.065,
      wypadkowe: 0.0167,
      fp: 0.0245,
      fgsp: 0.001,
    },
    pit: {
      taxFreeAllowance: 30000.0,
      taxThreshold: 120000.0,
      rateFirstBracket: 0.12,
      rateSecondBracket: 0.32,
      monthlyTaxReduction: 300.0,
      employeeCostsBasic: 250.0,
      employeeCostsCommuter: 300.0,
    },
    /* Rozszerzenie specyfikacji: umowy cywilnoprawne */
    contracts: {
      kupRateStandard: 0.2,
      kupRateCopyright: 0.5,
    },
    /* Rozszerzenie specyfikacji: parametry JDG (stan na 2026 r.) */
    jdg: {
      scaleHealthRate: 0.09,
      linearRate: 0.19,
      linearHealthRate: 0.049,
      linearHealthDeductionLimit: 14100.0,
      minHealthBaseFactor: 1.0, // minimalna podstawa zdrowotnej = 100% płacy minimalnej
      ryczaltRates: [0.03, 0.055, 0.085, 0.12, 0.15],
      ryczaltHealthDeductionShare: 0.5,
      ryczaltHealth: {
        threshold1: 60000.0,
        threshold2: 300000.0,
        monthlyTier1: 498.35,
        monthlyTier2: 830.58,
        monthlyTier3: 1495.04,
      },
      zusPresets: {
        full: 1926.76, // „duży ZUS” z chorobowym
        preferential: 456.19, // „mały ZUS” z chorobowym
        startRelief: 0.0, // ulga na start
      },
    },
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);
