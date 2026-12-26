/**
 * tooltips.js — podpowiedzi kontekstowe [?].
 * Przycisk: <button class="help" data-tip="tip.klucz">?</button>
 * Treść definicji pochodzi ze słownika i18n (klucz z atrybutu data-tip).
 */
(function (root) {
  'use strict';
  const BizCalc = (root.BizCalc = root.BizCalc || {});
  const MARGIN = 12;
  let bubble = null;
  let activeBtn = null;

  function close() {
    if (!bubble || bubble.hidden) return;
    bubble.hidden = true;
    if (activeBtn) {
      activeBtn.setAttribute('aria-expanded', 'false');
      activeBtn.removeAttribute('aria-describedby');
    }
    activeBtn = null;
  }

  function open(btn) {
    const { t } = BizCalc.i18n;
    const key = btn.getAttribute('data-tip');
    bubble.innerHTML = '';
    const title = BizCalc.i18n.has(key + '.title') ? t(key + '.title') : '';
    if (title) {
      const s = document.createElement('strong');
      s.textContent = title;
      bubble.appendChild(s);
    }
    bubble.appendChild(document.createTextNode(t(key)));
    bubble.hidden = false;

    const r = btn.getBoundingClientRect();
    const bw = bubble.offsetWidth;
    const bh = bubble.offsetHeight;
    let left = r.left + r.width / 2 - bw / 2;
    left = Math.max(MARGIN, Math.min(left, root.innerWidth - bw - MARGIN));
    let top = r.bottom + 8;
    if (top + bh > root.innerHeight - MARGIN) top = Math.max(MARGIN, r.top - bh - 8);
    bubble.style.left = `${left}px`;
    bubble.style.top = `${top}px`;

    activeBtn = btn;
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('aria-describedby', 'tooltip');
    announce(bubble.textContent);
  }

  /** cappy-a11y v1: każdy przycisk [?] mówi, czego dotyczy. */
  function label(all) {
    document.querySelectorAll(all ? '.help[data-tip]' : '.help[data-tip]:not([data-a11y])').forEach((btn) => {
      const box = btn.closest('.check, .field-head, .kpi-label, .label-cell, .compare-title, h2');
      if (!box) return;
      const c = box.cloneNode(true);
      c.querySelectorAll('.help, .badge').forEach((x) => x.remove());
      btn.setAttribute('aria-label', BizCalc.i18n.t('a11y.helpFor', { name: c.textContent.trim().replace(/\s+/g, ' ') }));
      btn.setAttribute('data-a11y', '');
    });
  }

  function init() {
    bubble = document.getElementById('tooltip');
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('.help[data-tip]');
      if (btn) {
        e.preventDefault(); // przycisk wewnątrz <label> nie przełącza checkboxa
        if (activeBtn === btn) close();
        else open(btn);
        return;
      }
      if (!bubble.contains(e.target)) close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
    });
    root.addEventListener('resize', close);
    root.addEventListener('scroll', close, true);
    BizCalc.i18n.onChange(close);
    BizCalc.i18n.onChange(() => label(true));
    label(true);
    new MutationObserver(() => label(false)).observe(document.getElementById('main'), { childList: true, subtree: true });
  }

  BizCalc.tooltips = { init, close };
})(typeof globalThis !== 'undefined' ? globalThis : window);
