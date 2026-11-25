/**
 * bepView.js — zakładka „Próg rentowności”: KPI + interaktywny wykres SVG
 * przecięcia krzywej przychodów i kosztów całkowitych.
 */
(function (root) {
  'use strict';
  const BizCalc = (root.BizCalc = root.BizCalc || {});

  let el = {};
  let pin = null;
  let last = null;

  const helpBtn = (key) =>
    `<button type="button" class="help" data-tip="${key}" aria-label="${BizCalc.utils.escapeHtml(BizCalc.i18n.t('common.help'))}">?</button>`;

  function init() {
    const panel = document.getElementById('tab-bep');
    el = {
      panel,
      fixed: panel.querySelector('#bep-fixed'),
      price: panel.querySelector('#bep-price'),
      variable: panel.querySelector('#bep-var'),
      planned: panel.querySelector('#bep-planned'),
      error: panel.querySelector('[data-error]'),
      kpis: panel.querySelector('[data-kpis]'),
      chart: panel.querySelector('[data-chart]'),
      steps: panel.querySelector('[data-steps]'),
    };
    pin = BizCalc.pinCompare.create({ panel: panel.querySelector('[data-pin-panel]'), button: panel.querySelector('[data-pin-btn]') });
    BizCalc.inputs.watch(panel.querySelector('.calc-inputs'), compute);
    compute();
  }

  function compute() {
    const R = BizCalc.inputs.readNumber;
    last = BizCalc.calc.bep.calculate({
      fixedCosts: R(el.fixed),
      unitPrice: R(el.price),
      unitVariableCost: R(el.variable),
      plannedQty: R(el.planned),
    });
    render();
  }

  function render() {
    const { t } = BizCalc.i18n;
    el.error.hidden = last.ok;
    if (!last.ok) el.error.textContent = t('bep.error.noMargin');
    BizCalc.inputs.setMarks('bep-planned', last.ok ? [{ value: last.bepQty, label: `BEP ${BizCalc.i18n.fmt.number(last.bepQty)}` }] : []);
    renderKpis();
    renderSteps();
    renderChart();
    pin.update(snapshot());
  }

  function renderKpis() {
    const { t, fmt } = BizCalc.i18n;
    const esc = BizCalc.utils.escapeHtml;
    const r = last;
    const dash = '—';
    const profitCls = r.ok ? (r.profitAtPlannedGr >= 0 ? 'positive' : 'negative') : '';
    const safety = r.ok && r.safetyMargin !== null ? t('bep.kpi.safety', { pct: fmt.percent(r.safetyMargin, 1) }) : '';
    el.kpis.innerHTML = `
      <div class="kpi primary">
        <div class="kpi-label">${esc(t('bep.kpi.qty'))} ${helpBtn('tip.bep')}</div>
        <div class="kpi-value">${r.ok ? esc(`${fmt.number(r.bepQty)} ${t('unit.pcs')}`) : dash}</div>
        <div class="kpi-sub">${esc(t('bep.kpi.qtySub'))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">${esc(t('bep.kpi.value'))}</div>
        <div class="kpi-value">${r.ok ? esc(fmt.money(r.bepValueGr)) : dash}</div>
        <div class="kpi-sub">${esc(t('bep.kpi.valueSub'))}</div>
      </div>
      <div class="kpi ${r.marginGr <= 0 ? 'negative' : ''}">
        <div class="kpi-label">${esc(t('bep.kpi.margin'))} ${helpBtn('tip.margin')}</div>
        <div class="kpi-value">${esc(fmt.money(r.marginGr))}</div>
        <div class="kpi-sub">${r.ok ? esc(t('bep.kpi.marginRatio', { pct: fmt.percent(r.marginRatio, 1) })) : ''}</div>
      </div>
      <div class="kpi ${profitCls}">
        <div class="kpi-label">${esc(t('bep.kpi.profit', { qty: fmt.number(r.plannedQty) }))} ${helpBtn('tip.safety')}</div>
        <div class="kpi-value">${r.ok ? esc(fmt.money(r.profitAtPlannedGr)) : dash}</div>
        <div class="kpi-sub">${esc(safety)}</div>
      </div>`;
  }

  /** Rozwiązanie krok po kroku (zeszyt) / paragon (kasa). */
  function renderSteps() {
    const { t, fmt } = BizCalc.i18n;
    const r = last;
    const n = (gr) => fmt.number(gr / 100, 2);
    const pcs = (q) => `${fmt.number(q)} ${t('unit.pcs')}`;
    const steps = [{ title: t('steps.bep.margin'), formula: `${n(r.priceGr)} − ${n(r.varGr)}`, result: fmt.money(r.marginGr), hl: 'blue' }];
    if (!r.ok) {
      steps.push({ title: t('steps.bep.noMargin'), formula: t('bep.error.noMargin'), result: '—', final: true });
      BizCalc.steps.render(el.steps, steps);
      return;
    }
    steps.push({
      title: t('steps.bep.qty'),
      formula: `${n(r.fixedGr)} ÷ ${n(r.marginGr)} = ${fmt.number(r.fixedGr / r.marginGr, 2)} → ${t('steps.roundUp')}`,
      result: pcs(r.bepQty),
      hl: 'yellow',
    });
    steps.push({ title: t('steps.bep.value'), formula: `${fmt.number(r.bepQty)} × ${n(r.priceGr)}`, result: fmt.money(r.bepValueGr), hl: 'green' });
    steps.push({
      title: t('steps.bep.profit', { qty: fmt.number(r.plannedQty) }),
      formula: `${fmt.number(r.plannedQty)} × ${n(r.marginGr)} − ${n(r.fixedGr)}`,
      result: fmt.money(r.profitAtPlannedGr),
      final: true,
    });
    if (r.safetyMargin !== null) {
      steps.push({
        title: t('steps.bep.safety'),
        formula: `(${fmt.number(r.plannedQty)} − ${fmt.number(r.bepQty)}) ÷ ${fmt.number(r.plannedQty)}`,
        result: fmt.percent(r.safetyMargin, 1),
        hl: r.safetyMargin >= 0 ? 'green' : 'pink',
        note: true,
      });
    }
    BizCalc.steps.render(el.steps, steps);
  }

  function renderChart() {
    const { t, fmt } = BizCalc.i18n;
    const r = last;
    const F = r.fixedGr / 100;
    const P = r.priceGr / 100;
    const V = r.varGr / 100;
    const bepExact = r.ok ? F / ((r.priceGr - r.varGr) / 100) : null;
    const xMax = Math.max(10, r.ok ? Math.ceil(bepExact * 2) : 0, Math.ceil(r.plannedQty * 1.2), r.ok ? 0 : 100);
    const rev = (q) => q * P;
    const cost = (q) => F + q * V;
    const yMax = Math.max(rev(xMax), cost(xMax), 1);

    const series = [
      { cls: 's-revenue', color: 'var(--c-revenue)', label: t('bep.s.revenue'), points: [[0, 0], [xMax, rev(xMax)]] },
      { cls: 's-cost', color: 'var(--c-cost)', label: t('bep.s.cost'), points: [[0, F], [xMax, cost(xMax)]] },
      { cls: 's-fixed', color: 'var(--c-fixed)', label: t('bep.s.fixed'), dashed: true, points: [[0, F], [xMax, F]] },
    ];

    const decorate = (sx, sy) => {
      if (!r.ok) return '';
      const pt = (q, v) => `${sx(q).toFixed(1)},${sy(v).toFixed(1)}`;
      const loss = `<polygon class="area-loss" points="${pt(0, 0)} ${pt(0, F)} ${pt(bepExact, cost(bepExact))}"/>`;
      const profit = `<polygon class="area-profit" points="${pt(bepExact, rev(bepExact))} ${pt(xMax, rev(xMax))} ${pt(xMax, cost(xMax))}"/>`;
      return loss + profit;
    };

    BizCalc.charts.renderLineChart(el.chart, {
      ariaLabel: t('bep.chart'),
      series,
      xMin: 0,
      xMax,
      yMax,
      xInteger: true,
      xFormat: (v) => fmt.number(v),
      yFormat: (v) => fmt.compact(v),
      xTitle: t('bep.axis.x'),
      yTitle: t('bep.axis.y'),
      decorate,
      markers: r.ok ? [{ x: bepExact, y: rev(bepExact), label: `BEP: ${fmt.number(r.bepQty)} ${t('unit.pcs')}` }] : [],
      vlines: r.plannedQty > 0 ? [{ x: r.plannedQty, label: t('bep.plannedShort') }] : [],
      tooltip: (q) => {
        const profit = rev(q) - cost(q);
        return {
          title: `${t('bep.qty')}: ${fmt.number(q)} ${t('unit.pcs')}`,
          rows: [
            { label: t('bep.s.revenue'), value: fmt.moneyPLN(rev(q)), color: 'var(--c-revenue)' },
            { label: t('bep.s.cost'), value: fmt.moneyPLN(cost(q)), color: 'var(--c-cost)' },
            { label: t('bep.s.fixed'), value: fmt.moneyPLN(F), color: 'var(--c-fixed)' },
            { label: profit >= 0 ? t('bep.profit') : t('bep.loss'), value: fmt.moneyPLN(profit) },
          ],
        };
      },
    });
  }

  function snapshot() {
    const r = last;
    return {
      raw: r,
      metrics: [
        { key: 'bep.fixed', value: r.fixedGr, type: 'money' },
        { key: 'bep.price', value: r.priceGr, type: 'money' },
        { key: 'bep.var', value: r.varGr, type: 'money' },
        { key: 'bep.kpi.margin', value: r.marginGr, type: 'money', better: 'higher' },
        { key: 'bep.kpi.qty', value: r.ok ? r.bepQty : null, type: 'qty', better: 'lower' },
        { key: 'bep.kpi.value', value: r.ok ? r.bepValueGr : null, type: 'money', better: 'lower' },
        { key: 'bep.planned', value: r.plannedQty, type: 'qty' },
        { key: 'bep.profitPlanned', value: r.ok ? r.profitAtPlannedGr : null, type: 'money', better: 'higher' },
      ],
    };
  }

  BizCalc.views = BizCalc.views || {};
  BizCalc.views.bep = { init, refresh: compute };
})(typeof globalThis !== 'undefined' ? globalThis : window);
