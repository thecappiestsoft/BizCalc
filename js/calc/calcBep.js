/**
 * calcBep.js — silnik progu rentowności (Break-Even Point).
 *
 *   1. Marża_jedn      = Cena_jedn − Koszt_zmienny_jedn
 *   2. Marża_jedn ≤ 0  → błąd „noMargin”
 *   3. BEP_ilościowy   = ceil(Koszty_stałe / Marża_jedn)
 *   4. BEP_wartościowy = BEP_ilościowy × Cena_jedn
 *
 * Wykres SVG generuje warstwa widoku (js/views/bepView.js + js/ui/charts.js).
 */
(function (root) {
  'use strict';
  const BizCalc = (root.BizCalc = root.BizCalc || {});

  /**
   * @param {{fixedCosts:number, unitPrice:number, unitVariableCost:number, plannedQty?:number}} input (PLN, szt.)
   */
  function calculate(input) {
    const M = BizCalc.money;
    const fixedGr = Math.max(0, M.toGr(input.fixedCosts));
    const priceGr = Math.max(0, M.toGr(input.unitPrice));
    const varGr = Math.max(0, M.toGr(input.unitVariableCost));
    const plannedQty = Math.max(0, Math.floor(Number(input.plannedQty) || 0));
    const marginGr = priceGr - varGr;

    const base = { fixedGr, priceGr, varGr, marginGr, plannedQty };

    if (marginGr <= 0) {
      return Object.assign(base, { ok: false, error: 'noMargin' });
    }

    const bepQty = Math.ceil(fixedGr / marginGr);
    const bepValueGr = bepQty * priceGr;
    const profitAtPlannedGr = plannedQty * marginGr - fixedGr;

    return Object.assign(base, {
      ok: true,
      marginRatio: marginGr / priceGr,
      bepQty,
      bepValueGr,
      profitAtPlannedGr,
      revenueAtPlannedGr: plannedQty * priceGr,
      safetyMargin: plannedQty > 0 ? (plannedQty - bepQty) / plannedQty : null,
    });
  }

  /** Zysk/strata (grosze) przy danej ilości sprzedaży. */
  function profitAt(qty, result) {
    return qty * result.marginGr - result.fixedGr;
  }

  BizCalc.calc = BizCalc.calc || {};
  BizCalc.calc.bep = { calculate, profitAt };
})(typeof globalThis !== 'undefined' ? globalThis : window);
