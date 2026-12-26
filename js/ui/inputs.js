/**
 * inputs.js — obsługa pól liczbowych, suwaków, przycisków −/+ i znaczników na suwakach.
 *
 * - Para <input type="number" id="X"> + <input type="range" data-for="X"> jest synchronizowana.
 * - Przyciski <button class="step-btn" data-step-for="X" data-step="100"> zmieniają wartość pola.
 * - Znaczniki: <div class="slider-marks" data-marks-for="X"> wypełnia setMarks().
 * - Każda zmiana wyzwala przeliczenie z debounce 50 ms (Real-Time Reactive UI).
 * - Wartości są ograniczane do atrybutów min/max (ochrona przed ujemnymi i przepełnieniem).
 */
(function (root) {
  'use strict';
  const BizCalc = (root.BizCalc = root.BizCalc || {});
  const DEBOUNCE_MS = 50;

  function limits(input) {
    const min = input.min !== '' ? Number(input.min) : 0;
    const max = input.max !== '' ? Number(input.max) : 100000000;
    return { min, max };
  }

  function isInteger(input) {
    return input.step === '1';
  }

  /** Odczyt wartości z pola: NaN → min, poza zakresem → przycięta, krok 1 → liczba całkowita. */
  function readNumber(input) {
    const { min, max } = limits(input);
    let v = parseFloat(String(input.value).replace(',', '.'));
    if (!Number.isFinite(v)) v = min;
    if (isInteger(input)) v = Math.floor(v);
    return BizCalc.utils.clamp(v, min, max);
  }

  function validate(input) {
    const { min, max } = limits(input);
    const raw = parseFloat(input.value);
    const bad = input.value !== '' && (!Number.isFinite(raw) || raw < min || raw > max);
    const wrap = input.closest('.input-wrap');
    if (wrap) wrap.classList.toggle('is-invalid', bad);
    input.setAttribute('aria-invalid', String(bad));
    showError(input, bad ? BizCalc.i18n.t('a11y.errRange', { min: BizCalc.i18n.fmt.number(min), max: BizCalc.i18n.fmt.number(max) }) : '');
    return !bad;
  }

  /** cappy-a11y v1: opis błędu tekstem pod polem, połączony z polem (3.3.1). */
  function showError(input, text) {
    const id = `${input.id}-err`;
    let p = document.getElementById(id);
    if (!text) {
      if (p) p.remove();
      input.removeAttribute('aria-describedby');
      return;
    }
    if (!p) {
      p = document.createElement('p');
      p.id = id;
      p.className = 'a11y-err';
      (input.closest('.amount') || input.closest('.input-wrap')).after(p);
    }
    p.textContent = text;
    input.setAttribute('aria-describedby', id);
  }

  /** cappy-a11y v1: po zmianie danych czytnik słyszy najważniejszy wynik (po krótkiej przerwie, żeby nie czytać w trakcie pisania). */
  let sayTimer = null;
  function sayResult(rootEl, first) {
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => {
      const panel = rootEl.closest('.tab-panel');
      const txt = (n) => (n ? n.textContent.trim() : '');
      const parts = [];
      const kpi = panel.querySelector('.kpi.primary');
      const cards = panel.querySelectorAll('.compare-card');
      const fin = panel.querySelector('.step.final');
      if (kpi) parts.push(`${txt(kpi.querySelector('.kpi-label')).replace(/\s*\?$/, '')}: ${txt(kpi.querySelector('.kpi-value'))}`);
      else if (cards.length) cards.forEach((c) => parts.push(`${txt(c.querySelector('.compare-title').firstElementChild ? c.querySelector('.compare-title').childNodes[1] : c.querySelector('.compare-title'))}: ${txt(c.querySelector('dd.big'))}`));
      else if (fin) parts.push(`${txt(fin.querySelector('.step-title'))}: ${fin.querySelector('.step-result').dataset.value}`);
      const err = panel.querySelector('[data-error]:not([hidden])');
      if (!err) announce([first, ...parts].filter(Boolean).join('. '));
    }, 700);
  }

  function rangeFor(input) {
    return input.id ? document.querySelector(`input[type="range"][data-for="${input.id}"]`) : null;
  }

  function syncRange(input) {
    const range = rangeFor(input);
    if (range) range.value = String(readNumber(input));
  }

  /** Programowe ustawienie wartości pola (z synchronizacją suwaka). */
  function setValue(input, value) {
    input.value = String(Math.round(Number(value) * 100) / 100);
    syncRange(input);
    validate(input);
  }

  /** Normalizuje wartość po opuszczeniu pola (zdarzenie change). */
  function normalize(input) {
    const v = readNumber(input);
    if (String(v) !== input.value) {
      input.value = String(Math.round(v * 100) / 100);
      validate(input);
      syncRange(input);
    }
  }

  /** Etykiety dostępności przycisków −/+ (np. „Zmniejsz o 100”). Wywoływane też po zmianie języka. */
  function labelSteppers(scope) {
    const { t, fmt } = BizCalc.i18n;
    (scope || document).querySelectorAll('.step-btn[data-step]').forEach((btn) => {
      const step = Number(btn.dataset.step);
      const label = t(step < 0 ? 'common.decreaseBy' : 'common.increaseBy', { n: fmt.number(Math.abs(step), Math.abs(step) % 1 ? 2 : 0) });
      const field = document.querySelector(`label[for="${btn.dataset.stepFor}"]`);
      btn.setAttribute('aria-label', field ? `${label}: ${field.textContent.trim()}` : label);
      btn.setAttribute('title', label);
    });
  }

  /**
   * Znaczniki („linijka”) pod suwakiem.
   * @param {string} inputId
   * @param {Array<{value:number, label:string}>} marks — kliknięcie ustawia wartość pola
   */
  function setMarks(inputId, marks) {
    const box = document.querySelector(`.slider-marks[data-marks-for="${inputId}"]`);
    const input = document.getElementById(inputId);
    const range = input && rangeFor(input);
    if (!box || !range) return;
    const min = Number(range.min) || 0;
    const max = Number(range.max) || 1;
    const esc = BizCalc.utils.escapeHtml;
    box.innerHTML = marks
      .filter((m) => Number.isFinite(m.value) && m.value >= min && m.value <= max)
      .map((m) => {
        const pct = ((m.value - min) / (max - min)) * 100;
        const edge = pct < 8 ? 'edge-left' : pct > 92 ? 'edge-right' : '';
        return `<button type="button" class="slider-mark ${edge}" style="left:${pct.toFixed(2)}%" data-value="${m.value}">${esc(m.label)}</button>`;
      })
      .join('');
  }

  /**
   * Nasłuchuje zmian w kontenerze i wywołuje callback (z debounce).
   * @param {HTMLElement} rootEl
   * @param {Function} callback
   */
  function watch(rootEl, callback) {
    let first = '';
    const run = BizCalc.utils.debounce(() => {
      keepFocus(document.getElementById('main'), callback); // cappy-a11y v1: wyniki rysują się od nowa, fokus zostaje
      sayResult(rootEl, first);
      first = '';
    }, DEBOUNCE_MS);
    const spoken = (input) => `${input.value} ${(input.parentElement.querySelector('.unit') || {}).textContent || ''}`.trim();
    rootEl.addEventListener('input', (e) => {
      const el = e.target;
      if (el.matches('input[type="range"][data-for]')) {
        const num = document.getElementById(el.dataset.for);
        if (num) {
          num.value = el.value;
          validate(num);
        }
      } else if (el.matches('input[type="number"]')) {
        validate(el);
        syncRange(el);
      }
      run();
    });
    rootEl.addEventListener('change', (e) => {
      if (e.target.matches('input[type="number"]')) normalize(e.target);
      run();
    });
    rootEl.addEventListener('click', (e) => {
      const stepBtn = e.target.closest('.step-btn[data-step-for]');
      const mark = e.target.closest('.slider-mark[data-value]');
      if (stepBtn) {
        const input = document.getElementById(stepBtn.dataset.stepFor);
        const { min, max } = limits(input);
        const next = BizCalc.utils.clamp(readNumber(input) + Number(stepBtn.dataset.step), min, max);
        setValue(input, next);
        first = spoken(input);
        run();
      } else if (mark) {
        const input = document.getElementById(mark.parentElement.dataset.marksFor);
        setValue(input, Number(mark.dataset.value));
        first = spoken(input);
        run();
      }
    });
    labelSteppers(rootEl);
  }

  BizCalc.inputs = { watch, readNumber, setValue, validate, syncRange, setMarks, labelSteppers, showError };
})(typeof globalThis !== 'undefined' ? globalThis : window);
