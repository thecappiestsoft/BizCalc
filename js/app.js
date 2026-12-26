/**
 * app.js — punkt startowy: język, motyw, zakładki, inicjalizacja widoków
 * oraz rozgłaszanie zmian (język / stawki / motyw) do widoków.
 */
(function (root) {
  'use strict';
  const BizCalc = root.BizCalc;
  const TABS = ['salaries', 'bep', 'loans', 'jdg', 'settings'];
  const VIEW_ORDER = ['salaries', 'bep', 'loans', 'jdg', 'settings'];
  // Nazwy w adresie (#...). „settings” jest zarezerwowane przez niektóre hosty (np. claude.ai), więc używamy „stawki”.
  const HASH_ALIASES = { settings: 'stawki' };
  const toHash = (tab) => HASH_ALIASES[tab] || tab;
  const fromHash = (hash) => Object.keys(HASH_ALIASES).find((k) => HASH_ALIASES[k] === hash) || hash;

  function views() {
    return VIEW_ORDER.map((k) => BizCalc.views[k]).filter(Boolean);
  }

  /* ---------- Zakładki ---------- */
  function activateTab(name, focus) {
    const tab = TABS.includes(name) ? name : 'salaries';
    document.querySelectorAll('[role="tab"]').forEach((btn) => {
      const on = btn.dataset.tab === tab;
      btn.setAttribute('aria-selected', String(on));
      btn.tabIndex = on ? 0 : -1;
      if (on && focus) btn.focus();
    });
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.hidden = p.id !== `tab-${tab}`;
    });
    if (root.history && root.history.replaceState) root.history.replaceState(null, '', `#${toHash(tab)}`);
    BizCalc.tooltips.close();
  }

  function initTabs() {
    const list = document.querySelector('[role="tablist"]');
    list.addEventListener('click', (e) => {
      const btn = e.target.closest('[role="tab"]');
      if (btn) activateTab(btn.dataset.tab);
    });
    list.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      const current = TABS.indexOf(document.querySelector('[role="tab"][aria-selected="true"]').dataset.tab);
      let next = current;
      if (e.key === 'ArrowRight') next = (current + 1) % TABS.length;
      if (e.key === 'ArrowLeft') next = (current - 1 + TABS.length) % TABS.length;
      if (e.key === 'Home') next = 0;
      if (e.key === 'End') next = TABS.length - 1;
      e.preventDefault();
      activateTab(TABS[next], true);
    });
    root.addEventListener('hashchange', () => activateTab(fromHash(location.hash.slice(1))));
    document.querySelector('.brand').addEventListener('click', (e) => {
      e.preventDefault();
      activateTab('salaries');
    });
    activateTab(fromHash(location.hash.slice(1)));
  }

  /* ---------- Język ---------- */
  function updateLangButtons() {
    const lang = BizCalc.i18n.getLang();
    document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  }

  function initLang() {
    BizCalc.i18n.setLang(BizCalc.i18n.detectInitial());
    updateLangButtons();
    document.querySelectorAll('[data-lang]').forEach((b) =>
      b.addEventListener('click', () => {
        if (b.dataset.lang !== BizCalc.i18n.getLang()) BizCalc.i18n.setLang(b.dataset.lang);
      })
    );
  }

  function updateYearBadge() {
    // Domyślna etykieta „Rok podatkowy RRRR” jest tłumaczona; własną etykietę nauczyciela pokazujemy bez zmian.
    const label = BizCalc.config.get().yearLabel;
    const m = /^Rok podatkowy (\d{4})$/.exec(label);
    document.getElementById('yearBadge').textContent = m ? BizCalc.i18n.t('app.taxYear', { year: m[1] }) : label;
  }

  function start() {
    BizCalc.config.load();
    initLang();
    BizCalc.theme.init();
    BizCalc.skin.init();
    BizCalc.tooltips.init();
    updateYearBadge();
    document.querySelector('.skip-link').addEventListener('click', (e) => {
      e.preventDefault(); // adres (#...) jest zajęty przez zakładki
      document.getElementById('main').focus();
    });

    views().forEach((v) => v.init());
    initTabs();

    BizCalc.i18n.onChange(() => {
      ['a11y-polite', 'a11y-alert'].forEach((id) => (document.getElementById(id).textContent = ''));
      updateLangButtons();
      updateYearBadge();
      BizCalc.inputs.labelSteppers();
      views().forEach((v) => v.refresh());
    });
    BizCalc.config.onChange(() => {
      updateYearBadge();
      views().forEach((v) => (v.onConfigChange ? v.onConfigChange() : v.refresh()));
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})(typeof globalThis !== 'undefined' ? globalThis : window);
