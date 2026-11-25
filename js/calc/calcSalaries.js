/**
 * calcSalaries.js — silnik wynagrodzeń (umowa o pracę, zlecenie, dzieło).
 *
 * Funkcja czysta: nie dotyka DOM. Wejście w PLN, wyniki w groszach (int).
 *
 * Algorytm UoP (specyfikacja, sekcja 3A):
 *   1. ZUS_społ   = emerytalna + rentowa + chorobowa (każda zaokrąglona do grosza,
 *                   tak jak w deklaracjach ZUS — daje wynik zgodny z listami płac)
 *   2. Podst_zdr  = Brutto − ZUS_społ
 *   3. Skł_zdr    = round(Podst_zdr × 9%)
 *   4. Podst_PIT  = round_PLN(Podst_zdr − KUP)
 *   5. Zaliczka   = max(0, round_PLN(Podst_PIT × 12% − kwota zmniejszająca))
 *   6. Netto      = Brutto − ZUS_społ − Skł_zdr − Zaliczka
 *   7. Koszt prac.= Brutto + Σ składek pracodawcy
 */
(function (root) {
  'use strict';
  const BizCalc = (root.BizCalc = root.BizCalc || {});

  const CONTRACTS = ['uop', 'zlecenie', 'dzielo'];

  function socialItems(grossGr, zus, withSickness) {
    const M = BizCalc.money;
    const items = [
      { key: 'emerytalne', gr: M.mul(grossGr, zus.emerytalne) },
      { key: 'rentowe', gr: M.mul(grossGr, zus.rentowe) },
    ];
    if (withSickness) items.push({ key: 'chorobowe', gr: M.mul(grossGr, zus.chorobowe) });
    return items;
  }

  function employerItems(grossGr, zusEmployer) {
    const M = BizCalc.money;
    return Object.keys(zusEmployer).map((key) => ({ key, gr: M.mul(grossGr, zusEmployer[key]) }));
  }

  /**
   * @param {object} input
   * @param {'uop'|'zlecenie'|'dzielo'} input.contract
   * @param {number}  input.gross      wynagrodzenie brutto (PLN)
   * @param {boolean} [input.commuter] KUP podwyższone (UoP)
   * @param {boolean} [input.pit2]     złożony PIT-2 (kwota zmniejszająca)
   * @param {boolean} [input.under26]  ulga dla młodych (PIT = 0)
   * @param {boolean} [input.student]  student/uczeń < 26 lat na zleceniu (bez ZUS)
   * @param {boolean} [input.sickness] dobrowolna chorobowa (zlecenie)
   * @param {boolean} [input.copyright] 50% KUP (prawa autorskie)
   * @param {object} cfg TaxConfig
   */
  function calculate(input, cfg) {
    const M = BizCalc.money;
    const contract = CONTRACTS.includes(input.contract) ? input.contract : 'uop';
    const grossGr = Math.max(0, M.toGr(input.gross));
    const pit = cfg.pit;
    const zus = cfg.zusEmployee;
    const reductionGr = input.pit2 ? M.toGr(pit.monthlyTaxReduction) : 0;
    const kupRate = input.copyright ? cfg.contracts.kupRateCopyright : cfg.contracts.kupRateStandard;

    let social = [];
    let healthBaseGr = 0;
    let healthGr = 0;
    let kupGr = 0;
    let pitBaseGr = 0;
    let pitGr = 0;
    let employer = [];
    let pitExempt = false;

    if (contract === 'uop') {
      social = socialItems(grossGr, zus, true);
      const socialGr = M.sumItems(social);
      healthBaseGr = grossGr - socialGr;
      healthGr = M.mul(healthBaseGr, zus.zdrowotne);
      kupGr = M.toGr(input.commuter ? pit.employeeCostsCommuter : pit.employeeCostsBasic);
      pitBaseGr = M.roundPLN(Math.max(0, healthBaseGr - kupGr));
      pitExempt = !!input.under26;
      employer = employerItems(grossGr, cfg.zusEmployer);
    } else if (contract === 'zlecenie') {
      const exempt = !!input.student;
      social = exempt ? [] : socialItems(grossGr, zus, !!input.sickness);
      const socialGr = M.sumItems(social);
      healthBaseGr = exempt ? 0 : grossGr - socialGr;
      healthGr = exempt ? 0 : M.mul(healthBaseGr, zus.zdrowotne);
      kupGr = M.mul(grossGr - socialGr, kupRate);
      pitBaseGr = M.roundPLN(Math.max(0, grossGr - socialGr - kupGr));
      pitExempt = exempt || !!input.under26;
      employer = exempt ? [] : employerItems(grossGr, cfg.zusEmployer);
    } else {
      // umowa o dzieło: bez ZUS i składki zdrowotnej, bez kwoty zmniejszającej
      kupGr = M.mul(grossGr, kupRate);
      pitBaseGr = M.roundPLN(Math.max(0, grossGr - kupGr));
    }

    if (!pitExempt) {
      const raw = M.mul(pitBaseGr, pit.rateFirstBracket) - (contract === 'dzielo' ? 0 : reductionGr);
      pitGr = Math.max(0, M.roundPLN(raw));
    }

    const socialGr = M.sumItems(social);
    const employerGr = M.sumItems(employer);
    const netGr = grossGr - socialGr - healthGr - pitGr;
    const employerCostGr = grossGr + employerGr;
    const wedgeGr = employerCostGr - netGr;

    return {
      contract,
      grossGr,
      social,
      socialGr,
      healthBaseGr,
      healthGr,
      kupGr,
      pitBaseGr,
      pitGr,
      pitExempt,
      netGr,
      employer,
      employerGr,
      employerCostGr,
      wedgeGr,
      wedgeRatio: employerCostGr > 0 ? wedgeGr / employerCostGr : 0,
    };
  }

  BizCalc.calc = BizCalc.calc || {};
  BizCalc.calc.salaries = { calculate, CONTRACTS };
})(typeof globalThis !== 'undefined' ? globalThis : window);
