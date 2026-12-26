/**
 * steps.js — „Rozwiązanie krok po kroku”: obliczenie rozpisane jak w zeszycie
 * (w skórce „Kasa” wyświetlane jako paragon).
 *
 * Tryb ćwiczenia: wyniki kroków są zakryte, uczeń liczy sam i odsłania je kliknięciem.
 * Tryb jest wspólny dla wszystkich zakładek i zapamiętywany w localStorage.
 *
 * Krok: { title, formula, result, hl: 'yellow'|'pink'|'blue'|'orange'|'green'|'violet'|'gray', final?, note? }
 */
(function (root) {
  'use strict';
  const BizCalc = (root.BizCalc = root.BizCalc || {});
  const STORAGE_KEY = 'bizcalc.quiz';
  const containers = new Map(); // element → ostatnie kroki (cappy-a11y v1: tryb ćwiczenia rysuje je od nowa)
  let quiz = false;

  try {
    quiz = root.localStorage && root.localStorage.getItem(STORAGE_KEY) === '1';
  } catch (e) {
    quiz = false;
  }

  function setQuiz(on) {
    quiz = !!on;
    try {
      root.localStorage && root.localStorage.setItem(STORAGE_KEY, quiz ? '1' : '0');
    } catch (e) {
      /* ignoruj */
    }
    containers.forEach((args, c) => keepFocus(c, () => render(c, args[0], args[1])));
  }

  function syncButton(btn) {
    const { t } = BizCalc.i18n;
    btn.setAttribute('data-pressed', String(quiz)); // stan mówi sama nazwa przycisku
    btn.textContent = quiz ? t('steps.quizOff') : t('steps.quizOn');
  }

  /**
   * @param {HTMLElement} container — element .steps-card
   * @param {Array} steps
   * @param {string} [titleKey] — klucz i18n tytułu (domyślnie steps.title)
   */
  function render(container, steps, titleKey) {
    const { t } = BizCalc.i18n;
    const esc = BizCalc.utils.escapeHtml;
    if (!containers.has(container)) {
      containers.set(container, []);
      container.addEventListener('click', (e) => {
        if (e.target.closest('[data-quiz-toggle]')) {
          setQuiz(!quiz);
          return;
        }
        const res = e.target.closest('.step-result');
        if (res && quiz) {
          res.classList.add('revealed');
          res.removeAttribute('aria-label');
          res.innerHTML = esc(res.dataset.value);
          announce(res.dataset.value);
        }
      });
    }
    containers.set(container, [steps, titleKey]);
    container.classList.toggle('quiz', quiz);
    let n = 0;
    const items = steps
      .map((s) => {
        const no = s.final ? '=' : s.note ? '!' : String(++n);
        const cls = ['step', s.final ? 'final' : '', s.note ? 'note' : '', s.hl ? `hl-${s.hl}` : ''].join(' ');
        return `<li class="${cls}">
          <span class="step-no" aria-hidden="true">${no}</span>
          <span class="step-main"><span class="step-title">${esc(s.title)}</span>${s.formula ? `<span class="step-formula">${esc(s.formula)}</span>` : ''}</span>
          ${
            quiz
              ? `<button type="button" class="step-result" data-value="${esc(s.result)}" title="${esc(t('steps.reveal'))}" aria-label="${esc(t('a11y.reveal', { name: s.title }))}"></button>`
              : `<span class="step-result" data-value="${esc(s.result)}">${esc(s.result)}</span>`
          }
        </li>`;
      })
      .join('');
    container.innerHTML = `
      <div class="card-head wrap">
        <h2>${esc(t(titleKey || 'steps.title'))}</h2>
        <button type="button" class="btn btn-secondary" data-quiz-toggle></button>
      </div>
      <ol class="steps">${items}</ol>
      <span class="receipt-foot">*** BIZCALC PL · ${esc(t('steps.receiptFoot'))} ***</span>`;
    syncButton(container.querySelector('[data-quiz-toggle]'));
  }

  BizCalc.steps = { render, setQuiz, isQuiz: () => quiz };
})(typeof globalThis !== 'undefined' ? globalThis : window);
