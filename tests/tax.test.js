/**
 * tax.test.js — testy jednostkowe silników obliczeniowych (zgodność co do 1 grosza).
 *
 * Uruchomienie (Node.js ≥ 18, bez instalowania zależności):
 *   node --test tests/tax.test.js tests/i18n.test.js
 * lub
 *   npm test
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

// Pliki przeglądarkowe rejestrują się w globalThis.BizCalc — ładujemy je w kolejności z index.html.
['core/money', 'core/defaultConfig', 'calc/calcSalaries', 'calc/calcBep', 'calc/calcLoans', 'calc/calcJdg'].forEach((f) =>
  require(path.join(__dirname, '..', 'js', f + '.js'))
);
const B = globalThis.BizCalc;
const cfg = B.DEFAULT_TAX_CONFIG;
const M = B.money;

/* ---------------- money.js ---------------- */
test('money: grosze eliminują błąd IEEE 754 (0.1 + 0.2)', () => {
  assert.notEqual(0.1 + 0.2, 0.3);
  assert.equal(M.add(M.toGr(0.1), M.toGr(0.2)), M.toGr(0.3));
});

test('money: toGr stabilnie zaokrągla (1.005 → 101 gr)', () => {
  assert.equal(M.toGr(1.005), 101);
  assert.equal(M.toGr('abc'), 0);
});

test('money: roundPLN – końcówki < 50 gr w dół, ≥ 50 gr w górę', () => {
  assert.equal(M.roundPLN(389710), 389700);
  assert.equal(M.roundPLN(16764), 16800);
  assert.equal(M.roundPLN(16749), 16700);
});

/* ---------------- calcSalaries.js ---------------- */
test('UoP: płaca minimalna 2026 (4806 zł, PIT-2) – netto 3605,85 zł', () => {
  const r = B.calc.salaries.calculate({ contract: 'uop', gross: 4806, pit2: true }, cfg);
  assert.equal(r.socialGr, 65891); // 469,07 + 72,09 + 117,75
  assert.equal(r.healthBaseGr, 414709);
  assert.equal(r.healthGr, 37324); // 9% × 4147,09
  assert.equal(r.pitBaseGr, 389700); // 4147,09 − 250 → 3897
  assert.equal(r.pitGr, 16800); // 467,64 − 300 = 167,64 → 168
  assert.equal(r.netGr, 360585);
  assert.equal(r.employerGr, 98428);
  assert.equal(r.employerCostGr, 579028);
});

test('UoP: bez PIT-2 zaliczka jest wyższa o 300 zł', () => {
  const a = B.calc.salaries.calculate({ contract: 'uop', gross: 4806, pit2: true }, cfg);
  const b = B.calc.salaries.calculate({ contract: 'uop', gross: 4806, pit2: false }, cfg);
  assert.equal(b.pitGr - a.pitGr, 30000);
});

test('UoP: ulga dla młodych zeruje PIT, składki bez zmian', () => {
  const r = B.calc.salaries.calculate({ contract: 'uop', gross: 6000, pit2: true, under26: true }, cfg);
  assert.equal(r.pitGr, 0);
  assert.equal(r.socialGr, M.toGr(6000 * 0.0976) + M.toGr(6000 * 0.015) + M.toGr(6000 * 0.0245));
});

test('UoP: zaliczka PIT nigdy nie jest ujemna', () => {
  const r = B.calc.salaries.calculate({ contract: 'uop', gross: 1000, pit2: true }, cfg);
  assert.equal(r.pitGr, 0);
  assert.ok(r.netGr > 0);
});

test('Zlecenie: student do 26 lat – brutto = netto', () => {
  const r = B.calc.salaries.calculate({ contract: 'zlecenie', gross: 3000, student: true, pit2: true }, cfg);
  assert.equal(r.netGr, 300000);
  assert.equal(r.employerCostGr, 300000);
});

test('Zlecenie: 5000 zł, bez chorobowej, PIT-2', () => {
  const r = B.calc.salaries.calculate({ contract: 'zlecenie', gross: 5000, pit2: true }, cfg);
  // społeczne: 488,00 + 75,00 = 563,00; zdrowotna 9% × 4437 = 399,33
  assert.equal(r.socialGr, 56300);
  assert.equal(r.healthGr, 39933);
  // KUP 20% × 4437 = 887,40; podstawa 3549,60 → 3550; PIT 426 − 300 = 126
  assert.equal(r.kupGr, 88740);
  assert.equal(r.pitBaseGr, 355000);
  assert.equal(r.pitGr, 12600);
  assert.equal(r.netGr, 500000 - 56300 - 39933 - 12600);
});

test('Dzieło: 2000 zł, KUP 20% → PIT 192 zł, brak składek', () => {
  const r = B.calc.salaries.calculate({ contract: 'dzielo', gross: 2000 }, cfg);
  assert.equal(r.socialGr, 0);
  assert.equal(r.healthGr, 0);
  assert.equal(r.pitGr, 19200);
  assert.equal(r.netGr, 180800);
  assert.equal(r.employerCostGr, 200000);
});

