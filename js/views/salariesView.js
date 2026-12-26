/**
 * salariesView.js — zakładka „Płace”: odczyt formularza, wywołanie silnika
 * BizCalc.calc.salaries i renderowanie wyników (KPI, tabela, klin podatkowy).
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
    const panel = document.getElementById('tab-salaries');
    el = {
      panel,
      gross: panel.querySelector('#sal-gross'),
      commuter: panel.querySelector('#sal-commuter'),
      pit2: panel.querySelector('#sal-pit2'),
      under26: panel.querySelector('#sal-under26'),
      student: panel.querySelector('#sal-student'),
      sickness: panel.querySelector('#sal-sickness'),
      copyright: panel.querySelector('#sal-copyright'),
      kpis: panel.querySelector('[data-kpis]'),
      table: panel.querySelector('[data-breakdown]'),
      chart: panel.querySelector('[data-wedge-chart]'),
      waterfall: panel.querySelector('[data-waterfall]'),
      steps: panel.querySelector('[data-steps]'),
    };

    pin = BizCalc.pinCompare.create({
      panel: panel.querySelector('[data-pin-panel]'),
      button: panel.querySelector('[data-pin-btn]'),
      onChange: renderChart,
    });

    BizCalc.inputs.watch(panel.querySelector('.calc-inputs'), compute);
    compute();
  }

  function readInput() {
    const contract = el.panel.querySelector('input[name="sal-contract"]:checked').value;
    return {
      contract,
      gross: BizCalc.inputs.readNumber(el.gross),
      commuter: el.commuter.checked,
      pit2: el.pit2.checked,
      under26: el.under26.checked,
      student: el.student.checked,
      sickness: el.sickness.checked,
      copyright: el.copyright.checked,
    };
  }

  /** Pokazuje tylko opcje właściwe dla wybranego rodzaju umowy. */
  function updateOptionVisibility(contract) {
    el.panel.querySelectorAll('[data-contracts]').forEach((node) => {
      node.hidden = !node.dataset.contracts.split(' ').includes(contract);
    });
  }

  function compute() {
    const input = readInput();
    const cfg = BizCalc.config.get();
    const { t } = BizCalc.i18n;
    BizCalc.inputs.setMarks('sal-gross', [
      { value: cfg.minimumWage, label: t('sal.mark.min') },
      { value: cfg.averageWage, label: t('sal.mark.avg') },
    ]);
    updateOptionVisibility(input.contract);
    last = { input, result: BizCalc.calc.salaries.calculate(input, BizCalc.config.get()) };
    render();
  }

  function render() {
    if (!last) return;
    renderKpis();
    renderSteps();
    renderWaterfall();
    renderTable();
    renderChart();
    pin.update(snapshot());
  }

  function renderKpis() {
    const { t, fmt } = BizCalc.i18n;
    const esc = BizCalc.utils.escapeHtml;
    const r = last.result;
    el.kpis.innerHTML = `
      <div class="kpi primary">
        <div class="kpi-label">${esc(t('sal.kpi.net'))} ${helpBtn('tip.net')}</div>
        <div class="kpi-value">${esc(fmt.money(r.netGr))}</div>
        <div class="kpi-sub">${esc(t('sal.kpi.netSub', { pct: fmt.percent(r.grossGr ? r.netGr / r.grossGr : 0, 1) }))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">${esc(t('sal.kpi.employerCost'))} ${helpBtn('tip.employerCost')}</div>
        <div class="kpi-value">${esc(fmt.money(r.employerCostGr))}</div>
        <div class="kpi-sub">${esc(t('sal.kpi.employerSub', { amount: fmt.money(r.employerGr) }))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">${esc(t('sal.kpi.wedge'))} ${helpBtn('tip.wedge')}</div>
        <div class="kpi-value">${esc(fmt.percent(r.wedgeRatio, 1))}</div>
        <div class="kpi-sub">${esc(fmt.money(r.wedgeGr))}</div>
      </div>`;
  }

  /** Rozwiązanie krok po kroku (zeszyt) / paragon (kasa). */
  function renderSteps() {
    const { t, fmt } = BizCalc.i18n;
    const cfg = BizCalc.config.get();
    const r = last.result;
    const inp = last.input;
    const n = (gr) => fmt.number(gr / 100, 2);
    const pct = (f) => fmt.percent(f, 2);
    const steps = [];
    const afterSocial = r.grossGr - r.socialGr;

    if (r.contract !== 'dzielo') {
      if (r.social.length) {
        const rates = r.social.map((x) => pct(cfg.zusEmployee[x.key])).join(' + ');
        const parts = r.social.map((x) => n(x.gr)).join(' + ');
        steps.push({ title: t('steps.sal.social'), formula: `${n(r.grossGr)} × (${rates}) = ${parts}`, result: fmt.money(r.socialGr), hl: 'blue' });
        steps.push({ title: t('steps.sal.health'), formula: `(${n(r.grossGr)} − ${n(r.socialGr)}) × ${pct(cfg.zusEmployee.zdrowotne)}`, result: fmt.money(r.healthGr), hl: 'orange' });
      } else {
        steps.push({ title: t('steps.sal.studentExempt'), formula: t('steps.sal.studentExemptF'), result: fmt.money(0), hl: 'green', note: true });
      }
    }

    let kupFormula;
    if (r.contract === 'uop') kupFormula = inp.commuter ? t('steps.sal.kupCommuter') : t('steps.sal.kupBasic');
    else {
      const rate = inp.copyright ? cfg.contracts.kupRateCopyright : cfg.contracts.kupRateStandard;
      kupFormula = r.contract === 'dzielo' ? `${n(r.grossGr)} × ${pct(rate)}` : `(${n(r.grossGr)} − ${n(r.socialGr)}) × ${pct(rate)}`;
    }
    steps.push({ title: t('steps.sal.kup'), formula: kupFormula, result: fmt.money(r.kupGr), hl: 'gray' });

    const baseFrom = r.contract === 'dzielo' ? r.grossGr : afterSocial;
    steps.push({
      title: t('steps.sal.base'),
      formula: `${n(baseFrom)} − ${n(r.kupGr)} = ${n(Math.max(0, baseFrom - r.kupGr))} → ${t('steps.roundPLN')}`,
      result: fmt.money(r.pitBaseGr),
      hl: 'gray',
    });

    if (r.pitExempt) {
      steps.push({ title: t('steps.sal.pit'), formula: t('steps.sal.pitExemptF'), result: fmt.money(0), hl: 'pink' });
    } else {
      const reduction = r.contract === 'dzielo' || !inp.pit2 ? 0 : BizCalc.money.toGr(cfg.pit.monthlyTaxReduction);
      const raw = BizCalc.money.mul(r.pitBaseGr, cfg.pit.rateFirstBracket) - reduction;
      const red = reduction ? ` − ${n(reduction)}` : '';
      steps.push({
        title: t('steps.sal.pit'),
        formula: `${fmt.number(r.pitBaseGr / 100, 0)} × ${pct(cfg.pit.rateFirstBracket)}${red} = ${n(raw)} → ${t('steps.roundPLN')}`,
        result: fmt.money(r.pitGr),
        hl: 'pink',
      });
    }

    const minus = [r.socialGr, r.healthGr, r.pitGr].filter((x) => x > 0).map(n);
    steps.push({
      title: t('steps.sal.net'),
      formula: [n(r.grossGr), ...minus].join(' − '),
      result: fmt.money(r.netGr),
      final: true,
    });
    steps.push({
      title: t('steps.sal.employer'),
      formula: `${n(r.grossGr)} + ${n(r.employerGr)} (${t('steps.sal.employerZus')})`,
      result: fmt.money(r.employerCostGr),
      hl: 'violet',
      note: true,
    });
    BizCalc.steps.render(el.steps, steps);
  }

  function renderWaterfall() {
    const { t, fmt } = BizCalc.i18n;
    const r = last.result;
    const d = (gr) => fmt.number(Math.round(gr / 100), 0);
    BizCalc.charts.renderWaterfall(
      el.waterfall,
      [
        { label: t('wf.cost'), value: r.employerCostGr, kind: 'total', color: 'var(--line)', display: d(r.employerCostGr) },
        { label: t('wf.employer'), value: r.employerGr, kind: 'minus', color: 'var(--c-employer)', display: d(r.employerGr) },
        { label: t('wf.social'), value: r.socialGr, kind: 'minus', color: 'var(--c-social)', display: d(r.socialGr) },
        { label: t('wf.health'), value: r.healthGr, kind: 'minus', color: 'var(--c-health)', display: d(r.healthGr) },
        { label: t('wf.pit'), value: r.pitGr, kind: 'minus', color: 'var(--c-pit)', display: d(r.pitGr) },
        { label: t('wf.net'), value: r.netGr, kind: 'result', color: 'var(--c-net)', display: d(r.netGr) },
      ],
      t('sal.wfNote', { cost: d(r.employerCostGr), net: d(r.netGr) })
    );
  }

  function renderTable() {
    const { t, fmt } = BizCalc.i18n;
    const esc = BizCalc.utils.escapeHtml;
    const cfg = BizCalc.config.get();
    const r = last.result;
    const inp = last.input;
    const pct = (v) => fmt.percent(v, 2);
    const row = (label, rate, value, cls, tip) =>
      `<tr class="${cls || ''}"><td role="rowheader"><span class="label-cell">${esc(label)}${tip ? helpBtn(tip) : ''}</span></td><td class="num">${esc(
        rate || ''
      )}</td><td class="num">${esc(value)}</td></tr>`;

    const out = [];
    out.push(`<thead><tr><th scope="col">${esc(t('table.item'))}</th><th class="num">${esc(t('table.rate'))}</th><th class="num">${esc(t('table.amount'))}</th></tr></thead><tbody>`);
    out.push(`<tr class="group"><td colspan="3">${esc(t('sal.grp.employee'))}</td></tr>`);
    out.push(row(t('sal.row.gross'), '', fmt.money(r.grossGr), 'total', 'tip.gross'));

    if (r.social.length) {
      r.social.forEach((s) => out.push(row(t('zus.' + s.key), pct(cfg.zusEmployee[s.key]), '− ' + fmt.money(s.gr), 'sub')));
      out.push(row(t('sal.row.socialTotal'), '', '− ' + fmt.money(r.socialGr), '', 'tip.social'));
    }
    if (r.contract !== 'dzielo' && r.healthGr > 0) {
      out.push(row(t('sal.row.healthBase'), '', fmt.money(r.healthBaseGr), 'sub'));
      out.push(row(t('sal.row.health'), pct(cfg.zusEmployee.zdrowotne), '− ' + fmt.money(r.healthGr), '', 'tip.health'));
    }
    const kupRate =
      r.contract === 'uop' ? '' : pct(inp.copyright ? cfg.contracts.kupRateCopyright : cfg.contracts.kupRateStandard);
    out.push(row(t('sal.row.kup'), kupRate, fmt.money(r.kupGr), 'sub', 'tip.kup'));
    out.push(row(t('sal.row.pitBase'), '', fmt.money(r.pitBaseGr), 'sub'));
    const pitRate = r.pitExempt ? t('sal.row.pitExempt') : pct(cfg.pit.rateFirstBracket);
    out.push(row(t('sal.row.pit'), pitRate, '− ' + fmt.money(r.pitGr), '', 'tip.pit'));
    out.push(row(t('sal.row.net'), '', fmt.money(r.netGr), 'highlight', 'tip.net'));

    out.push(`<tr class="group"><td colspan="3">${esc(t('sal.grp.employer'))}</td></tr>`);
    if (r.employer.length) {
      r.employer.forEach((s) => out.push(row(t('zusEmp.' + s.key), pct(cfg.zusEmployer[s.key]), '+ ' + fmt.money(s.gr), 'sub')));
      out.push(row(t('sal.row.employerTotal'), '', '+ ' + fmt.money(r.employerGr)));
    } else {
      out.push(row(t('sal.row.noEmployerZus'), '', fmt.money(0), 'sub'));
    }
    out.push(row(t('sal.row.employerCost'), '', fmt.money(r.employerCostGr), 'highlight', 'tip.employerCost'));
    out.push('</tbody>');
    el.table.innerHTML = out.join('');
  }

  function barFor(result, title) {
    const { t, fmt } = BizCalc.i18n;
    const segs = [
      { cls: 'seg-net', value: result.netGr, label: t('chart.net') },
      { cls: 'seg-pit', value: result.pitGr, label: t('chart.pit') },
      { cls: 'seg-health', value: result.healthGr, label: t('chart.health') },
      { cls: 'seg-social', value: result.socialGr, label: t('chart.socialEmployee') },
      { cls: 'seg-employer', value: result.employerGr, label: t('chart.socialEmployer') },
    ].map((s) => Object.assign(s, { display: fmt.money(s.value) }));
    return { title, total: result.employerCostGr, totalLabel: t('chart.laborCost', { amount: fmt.money(result.employerCostGr) }), segments: segs };
  }

  function renderChart() {
    if (!last) return;
    const { t } = BizCalc.i18n;
    const bars = [barFor(last.result, t('chart.current'))];
    const pinned = pin && pin.getPinned();
    if (pinned && pinned.raw) bars.unshift(barFor(pinned.raw, t('chart.pinned')));
    const legend = bars[0].segments.map((s) => ({ cls: s.cls, label: s.label }));
    BizCalc.charts.renderStackedBars(el.chart, bars, legend);
  }

  function snapshot() {
    const r = last.result;
    return {
      raw: r,
      metrics: [
        { key: 'sal.contract', value: 'sal.contract.' + r.contract, type: 'text' },
        { key: 'sal.row.gross', value: r.grossGr, type: 'money' },
        { key: 'sal.row.socialTotal', value: r.socialGr, type: 'money', better: 'lower' },
        { key: 'sal.row.health', value: r.healthGr, type: 'money', better: 'lower' },
        { key: 'sal.row.pit', value: r.pitGr, type: 'money', better: 'lower' },
        { key: 'sal.row.net', value: r.netGr, type: 'money', better: 'higher' },
        { key: 'sal.row.employerCost', value: r.employerCostGr, type: 'money', better: 'lower' },
        { key: 'sal.kpi.wedgeAmount', value: r.wedgeGr, type: 'money', better: 'lower' },
        { key: 'sal.kpi.wedge', value: r.wedgeRatio, type: 'percent', better: 'lower' },
      ],
    };
  }

  BizCalc.views = BizCalc.views || {};
  BizCalc.views.salaries = { init, refresh: compute };
})(typeof globalThis !== 'undefined' ? globalThis : window);
