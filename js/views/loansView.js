/**
 * loansView.js — zakładka „Kredyty”: porównanie rat równych i malejących,
 * wykres wysokości raty, harmonogram spłat z eksportem CSV / kopiowaniem.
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
    const panel = document.getElementById('tab-loans');
    el = {
      panel,
      amount: panel.querySelector('#loan-amount'),
      rate: panel.querySelector('#loan-rate'),
      months: panel.querySelector('#loan-months'),
      monthsHint: panel.querySelector('[data-months-hint]'),
      compare: panel.querySelector('[data-compare]'),
      chart: panel.querySelector('[data-chart]'),
      schedule: panel.querySelector('[data-schedule]'),
      steps: panel.querySelector('[data-steps]'),
    };
    pin = BizCalc.pinCompare.create({ panel: panel.querySelector('[data-pin-panel]'), button: panel.querySelector('[data-pin-btn]') });

    BizCalc.inputs.watch(panel.querySelector('.calc-inputs'), compute);
    panel.querySelectorAll('input[name="loan-view"]').forEach((r) => r.addEventListener('change', renderSchedule));
    panel.querySelector('[data-action="csv"]').addEventListener('click', exportCSV);
    panel.querySelector('[data-action="copy"]').addEventListener('click', copyTable);
    compute();
  }

  function selectedType() {
    return el.panel.querySelector('input[name="loan-view"]:checked').value;
  }

  function compute() {
    const R = BizCalc.inputs.readNumber;
    last = BizCalc.calc.loans.calculate({ amount: R(el.amount), ratePct: R(el.rate), months: R(el.months) });
    render();
  }

  function render() {
    const { t, plural } = BizCalc.i18n;
    BizCalc.inputs.setMarks(
      'loan-months',
      [10, 20, 30, 40].map((y) => ({ value: y * 12, label: `${y} ${plural(y, 'unit.yearsForms')}` }))
    );
    renderMonthsHint();
    renderCompare();
    renderSteps();
    renderChart();
    renderSchedule();
    pin.update(snapshot());
  }

  function renderMonthsHint() {
    const { t, plural } = BizCalc.i18n;
    const y = Math.floor(last.months / 12);
    const m = last.months % 12;
    const parts = [];
    if (y) parts.push(`${y} ${plural(y, 'unit.yearsForms')}`);
    if (m) parts.push(`${m} ${t('unit.months')}`);
    el.monthsHint.textContent = `= ${parts.join(' ')}`;
  }

  function renderCompare() {
    const { t, fmt } = BizCalc.i18n;
    const esc = BizCalc.utils.escapeHtml;
    const a = last.annuity;
    const d = last.decreasing;
    const winner = last.interestDifferenceGr > 0 ? 'decreasing' : null;
    const card = (key, s, extraRows) => `
      <div class="card compare-card ${winner === key ? 'winner' : ''}">
        <div class="compare-title"><span class="dot dot-${key}"></span>${esc(t('loan.' + key))} ${helpBtn('tip.' + key)}
          ${winner === key ? `<span class="badge">${esc(t('loan.cheaper'))}</span>` : ''}</div>
        <dl>
          <dt class="full">${esc(key === 'annuity' ? t('loan.monthly') : t('loan.firstPayment'))}</dt><dd class="big">${esc(fmt.money(s.firstPaymentGr))}</dd>
          ${extraRows}
          <dt>${esc(t('loan.totalInterest'))}</dt><dd>${esc(fmt.money(s.totalInterestGr))}</dd>
          <dt>${esc(t('loan.totalPaid'))}</dt><dd>${esc(fmt.money(s.totalPaidGr))}</dd>
        </dl>
      </div>`;
    el.compare.innerHTML =
      card('annuity', a, `<dt>${esc(t('loan.lastPayment'))}</dt><dd>${esc(fmt.money(a.lastPaymentGr))}</dd>`) +
      card('decreasing', d, `<dt>${esc(t('loan.lastPayment'))}</dt><dd>${esc(fmt.money(d.lastPaymentGr))}</dd>`) +
      `<div class="card compare-card">
        <div class="compare-title">${esc(t('loan.summary'))}</div>
        <dl>
          <dt class="full">${esc(t('loan.interestDiff'))}</dt><dd class="big">${esc(fmt.money(Math.abs(last.interestDifferenceGr)))}</dd>
          <dt>${esc(t('loan.amount'))}</dt><dd>${esc(fmt.money(last.principalGr))}</dd>
          <dt>${esc(t('loan.rate'))}</dt><dd>${esc(fmt.percent(last.ratePct / 100, 2))}</dd>
          <dt>${esc(t('loan.period'))}</dt><dd>${esc(`${fmt.number(last.months)} ${t('unit.months')}`)}</dd>
        </dl>
      </div>`;
  }

  /** Rozwiązanie krok po kroku (zeszyt) / paragon (kasa). */
  function renderSteps() {
    const { t, fmt } = BizCalc.i18n;
    const L = last;
    const n = (gr) => fmt.number(gr / 100, 2);
    const r = L.ratePct / 100;
    const steps = [{ title: t('steps.loan.monthlyRate'), formula: `${fmt.percent(r, 2)} ÷ 12`, result: fmt.percent(r / 12, 4), hl: 'gray' }];
    if (r === 0) {
      steps.push({ title: t('steps.loan.annuity'), formula: `${n(L.principalGr)} ÷ ${L.months} (${t('steps.loan.zeroRate')})`, result: fmt.money(L.annuity.firstPaymentGr), hl: 'blue' });
    } else {
      const q = 1 + r / 12;
      steps.push({ title: t('steps.loan.q'), formula: `1 + ${fmt.number(r / 12, 6)}`, result: fmt.number(q, 6), hl: 'gray' });
      steps.push({
        title: t('steps.loan.annuity'),
        formula: `${n(L.principalGr)} × q^${L.months} × (q − 1) ÷ (q^${L.months} − 1)`,
        result: fmt.money(L.annuity.paymentGr),
        hl: 'blue',
      });
    }
    steps.push({ title: t('steps.loan.capital'), formula: `${n(L.principalGr)} ÷ ${L.months}`, result: fmt.money(L.decreasing.capitalPartGr), hl: 'orange' });
    steps.push({
      title: t('steps.loan.firstDecreasing'),
      formula: `${n(L.decreasing.capitalPartGr)} + ${n(L.principalGr)} × ${fmt.percent(r / 12, 4)}`,
      result: fmt.money(L.decreasing.firstPaymentGr),
      hl: 'orange',
    });
    steps.push({
      title: t('steps.loan.diff'),
      formula: `${n(L.annuity.totalInterestGr)} − ${n(L.decreasing.totalInterestGr)}`,
      result: fmt.money(L.interestDifferenceGr),
      final: true,
    });
    BizCalc.steps.render(el.steps, steps);
  }

  function renderChart() {
    const { t, fmt } = BizCalc.i18n;
    const toPts = (rows) => rows.map((r) => [r.month, r.paymentGr / 100]);
    const a = last.annuity.rows;
    const d = last.decreasing.rows;
    const yMax = Math.max(...a.map((r) => r.paymentGr), ...d.map((r) => r.paymentGr), 100) / 100;
    BizCalc.charts.renderLineChart(el.chart, {
      ariaLabel: t('loan.chart'),
      series: [
        { cls: 's-annuity', color: 'var(--c-annuity)', label: t('loan.annuity'), points: toPts(a) },
        { cls: 's-decreasing', color: 'var(--c-decreasing)', label: t('loan.decreasing'), points: toPts(d) },
      ],
      xMin: 1,
      xMax: Math.max(2, last.months),
      yMax: yMax * 1.05,
      xInteger: true,
      xFormat: (v) => fmt.number(v),
      yFormat: (v) => fmt.compact(v),
      xTitle: t('loan.axis.x'),
      yTitle: t('loan.axis.y'),
      tooltip: (m) => {
        const i = Math.min(a.length, Math.max(1, m)) - 1;
        return {
          title: `${t('loan.col.no')} ${fmt.number(i + 1)}`,
          rows: [
            { label: t('loan.annuity'), value: fmt.money(a[i].paymentGr), color: 'var(--c-annuity)' },
            { label: `  ${t('loan.col.interest')}`, value: fmt.money(a[i].interestGr) },
            { label: t('loan.decreasing'), value: fmt.money(d[i].paymentGr), color: 'var(--c-decreasing)' },
            { label: `  ${t('loan.col.interest')}`, value: fmt.money(d[i].interestGr) },
          ],
        };
      },
    });
  }

  function tableRows() {
    const s = last[selectedType()];
    return s.rows;
  }

  function renderSchedule() {
    if (!last) return;
    const { t, fmt } = BizCalc.i18n;
    const esc = BizCalc.utils.escapeHtml;
    const s = last[selectedType()];
    const body = s.rows
      .map(
        (r) =>
          `<tr><td role="rowheader">${r.month}</td><td class="num">${fmt.money(r.paymentGr)}</td><td class="num">${fmt.money(r.principalGr)}</td><td class="num">${fmt.money(
            r.interestGr
          )}</td><td class="num">${fmt.money(r.balanceGr)}</td></tr>`
      )
      .join('');
    el.schedule.innerHTML = `
      <thead><tr>
        <th scope="col">${esc(t('loan.col.no'))}</th><th class="num">${esc(t('loan.col.payment'))}</th><th class="num">${esc(t('loan.col.principal'))}</th>
        <th class="num">${esc(t('loan.col.interest'))}</th><th class="num">${esc(t('loan.col.balance'))}</th>
      </tr></thead>
      <tbody>${body}</tbody>
      <tfoot><tr class="total"><td>${esc(t('table.sum'))}</td><td class="num">${fmt.money(s.totalPaidGr)}</td><td class="num">${fmt.money(
        last.principalGr
      )}</td><td class="num">${fmt.money(s.totalInterestGr)}</td><td></td></tr></tfoot>`;
  }

  function tableData() {
    const { t } = BizCalc.i18n;
    const n = BizCalc.utils.csvNumber;
    const header = [t('loan.col.no'), t('loan.col.payment'), t('loan.col.principal'), t('loan.col.interest'), t('loan.col.balance')];
    const rows = tableRows().map((r) => [r.month, n(r.paymentGr / 100), n(r.principalGr / 100), n(r.interestGr / 100), n(r.balanceGr / 100)]);
    return [header, ...rows];
  }

  function exportCSV() {
    const { t } = BizCalc.i18n;
    BizCalc.utils.downloadCSV(t(selectedType() === 'annuity' ? 'loan.csvAnnuity' : 'loan.csvDecreasing'), tableData());
  }

  function copyTable(e) {
    const btn = e.currentTarget;
    const text = tableData()
      .map((r) => r.join('\t'))
      .join('\n');
    BizCalc.utils.copyText(text).then((ok) => flash(btn, ok));
  }

  function flash(btn, ok) {
    const { t } = BizCalc.i18n;
    btn.textContent = ok ? t('common.copied') : t('common.copyFailed');
    announce(btn.textContent, !ok);
    setTimeout(() => (btn.textContent = t('common.copy')), 1600);
  }

  function snapshot() {
    return {
      raw: null,
      metrics: [
        { key: 'loan.amount', value: last.principalGr, type: 'money' },
        { key: 'loan.rate', value: last.ratePct / 100, type: 'percent' },
        { key: 'loan.period', value: last.months, type: 'months' },
        { key: 'loan.pin.annuityPayment', value: last.annuity.firstPaymentGr, type: 'money', better: 'lower' },
        { key: 'loan.pin.annuityInterest', value: last.annuity.totalInterestGr, type: 'money', better: 'lower' },
        { key: 'loan.pin.decreasingFirst', value: last.decreasing.firstPaymentGr, type: 'money', better: 'lower' },
        { key: 'loan.pin.decreasingInterest', value: last.decreasing.totalInterestGr, type: 'money', better: 'lower' },
      ],
    };
  }

  BizCalc.views = BizCalc.views || {};
  BizCalc.views.loans = { init, refresh: compute };
})(typeof globalThis !== 'undefined' ? globalThis : window);
