/**
 * calcLoans.js — silnik rat równych (annuitetowych) i malejących + harmonogram spłat.
 *
 * Raty równe:   q = 1 + r/12;  Rata = K · qⁿ · (q − 1) / (qⁿ − 1)
 *               warunek brzegowy r = 0 → Rata = K / n (unika 0/0 = NaN)
 * Raty malejące: Część_kapitałowa = K / n
 *               Odsetki_m = (K − (m − 1) · Część_kapitałowa) · r/12
 *
 * Ostatnia rata koryguje różnice zaokrągleń, aby saldo wyniosło dokładnie 0,00 zł.
 */
(function (root) {
  'use strict';
  const BizCalc = (root.BizCalc = root.BizCalc || {});

  const MAX_MONTHS = 600;
  const MAX_AMOUNT = 100000000;

  function normalize(input) {
    const M = BizCalc.money;
    const principalGr = Math.min(M.toGr(MAX_AMOUNT), Math.max(0, M.toGr(input.amount)));
    const ratePct = Math.min(100, Math.max(0, Number(input.ratePct) || 0));
    const months = Math.min(MAX_MONTHS, Math.max(1, Math.floor(Number(input.months) || 1)));
    return { principalGr, r: ratePct / 100, ratePct, months };
  }

  /** Rata równa w groszach. */
  function annuityPaymentGr(principalGr, r, n) {
    if (n <= 0) return 0;
    if (r === 0) return Math.round(principalGr / n);
    const q = 1 + r / 12;
    const qn = Math.pow(q, n);
    return Math.round((principalGr * qn * (q - 1)) / (qn - 1));
  }

  function summarize(rows) {
    const totalPaidGr = rows.reduce((s, x) => s + x.paymentGr, 0);
    const totalInterestGr = rows.reduce((s, x) => s + x.interestGr, 0);
    return {
      rows,
      totalPaidGr,
      totalInterestGr,
      firstPaymentGr: rows.length ? rows[0].paymentGr : 0,
      lastPaymentGr: rows.length ? rows[rows.length - 1].paymentGr : 0,
    };
  }

  function scheduleAnnuity(principalGr, r, n) {
    const payment = annuityPaymentGr(principalGr, r, n);
    const rows = [];
    let balance = principalGr;
    for (let m = 1; m <= n; m++) {
      const interestGr = Math.round((balance * r) / 12);
      let principalPart = payment - interestGr;
      if (m === n || principalPart > balance) principalPart = balance;
      balance -= principalPart;
      rows.push({ month: m, paymentGr: principalPart + interestGr, principalGr: principalPart, interestGr, balanceGr: balance });
    }
    return Object.assign(summarize(rows), { paymentGr: payment });
  }

  function scheduleDecreasing(principalGr, r, n) {
    const capital = Math.round(principalGr / n);
    const rows = [];
    let balance = principalGr;
    for (let m = 1; m <= n; m++) {
      const interestGr = Math.round((balance * r) / 12);
      const principalPart = m === n ? balance : Math.min(capital, balance);
      balance -= principalPart;
      rows.push({ month: m, paymentGr: principalPart + interestGr, principalGr: principalPart, interestGr, balanceGr: balance });
    }
    return Object.assign(summarize(rows), { capitalPartGr: capital });
  }

  /** Oblicza oba warianty jednocześnie (do porównania). */
  function calculate(input) {
    const p = normalize(input);
    const annuity = scheduleAnnuity(p.principalGr, p.r, p.months);
    const decreasing = scheduleDecreasing(p.principalGr, p.r, p.months);
    return {
      principalGr: p.principalGr,
      ratePct: p.ratePct,
      months: p.months,
      annuity,
      decreasing,
      interestDifferenceGr: annuity.totalInterestGr - decreasing.totalInterestGr,
    };
  }

  BizCalc.calc = BizCalc.calc || {};
  BizCalc.calc.loans = { calculate, annuityPaymentGr, scheduleAnnuity, scheduleDecreasing, MAX_MONTHS, MAX_AMOUNT };
})(typeof globalThis !== 'undefined' ? globalThis : window);
