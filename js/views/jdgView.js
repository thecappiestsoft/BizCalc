/**
 * jdgView.js — zakładka „Formy opodatkowania JDG”: tabela porównawcza
 * z podświetleniem najkorzystniejszej formy, wykres i eksport CSV.
 */
(function (root) {
  'use strict';
  const BizCalc = (root.BizCalc = root.BizCalc || {});

  let el = {};
  let pin = null;
  let last = null;
  const DEFAULT_RATE = 0.12;
  /** 0.055 → 1 miejsce po przecinku, 0.12 → 0. */
  const rateDigits = (r) => (Math.round(r * 1000) % 10 ? 1 : 0);

  const helpBtn = (key) =>
    `<button type="button" class="help" data-tip="${key}" aria-label="${BizCalc.utils.escapeHtml(BizCalc.i18n.t('common.help'))}">?</button>`;

  function init() {
    const panel = document.getElementById('tab-jdg');
    el = {
      panel,
      revenue: panel.querySelector('#jdg-revenue'),
      costs: panel.querySelector('#jdg-costs'),
      presets: panel.querySelector('[data-zus-presets]'),
      zus: panel.querySelector('#jdg-zus'),
      rate: panel.querySelector('[data-rate-pills]'),
      steps: panel.querySelector('[data-steps]'),
      table: panel.querySelector('[data-compare-table]'),
      chart: panel.querySelector('[data-jdg-chart]'),
    };
    pin = BizCalc.pinCompare.create({ panel: panel.querySelector('[data-pin-panel]'), button: panel.querySelector('[data-pin-btn]') });

    el.presets.addEventListener('change', () => {
      applyPreset();
      if (presetKey() === 'custom') el.zus.focus();
    });
    el.zus.addEventListener('input', syncPresetFromValue);
    panel.querySelector('[data-action="csv"]').addEventListener('click', exportCSV);
    panel.querySelector('[data-action="copy"]').addEventListener('click', copyTable);

    populateRates();
    applyPreset();
    BizCalc.inputs.watch(panel.querySelector('.calc-inputs'), compute);
    compute();
  }

  /** Wybrana stawka ryczałtu (pigułki radio). */
  function selectedRate() {
    const checked = el.rate.querySelector('input:checked');
    return checked ? Number(checked.value) : DEFAULT_RATE;
  }

  /** Wypełnia pigułki stawek ryczałtu z konfiguracji (zachowując wybór). */
  function populateRates() {
    const { fmt } = BizCalc.i18n;
    const rates = BizCalc.config.get().jdg.ryczaltRates;
    const prev = el.rate.querySelector('input:checked') ? selectedRate() : DEFAULT_RATE;
    const chosen = rates.includes(prev) ? prev : rates.includes(DEFAULT_RATE) ? DEFAULT_RATE : rates[0];
    el.rate.innerHTML = rates
      .map(
        (r) =>
          `<label class="pill"><input type="radio" name="jdg-rate" value="${r}" ${r === chosen ? 'checked' : ''}><span>${fmt.percent(r, rateDigits(r))}</span></label>`
      )
      .join('');
  }

  function presetKey() {
    const checked = el.presets.querySelector('input:checked');
    return checked ? checked.value : 'custom';
  }

  /** Opisy kart ZUS: miesięczna kwota każdego wariantu. */
  function labelPresets() {
    const { t, fmt } = BizCalc.i18n;
    const presets = BizCalc.config.get().jdg.zusPresets;
    el.presets.querySelectorAll('[data-preset-amount]').forEach((node) => {
      node.textContent = t('jdg.perMonth', { amount: fmt.money(BizCalc.money.toGr(presets[node.dataset.presetAmount])) });
    });
  }

  function applyPreset() {
    const key = presetKey();
    if (key === 'custom') return;
    BizCalc.inputs.setValue(el.zus, BizCalc.config.get().jdg.zusPresets[key]);
  }

  function syncPresetFromValue() {
    const presets = BizCalc.config.get().jdg.zusPresets;
    const v = Number(el.zus.value);
    const match = Object.keys(presets).find((k) => presets[k] === v) || 'custom';
    const radio = el.presets.querySelector(`input[value="${match}"]`);
    if (radio) radio.checked = true;
  }

  function compute() {
    const R = BizCalc.inputs.readNumber;
    last = BizCalc.calc.jdg.calculate(
      { revenue: R(el.revenue), costs: R(el.costs), zusMonthly: R(el.zus), ryczaltRate: selectedRate() },
      BizCalc.config.get()
    );
    render();
  }

  function render() {
    const { t, fmt } = BizCalc.i18n;
    const h = BizCalc.config.get().jdg.ryczaltHealth;
    BizCalc.inputs.setMarks('jdg-revenue', [
      { value: h.threshold1, label: t('jdg.mark.threshold', { amount: fmt.compact(h.threshold1) }) },
      { value: h.threshold2, label: t('jdg.mark.threshold', { amount: fmt.compact(h.threshold2) }) },
    ]);
    labelPresets();
    renderSteps();
    renderTable();
    renderChart();
    pin.update(snapshot());
  }

  /** Definicja wierszy tabeli — wspólna dla HTML, CSV i schowka. */
  function rowDefs() {
    return [
      { key: 'jdg.row.revenue', get: (v) => v.revenueGr },
      { key: 'jdg.row.costs', get: (v) => v.costsGr, note: (v) => (v.key === 'ryczalt' ? 'jdg.row.costsNote' : null) },
      { key: 'jdg.row.zus', get: (v) => v.zusGr },
      { key: 'jdg.row.taxBase', get: (v) => v.taxBaseGr },
      { key: 'jdg.row.health', get: (v) => v.healthGr, tip: 'tip.jdgHealth' },
      { key: 'jdg.row.healthDeduction', get: (v) => v.healthDeductionGr },
      { key: 'jdg.row.tax', get: (v) => v.taxGr },
      { key: 'jdg.row.public', get: (v) => v.publicGr, cls: 'total' },
      { key: 'jdg.row.net', get: (v) => v.netGr, cls: 'total strong' },
      { key: 'jdg.row.netMonthly', get: (v) => v.netMonthlyGr, cls: 'strong' },
      { key: 'jdg.row.burden', get: (v) => v.burden, type: 'percent' },
    ];
  }

  function variantTitle(v) {
    const { t, fmt } = BizCalc.i18n;
    return v.key === 'ryczalt' ? `${t('jdg.v.ryczalt')} ${fmt.percent(v.ryczaltRate, rateDigits(v.ryczaltRate))}` : t('jdg.v.' + v.key);
  }

  function renderTable() {
    const { t, fmt } = BizCalc.i18n;
    const esc = BizCalc.utils.escapeHtml;
    const vs = last.variants;
    const head = vs
      .map(
        (v) =>
          `<th class="num ${v.key === last.bestKey ? 'best' : ''}"><span class="label-cell">${esc(variantTitle(v))}${helpBtn('tip.' + v.key)}</span>${
            v.key === last.bestKey ? `<br><span class="badge">${esc(t('jdg.best'))}</span>` : ''
          }</th>`
      )
      .join('');
    const body = rowDefs()
      .map((def) => {
        const cells = vs
          .map((v) => {
            const val = def.get(v);
            const txt = def.type === 'percent' ? (val === null ? '—' : fmt.percent(val, 1)) : fmt.money(val);
            const note = def.note && def.note(v) ? `<small class="cell-note">${esc(t(def.note(v)))}</small>` : '';
            const best = v.key === last.bestKey ? 'best' : '';
            return `<td class="num ${best} ${def.cls && def.cls.includes('strong') ? 'strong' : ''}">${esc(txt)}${note}</td>`;
          })
          .join('');
        return `<tr class="${def.cls && def.cls.includes('total') ? 'total' : ''}"><td role="rowheader"><span class="label-cell">${esc(t(def.key))}${
          def.tip ? helpBtn(def.tip) : ''
        }</span></td>${cells}</tr>`;
      })
      .join('');
    el.table.innerHTML = `<thead><tr><th scope="col">${esc(t('table.item'))}</th>${head}</tr></thead><tbody>${body}</tbody>`;
  }

  /** Rozwiązanie krok po kroku (zeszyt) / paragon (kasa). */
  function renderSteps() {
    const { t, fmt } = BizCalc.i18n;
    const cfg = BizCalc.config.get();
    const v = Object.fromEntries(last.variants.map((x) => [x.key, x]));
    const n = (gr) => fmt.number(gr / 100, 2);
    const whole = (gr) => fmt.number(gr / 100, 0);
    const p = cfg.pit;
    const base = v.scale.taxBaseGr;
    const thr = BizCalc.money.toGr(p.taxThreshold);
    const red = BizCalc.money.mul(BizCalc.money.toGr(p.taxFreeAllowance), p.rateFirstBracket);
    const scaleF =
      base <= thr
        ? `${whole(base)} × ${fmt.percent(p.rateFirstBracket, 0)} − ${n(red)}`
        : `${whole(thr)} × ${fmt.percent(p.rateFirstBracket, 0)} − ${n(red)} + ${whole(base - thr)} × ${fmt.percent(p.rateSecondBracket, 0)}`;
    const steps = [
      { title: t('steps.jdg.income'), formula: `${n(v.scale.revenueGr)} − ${n(v.scale.costsGr)} − ${n(v.scale.zusGr)} (ZUS)`, result: fmt.money(v.scale.incomeGr), hl: 'gray' },
      { title: t('steps.jdg.scale'), formula: `${scaleF} + ${t('jdg.row.health').toLowerCase()} ${n(v.scale.healthGr)}`, result: fmt.money(v.scale.taxGr + v.scale.healthGr), hl: 'blue' },
      {
        title: t('steps.jdg.linear'),
        formula: `(${n(Math.max(0, v.linear.incomeGr))} − ${n(v.linear.healthDeductionGr)}) × ${fmt.percent(cfg.jdg.linearRate, 0)} + ${t('jdg.row.health').toLowerCase()} ${n(v.linear.healthGr)}`,
        result: fmt.money(v.linear.taxGr + v.linear.healthGr),
        hl: 'orange',
      },
      {
        title: t('steps.jdg.ryczalt', { rate: fmt.percent(v.ryczalt.ryczaltRate, rateDigits(v.ryczalt.ryczaltRate)) }),
        formula: `(${n(v.ryczalt.revenueGr)} − ${n(v.ryczalt.zusGr)} − ${n(v.ryczalt.healthDeductionGr)}) × ${fmt.percent(v.ryczalt.ryczaltRate, rateDigits(v.ryczalt.ryczaltRate))} + ${t('jdg.row.health').toLowerCase()} ${n(v.ryczalt.healthGr)}`,
        result: fmt.money(v.ryczalt.taxGr + v.ryczalt.healthGr),
        hl: 'pink',
      },
      {
        title: t('steps.jdg.best', { form: t('jdg.v.' + last.bestKey) }),
        formula: t('steps.jdg.bestF'),
        result: fmt.money(v[last.bestKey].netGr),
        final: true,
      },
    ];
    BizCalc.steps.render(el.steps, steps);
  }

  function renderChart() {
    const { t, fmt } = BizCalc.i18n;
    const bars = last.variants.map((v) => {
      const total = v.revenueGr - v.costsGr;
      return {
        title: variantTitle(v) + (v.key === last.bestKey ? ' ★' : ''),
        total: Math.max(0, total),
        totalLabel: t('jdg.chartNet', { amount: fmt.money(v.netGr) }),
        segments: [
          { cls: 'seg-net', value: v.netGr, label: t('jdg.row.net'), display: fmt.money(v.netGr) },
          { cls: 'seg-pit', value: v.taxGr, label: t('jdg.row.tax'), display: fmt.money(v.taxGr) },
          { cls: 'seg-health', value: v.healthGr, label: t('jdg.row.health'), display: fmt.money(v.healthGr) },
          { cls: 'seg-social', value: v.zusGr, label: t('jdg.row.zus'), display: fmt.money(v.zusGr) },
        ],
      };
    });
    BizCalc.charts.renderStackedBars(el.chart, bars, bars[0].segments.map((s) => ({ cls: s.cls, label: s.label })));
  }

  function tableData() {
    const { t } = BizCalc.i18n;
    const n = BizCalc.utils.csvNumber;
    const header = [t('table.item'), ...last.variants.map(variantTitle)];
    const rows = rowDefs().map((def) => [
      t(def.key),
      ...last.variants.map((v) => {
        const val = def.get(v);
        if (def.type === 'percent') return val === null ? '' : n(val * 100, 2) + '%';
        return n(val / 100);
      }),
    ]);
    rows.push([t('jdg.best'), ...last.variants.map((v) => (v.key === last.bestKey ? '✔' : ''))]);
    return [header, ...rows];
  }

  function exportCSV() {
    BizCalc.utils.downloadCSV(BizCalc.i18n.t('jdg.csvName'), tableData());
  }

  function copyTable(e) {
    const btn = e.currentTarget;
    const { t } = BizCalc.i18n;
    const text = tableData()
      .map((r) => r.join('\t'))
      .join('\n');
    BizCalc.utils.copyText(text).then((ok) => {
      btn.textContent = ok ? t('common.copied') : t('common.copyFailed');
      announce(btn.textContent, !ok);
      setTimeout(() => (btn.textContent = t('common.copy')), 1600);
    });
  }

  function snapshot() {
    const byKey = Object.fromEntries(last.variants.map((v) => [v.key, v]));
    return {
      raw: null,
      metrics: [
        { key: 'jdg.row.revenue', value: byKey.scale.revenueGr, type: 'money' },
        { key: 'jdg.row.costs', value: byKey.scale.costsGr, type: 'money' },
        { key: 'jdg.row.zus', value: byKey.scale.zusGr, type: 'money', better: 'lower' },
        { key: 'jdg.pin.scale', value: byKey.scale.netGr, type: 'money', better: 'higher' },
        { key: 'jdg.pin.linear', value: byKey.linear.netGr, type: 'money', better: 'higher' },
        { key: 'jdg.pin.ryczalt', value: byKey.ryczalt.netGr, type: 'money', better: 'higher' },
        { key: 'jdg.best', value: 'jdg.v.' + last.bestKey, type: 'text' },
      ],
    };
  }

  /** Po zmianie stawek: odśwież listę ryczałtu i kwotę ZUS z presetu. */
  function onConfigChange() {
    populateRates();
    applyPreset();
    compute();
  }

  function refresh() {
    populateRates();
    compute();
  }

  BizCalc.views = BizCalc.views || {};
  BizCalc.views.jdg = { init, refresh, onConfigChange };
})(typeof globalThis !== 'undefined' ? globalThis : window);