/* ---------------- calcBep.js ---------------- */
test('BEP: 10 000 zł / (50 − 30) = 500 szt., 25 000 zł', () => {
  const r = B.calc.bep.calculate({ fixedCosts: 10000, unitPrice: 50, unitVariableCost: 30, plannedQty: 800 });
  assert.equal(r.ok, true);
  assert.equal(r.bepQty, 500);
  assert.equal(r.bepValueGr, 2500000);
  assert.equal(r.profitAtPlannedGr, 600000);
  assert.equal(r.safetyMargin, 0.375);
});

test('BEP: wynik zaokrąglany w górę (Math.ceil)', () => {
  const r = B.calc.bep.calculate({ fixedCosts: 1000, unitPrice: 10, unitVariableCost: 7 });
  assert.equal(r.bepQty, 334);
});

test('BEP: cena ≤ koszt zmienny → błąd „noMargin”', () => {
  assert.equal(B.calc.bep.calculate({ fixedCosts: 1000, unitPrice: 20, unitVariableCost: 20 }).error, 'noMargin');
  assert.equal(B.calc.bep.calculate({ fixedCosts: 1000, unitPrice: 10, unitVariableCost: 25 }).ok, false);
});

/* ---------------- calcLoans.js ---------------- */
test('Kredyt: 100 000 zł, 6%, 120 mies. – rata równa 1110,21 zł', () => {
  assert.equal(B.calc.loans.annuityPaymentGr(10000000, 0.06, 120), 111021);
});

test('Kredyt: oprocentowanie 0% → K / n (bez NaN)', () => {
  const p = B.calc.loans.annuityPaymentGr(1200000, 0, 12);
  assert.equal(p, 100000);
  const r = B.calc.loans.calculate({ amount: 1000, ratePct: 0, months: 3 });
  assert.ok(r.annuity.rows.every((x) => Number.isFinite(x.paymentGr)));
  assert.equal(r.annuity.totalInterestGr, 0);
  assert.equal(r.annuity.totalPaidGr, 100000);
});

test('Kredyt: harmonogram kończy się saldem 0,00 zł (oba typy)', () => {
  const r = B.calc.loans.calculate({ amount: 333333.33, ratePct: 7.77, months: 241 });
  assert.equal(r.annuity.rows.at(-1).balanceGr, 0);
  assert.equal(r.decreasing.rows.at(-1).balanceGr, 0);
  const sumPrincipal = (rows) => rows.reduce((s, x) => s + x.principalGr, 0);
  assert.equal(sumPrincipal(r.annuity.rows), r.principalGr);
  assert.equal(sumPrincipal(r.decreasing.rows), r.principalGr);
});

test('Kredyt: raty malejące – pierwsza rata 1333,33 zł i niższe odsetki', () => {
  const r = B.calc.loans.calculate({ amount: 100000, ratePct: 6, months: 120 });
  assert.equal(r.decreasing.firstPaymentGr, 133333);
  assert.ok(r.decreasing.totalInterestGr < r.annuity.totalInterestGr);
});

test('Kredyt: limit okresu n ≤ 600 i brak wartości ujemnych', () => {
  const r = B.calc.loans.calculate({ amount: -5000, ratePct: 5, months: 999999 * 12 });
  assert.equal(r.months, 600);
  assert.equal(r.principalGr, 0);
});

/* ---------------- calcJdg.js ---------------- */
test('JDG: 120 000 zł przychodu, 20 000 kosztów, duży ZUS, ryczałt 12%', () => {
  const r = B.calc.jdg.calculate({ revenue: 120000, costs: 20000, zusMonthly: 1926.76, ryczaltRate: 0.12 }, cfg);
  const v = Object.fromEntries(r.variants.map((x) => [x.key, x]));
  // dochód = 120 000 − 20 000 − 23 121,12 = 76 878,88
  assert.equal(v.scale.incomeGr, 7687888);
  // skala: 76 879 × 12% − 3 600 = 5 625,48 → 5 625; zdrowotna 9% = 6 919,10
  assert.equal(v.scale.taxGr, 562500);
  assert.equal(v.scale.healthGr, 691910);
  // liniowy: zdrowotna = minimum 432,54 × 12 = 5 190,48; podatek 19% × 71 688 = 13 620,72 → 13 621
  assert.equal(v.linear.healthGr, 519048);
  assert.equal(v.linear.taxGr, 1362100);
  // ryczałt: próg II (830,58 × 12), podstawa 120 000 − 23 121,12 − 4 983,48 = 91 895,40 → 91 895; 12% = 11 027,40 → 11 027
  assert.equal(v.ryczalt.healthGr, 996696);
  assert.equal(v.ryczalt.taxGr, 1102700);
  assert.equal(r.bestKey, 'scale');
});

test('JDG: skala – drugi próg 32% powyżej 120 000 zł', () => {
  // 200 000: 120 000 × 12% − 3 600 + 80 000 × 32% = 10 800 + 25 600 = 36 400
  assert.equal(B.calc.jdg.scaleTaxGr(20000000, cfg.pit), 3640000);
});

test('JDG: wysoki dochód – podatek liniowy korzystniejszy od skali', () => {
  const r = B.calc.jdg.calculate({ revenue: 600000, costs: 50000, zusMonthly: 1926.76, ryczaltRate: 0.15 }, cfg);
  const v = Object.fromEntries(r.variants.map((x) => [x.key, x]));
  assert.ok(v.linear.netGr > v.scale.netGr);
  // limit odliczenia zdrowotnej (14 100 zł)
  assert.equal(v.linear.healthDeductionGr, 1410000);
});
