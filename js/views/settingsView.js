/**
 * settingsView.js — zakładka „Ustawienia” (tryb nauczyciela).
 *
 * Formularz generowany jest ze schematu SCHEMA. Typy pól:
 *   'text'    — tekst
 *   'money'   — kwota w PLN
 *   'percent' — stawka przechowywana jako ułamek, wyświetlana w %
 *   'list'    — lista stawek (%), rozdzielona średnikami
 * Etykiety: klucze i18n `cfg.<ścieżka>`.
 */
(function (root) {
  'use strict';
  const BizCalc = (root.BizCalc = root.BizCalc || {});

  const SCHEMA = [
    { section: 'set.sec.general', fields: [['yearLabel', 'text'], ['minimumWage', 'money'], ['averageWage', 'money']] },
    {
      section: 'set.sec.zusEmployee',
      fields: [
        ['zusEmployee.emerytalne', 'percent'],
        ['zusEmployee.rentowe', 'percent'],
        ['zusEmployee.chorobowe', 'percent'],
        ['zusEmployee.zdrowotne', 'percent'],
      ],
    },
    {
      section: 'set.sec.zusEmployer',
      fields: [
        ['zusEmployer.emerytalne', 'percent'],
        ['zusEmployer.rentowe', 'percent'],
        ['zusEmployer.wypadkowe', 'percent'],
        ['zusEmployer.fp', 'percent'],
        ['zusEmployer.fgsp', 'percent'],
      ],
    },
    {
      section: 'set.sec.pit',
      fields: [
        ['pit.taxFreeAllowance', 'money'],
        ['pit.taxThreshold', 'money'],
        ['pit.rateFirstBracket', 'percent'],
        ['pit.rateSecondBracket', 'percent'],
        ['pit.monthlyTaxReduction', 'money'],
        ['pit.employeeCostsBasic', 'money'],
        ['pit.employeeCostsCommuter', 'money'],
      ],
    },
    { section: 'set.sec.contracts', fields: [['contracts.kupRateStandard', 'percent'], ['contracts.kupRateCopyright', 'percent']] },
    {
      section: 'set.sec.jdg',
      fields: [
        ['jdg.scaleHealthRate', 'percent'],
        ['jdg.linearRate', 'percent'],
        ['jdg.linearHealthRate', 'percent'],
        ['jdg.linearHealthDeductionLimit', 'money'],
        ['jdg.minHealthBaseFactor', 'percent'],
        ['jdg.ryczaltRates', 'list'],
        ['jdg.ryczaltHealthDeductionShare', 'percent'],
      ],
    },
    {
      section: 'set.sec.ryczaltHealth',
      fields: [
        ['jdg.ryczaltHealth.threshold1', 'money'],
        ['jdg.ryczaltHealth.threshold2', 'money'],
        ['jdg.ryczaltHealth.monthlyTier1', 'money'],
        ['jdg.ryczaltHealth.monthlyTier2', 'money'],
        ['jdg.ryczaltHealth.monthlyTier3', 'money'],
      ],
    },
    {
      section: 'set.sec.zusPresets',
      fields: [
        ['jdg.zusPresets.full', 'money'],
        ['jdg.zusPresets.preferential', 'money'],
        ['jdg.zusPresets.startRelief', 'money'],
      ],
    },
  ];

  let el = {};
  let statusTimer = null;
  let resetArmed = null;

  const getPath = (obj, path) => path.split('.').reduce((o, k) => (o ? o[k] : undefined), obj);
  function setPath(obj, path, value) {
    const keys = path.split('.');
    const lastKey = keys.pop();
    const target = keys.reduce((o, k) => (o[k] = o[k] || {}), obj);
    target[lastKey] = value;
  }
  const fieldId = (path) => 'cfg-' + path.replace(/\./g, '-');
  const roundTo = (n, d) => Math.round(n * Math.pow(10, d)) / Math.pow(10, d);

  function init() {
    const panel = document.getElementById('tab-settings');
    el = {
      panel,
      form: panel.querySelector('[data-settings-form]'),
      status: panel.querySelector('[data-status]'),
      reset: panel.querySelector('[data-action="reset"]'),
    };
    buildForm();
    populate();

    panel.querySelector('[data-action="save"]').addEventListener('click', save);
    panel.querySelector('[data-action="export"]').addEventListener('click', exportJSON);
    panel.querySelector('[data-action="import"]').addEventListener('change', importJSON);
    el.reset.addEventListener('click', reset);
  }

  /** Buduje formularz (etykiety mają data-i18n → tłumaczą się automatycznie). */
  function buildForm() {
    const esc = BizCalc.utils.escapeHtml;
    el.form.innerHTML = SCHEMA.map((sec) => {
      const fields = sec.fields
        .map(([path, type]) => {
          const id = fieldId(path);
          const unit = type === 'money' ? 'PLN' : type === 'percent' || type === 'list' ? '%' : '';
          const inputType = type === 'text' || type === 'list' ? 'text' : 'number';
          const attrs =
            inputType === 'number'
              ? `min="0" max="${type === 'percent' ? 100 : 100000000}" step="${type === 'percent' ? '0.0001' : '0.01'}" inputmode="decimal"`
              : 'maxlength="80"';
          return `<div class="field">
            <div class="field-head"><label for="${id}" data-i18n="cfg.${esc(path)}"></label></div>
            <div class="input-wrap"><input id="${id}" type="${inputType}" ${attrs} data-path="${esc(path)}" data-type="${type}">${
              unit ? `<span class="unit">${unit}</span>` : ''
            }</div>
          </div>`;
        })
        .join('');
      return `<section class="card"><h2 data-i18n="${sec.section}"></h2>${fields}</section>`;
    }).join('');
    BizCalc.i18n.apply(el.form);
  }

  /** Wpisuje bieżące stawki do formularza. */
  function populate() {
    const cfg = BizCalc.config.get();
    el.form.querySelectorAll('input[data-path]').forEach((input) => {
      const v = getPath(cfg, input.dataset.path);
      switch (input.dataset.type) {
        case 'percent':
          input.value = String(roundTo(v * 100, 4));
          break;
        case 'list':
          input.value = v.map((x) => String(roundTo(x * 100, 4))).join('; ');
          break;
        default:
          input.value = String(v);
      }
      input.closest('.input-wrap').classList.remove('is-invalid');
      input.removeAttribute('aria-invalid');
      BizCalc.inputs.showError(input, '');
    });
  }

  /** Odczytuje formularz → obiekt TaxConfig. Zwraca null i oznacza błędne pola, gdy dane są niepoprawne. */
  function readForm() {
    const cfg = JSON.parse(JSON.stringify(BizCalc.config.get()));
    let valid = true;
    el.form.querySelectorAll('input[data-path]').forEach((input) => {
      const type = input.dataset.type;
      let value;
      let ok = true;
      if (type === 'text') {
        value = input.value.trim();
        ok = value.length > 0;
      } else if (type === 'list') {
        value = input.value
          .split(/[;\s]+/)
          .filter(Boolean)
          .map((s) => Number(s.replace(',', '.')) / 100);
        ok = value.length > 0 && value.every((n) => Number.isFinite(n) && n > 0 && n <= 1);
        value = Array.from(new Set(value.map((n) => roundTo(n, 6)))).sort((a, b) => a - b);
      } else {
        const n = Number(String(input.value).replace(',', '.'));
        const max = type === 'percent' ? 100 : 100000000;
        ok = input.value !== '' && Number.isFinite(n) && n >= 0 && n <= max;
        value = type === 'percent' ? roundTo(n / 100, 8) : roundTo(n, 2);
      }
      input.closest('.input-wrap').classList.toggle('is-invalid', !ok);
      input.setAttribute('aria-invalid', String(!ok));
      const { t, fmt } = BizCalc.i18n;
      const why = type === 'text' ? t('a11y.errText') : type === 'list' ? t('a11y.errList') : t('a11y.errRange', { min: 0, max: fmt.number(type === 'percent' ? 100 : 100000000) });
      BizCalc.inputs.showError(input, ok ? '' : why);
      if (ok) setPath(cfg, input.dataset.path, value);
      else valid = false;
    });
    return valid ? cfg : null;
  }

  function setStatus(key, ok, params) {
    clearTimeout(statusTimer);
    el.status.textContent = BizCalc.i18n.t(key, params);
    el.status.className = `status ${ok ? 'ok' : 'err'}`;
    if (!ok) return; // cappy-a11y v1: opis błędu nie znika sam
    statusTimer = setTimeout(() => {
      el.status.textContent = '';
    }, 6000);
  }

  function save() {
    const cfg = readForm();
    if (!cfg) {
      setStatus('set.msg.invalid', false);
      el.form.querySelector('[aria-invalid="true"]').focus();
      return false;
    }
    BizCalc.config.set(cfg);
    populate();
    setStatus('set.msg.saved', true);
    return true;
  }

  function exportJSON() {
    if (!save()) return;
    BizCalc.config.exportJSON();
    setStatus('set.msg.exported', true, { file: BizCalc.config.fileName() });
  }

  function importJSON(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    BizCalc.config
      .importFromFile(file)
      .then(() => {
        populate();
        setStatus('set.msg.imported', true, { file: file.name });
      })
      .catch(() => setStatus('set.msg.importError', false))
      .finally(() => {
        e.target.value = '';
      });
  }

  /** Dwuetapowe potwierdzenie (bez okna confirm()). */
  function reset() {
    const { t } = BizCalc.i18n;
    if (!resetArmed) {
      el.reset.classList.add('confirming');
      el.reset.textContent = t('set.resetConfirm');
      announce(t('set.resetConfirm'));
      resetArmed = setTimeout(disarm, 20000); // cappy-a11y v1: 2.2.1 – co najmniej 20 s na potwierdzenie
      return;
    }
    disarm();
    BizCalc.config.reset();
    populate();
    setStatus('set.msg.reset', true);
  }

  function disarm() {
    clearTimeout(resetArmed);
    resetArmed = null;
    el.reset.classList.remove('confirming');
    el.reset.textContent = BizCalc.i18n.t('set.reset');
  }

  function refresh() {
    disarm();
  }

  BizCalc.views = BizCalc.views || {};
  BizCalc.views.settings = { init, refresh, onConfigChange: populate, SCHEMA };
})(typeof globalThis !== 'undefined' ? globalThis : window);
