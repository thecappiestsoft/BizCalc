/**
 * pinCompare.js — tryb „Co jeśli?”: przypinanie wyniku do porównania.
 *
 * Widok przekazuje „migawkę” (snapshot):
 *   { metrics: [{ key, value, type, better }], raw }
 *   type:   'money' (grosze) | 'qty' | 'number' | 'months' | 'percent' (ułamek) | 'text' (klucz i18n)
 *   better: 'higher' | 'lower' | undefined — kolor różnicy (zielony = korzystnie)
 */
(function (root) {
  'use strict';
  const BizCalc = (root.BizCalc = root.BizCalc || {});

  function formatValue(type, v) {
    const { t, fmt } = BizCalc.i18n;
    if (v === null || v === undefined || (typeof v === 'number' && !Number.isFinite(v))) return '—';
    switch (type) {
      case 'money':
        return fmt.money(v);
      case 'qty':
        return `${fmt.number(v)} ${t('unit.pcs')}`;
      case 'months':
        return `${fmt.number(v)} ${t('unit.months')}`;
      case 'percent':
        return fmt.percent(v);
      case 'text':
        return t(v);
      default:
        return fmt.number(v, 2);
    }
  }

  function formatDiff(type, cur, pin) {
    const { fmt } = BizCalc.i18n;
    if (type === 'text') return { text: cur === pin ? '=' : '≠', sign: 0 };
    if (typeof cur !== 'number' || typeof pin !== 'number' || !Number.isFinite(cur) || !Number.isFinite(pin)) return { text: '—', sign: 0 };
    const d = cur - pin;
    const sign = d > 0 ? 1 : d < 0 ? -1 : 0;
    const plus = d > 0 ? '+' : '';
    if (type === 'percent') return { text: `${plus}${fmt.number(d * 100, 2)} p.p.`, sign };
    if (type === 'money') return { text: plus + fmt.money(d), sign };
    if (type === 'qty' || type === 'months') return { text: plus + fmt.number(d), sign };
    return { text: plus + fmt.number(d, 2), sign };
  }

  /**
   * @param {{panel:HTMLElement, button:HTMLElement, onChange?:Function}} opts
   */
  function create(opts) {
    const { panel, button } = opts;
    let pinned = null;
    let current = null;

    function renderButton() {
      const { t } = BizCalc.i18n;
      button.textContent = pinned ? t('pin.unpin') : t('pin.pin');
      button.setAttribute('data-pressed', String(!!pinned)); // stan mówi sama nazwa przycisku
      button.disabled = !current && !pinned;
    }

    function render() {
      const { t } = BizCalc.i18n;
      const esc = BizCalc.utils.escapeHtml;
      if (!pinned || !current) {
        panel.hidden = true;
        panel.innerHTML = '';
        return;
      }
      panel.hidden = false;
      const rows = current.metrics
        .map((m) => {
          const p = pinned.metrics.find((x) => x.key === m.key);
          const pv = p ? p.value : null;
          const diff = formatDiff(m.type, m.value, pv);
          let cls = '';
          let note = '';
          if (diff.sign !== 0 && m.better) {
            const good = (m.better === 'higher' && diff.sign > 0) || (m.better === 'lower' && diff.sign < 0);
            cls = good ? 'diff-pos' : 'diff-neg';
            note = `${good ? ' <span aria-hidden="true">✓</span>' : ''}<span class="sr-only"> (${esc(t(good ? 'a11y.better' : 'a11y.worse'))})</span>`;
          }
          return `<tr><td role="rowheader">${esc(t(m.key))}</td><td class="num">${esc(formatValue(m.type, pv))}</td><td class="num">${esc(
            formatValue(m.type, m.value)
          )}</td><td class="num ${cls}">${esc(diff.text)}${note}</td></tr>`;
        })
        .join('');
      panel.innerHTML = `
        <div class="card-head"><h2>${esc(t('pin.title'))}</h2></div>
        <p class="hint" style="margin:0 0 12px">${esc(t('pin.hint'))}</p>
        <div class="table-wrap" role="region" tabindex="0" aria-label="${esc(t('pin.title'))}"><table class="data-table">
          <thead><tr><th scope="col">${esc(t('pin.item'))}</th><th class="num">${esc(t('pin.pinned'))}</th><th class="num">${esc(
            t('pin.current')
          )}</th><th class="num">${esc(t('pin.diff'))}</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>`;
    }

    button.addEventListener('click', () => {
      pinned = pinned ? null : current ? JSON.parse(JSON.stringify(current)) : null;
      renderButton();
      render();
      if (opts.onChange) opts.onChange(pinned);
    });

    function update(snapshot) {
      current = snapshot;
      renderButton();
      render();
    }

    return {
      update,
      getPinned: () => pinned,
      clear() {
        pinned = null;
        renderButton();
        render();
      },
    };
  }

  BizCalc.pinCompare = { create, formatValue };
})(typeof globalThis !== 'undefined' ? globalThis : window);
