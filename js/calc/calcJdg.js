/**
 * calcJdg.js — porównywarka form opodatkowania JDG (rocznie):
 *   1. Skala podatkowa 12%/32% + zdrowotna 9% dochodu (bez odliczenia)
 *   2. Podatek liniowy 19% + zdrowotna 4,9% dochodu (odliczenie do limitu)
 *   3. Ryczałt ewidencjonowany (stawka z listy) + zryczałtowana zdrowotna wg progu przychodu
 *
 * Uproszczenia dydaktyczne: rozliczenie roczne, stały ZUS społeczny co miesiąc,
 * składka zdrowotna liczona od dochodu rocznego (nie miesięcznie), brak ulg.
 */
(function (root) {
  'use strict';
  const BizCalc = (root.BizCalc = root.BizCalc || {});

  const VARIANTS = ['scale', 'linear', 'ryczalt'];

  /** Podatek wg skali (grosze) od podstawy w groszach. */
  function scaleTaxGr(baseGr, pit) {
    const M = BizCalc.money;
    const thr = M.toGr(pit.taxThreshold);
    const reduction = M.mul(M.toGr(pit.taxFreeAllowance), pit.rateFirstBracket);
    let tax;
    if (baseGr <= thr) tax = M.mul(baseGr, pit.rateFirstBracket) - reduction;
    else tax = M.mul(thr, pit.rateFirstBracket) - reduction + M.mul(baseGr - thr, pit.rateSecondBracket);
    return Math.max(0, M.roundPLN(tax));
  }

  function minHealthYearGr(cfg) {
    const M = BizCalc.money;
    const monthly = M.mul(M.toGr(cfg.minimumWage * cfg.jdg.minHealthBaseFactor), cfg.jdg.scaleHealthRate);
    return monthly * 12;
  }

  function ryczaltHealthYearGr(revenueMinusSocialGr, cfg) {
    const M = BizCalc.money;
    const h = cfg.jdg.ryczaltHealth;
    let monthly = h.monthlyTier3;
    let tier = 3;
    if (revenueMinusSocialGr <= M.toGr(h.threshold1)) {
      monthly = h.monthlyTier1;
      tier = 1;
    } else if (revenueMinusSocialGr <= M.toGr(h.threshold2)) {
      monthly = h.monthlyTier2;
      tier = 2;
    }
    return { gr: M.toGr(monthly) * 12, tier };
  }

  /**
   * @param {{revenue:number, costs:number, zusMonthly:number, ryczaltRate:number}} input (PLN rocznie; ZUS miesięcznie)
   * @param {object} cfg TaxConfig
   */
  function calculate(input, cfg) {
    const M = BizCalc.money;
    const j = cfg.jdg;
    const revenueGr = Math.max(0, M.toGr(input.revenue));
    const costsGr = Math.max(0, M.toGr(input.costs));
    const zusGr = Math.max(0, M.toGr(input.zusMonthly)) * 12;
    const ryczaltRate = Number(input.ryczaltRate) || j.ryczaltRates[0];
    const incomeGr = revenueGr - costsGr - zusGr; // dochód po odliczeniu ZUS społecznego
    const positiveIncome = Math.max(0, incomeGr);
    const minHealth = minHealthYearGr(cfg);

    // 1. Skala
    const scaleHealth = Math.max(M.mul(positiveIncome, j.scaleHealthRate), minHealth);
    const scaleBase = M.roundPLN(positiveIncome);
    const scaleTax = scaleTaxGr(scaleBase, cfg.pit);

    // 2. Liniowy
    const linearHealth = Math.max(M.mul(positiveIncome, j.linearHealthRate), minHealth);
    const linearDeduction = Math.min(linearHealth, M.toGr(j.linearHealthDeductionLimit));
    const linearBase = M.roundPLN(Math.max(0, positiveIncome - linearDeduction));
    const linearTax = Math.max(0, M.roundPLN(M.mul(linearBase, j.linearRate)));

    // 3. Ryczałt (podatek od przychodu; koszty nie są odliczane)
    const ry = ryczaltHealthYearGr(Math.max(0, revenueGr - zusGr), cfg);
    const ryDeduction = M.mul(ry.gr, j.ryczaltHealthDeductionShare);
    const ryBase = M.roundPLN(Math.max(0, revenueGr - zusGr - ryDeduction));
    const ryTax = Math.max(0, M.roundPLN(M.mul(ryBase, ryczaltRate)));

    const build = (key, taxBaseGr, healthGr, healthDeductionGr, taxGr, extra) => {
      const netGr = revenueGr - costsGr - zusGr - healthGr - taxGr;
      const publicGr = zusGr + healthGr + taxGr;
      const grossProfit = revenueGr - costsGr;
      return Object.assign(
        {
          key,
          revenueGr,
          costsGr,
          zusGr,
          incomeGr,
          taxBaseGr,
          healthGr,
          healthDeductionGr,
          taxGr,
          publicGr,
          netGr,
          netMonthlyGr: Math.round(netGr / 12),
          burden: grossProfit > 0 ? publicGr / grossProfit : null,
        },
        extra || {}
      );
    };

    const variants = [
      build('scale', scaleBase, scaleHealth, 0, scaleTax),
      build('linear', linearBase, linearHealth, linearDeduction, linearTax),
      build('ryczalt', ryBase, ry.gr, ryDeduction, ryTax, { ryczaltRate, healthTier: ry.tier }),
    ];

    let best = variants[0];
    variants.forEach((v) => {
      if (v.netGr > best.netGr) best = v;
    });

    return { variants, bestKey: best.key, ryczaltRate };
  }

  BizCalc.calc = BizCalc.calc || {};
  BizCalc.calc.jdg = { calculate, scaleTaxGr, VARIANTS };
})(typeof globalThis !== 'undefined' ? globalThis : window);
