/**
 * charts.js — lekkie wykresy bez bibliotek zewnętrznych (działają offline).
 *
 *   renderStackedBars(container, bars, legend)  — słupki skumulowane (klin podatkowy, JDG)
 *   renderLineChart(container, options)         — interaktywny wykres liniowy <svg> (BEP, kredyty)
 *
 * Kolory pochodzą ze zmiennych CSS (css/variables.css), więc wykresy reagują na motyw.
 */
(function (root) {
  'use strict';
  const BizCalc = (root.BizCalc = root.BizCalc || {});
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const esc = (s) => BizCalc.utils.escapeHtml(s);

  /* =========================================================
     Słupki skumulowane
     bars:   [{ title, total, totalLabel, segments: [{ cls, value, label }] }]
     legend: [{ cls, label }]
     ========================================================= */
  function renderStackedBars(container, bars, legend) {
    const { fmt } = BizCalc.i18n;
    const max = Math.max(1, ...bars.map((b) => b.total));
    const html = bars
      .map((b) => {
        const total = Math.max(1, b.total);
        const segs = b.segments
          .map((s) => {
            const v = Math.max(0, s.value);
            const pct = (v / total) * 100;
            const share = fmt.percent(v / total, 1);
            return `<div class="wedge-seg ${esc(s.cls)}" style="width:${pct.toFixed(3)}%" title="${esc(s.label)}: ${esc(
              s.display || ''
            )} (${share})">${pct >= 9 ? esc(share) : ''}</div>`;
          })
          .join('');
        const width = (Math.max(0, b.total) / max) * 100;
        return `<div class="wedge-row">
            <div class="wedge-row-head"><span>${esc(b.title)}</span><span>${esc(b.totalLabel || '')}</span></div>
            <div class="wedge-track" aria-hidden="true"><div class="wedge-bar" style="width:${width.toFixed(3)}%">${segs}</div></div>
            <ul class="sr-only">${b.segments.map((s) => `<li>${esc(s.label)}: ${esc(s.display || '')} (${esc(fmt.percent(Math.max(0, s.value) / total, 1))})</li>`).join('')}</ul>
          </div>`;
      })
      .join('');
    const legendHtml = legend
      .map((l) => `<span class="legend-item"><span class="legend-swatch ${esc(l.cls)}"></span>${esc(l.label)}</span>`)
      .join('');
    container.innerHTML = html + `<div class="legend">${legendHtml}</div>`;
  }

  /* =========================================================
     Wykres kaskadowy (waterfall): od wartości początkowej przez
     kolejne potrącenia do wyniku.
     items: [{ label, value, kind: 'total'|'minus'|'result', color, display }]
     note:  krótki dopisek „odręczny” (opcjonalnie)
     ========================================================= */
  function renderWaterfall(container, items, note) {
    const max = Math.max(1, ...items.filter((i) => i.kind !== 'minus').map((i) => i.value));
    let removed = 0;
    const cols = items
      .map((it) => {
        const h = (Math.max(0, it.value) / max) * 100;
        let top;
        if (it.kind === 'minus') {
          top = (removed / max) * 100;
          removed += Math.max(0, it.value);
        } else {
          top = 100 - h;
        }
        const valTop = it.kind === 'minus' ? `calc(${(top + h).toFixed(2)}% + 4px)` : `calc(${top.toFixed(2)}% - 20px)`;
        return `<div class="wf-col">
            <div class="wf-bar ${it.kind === 'minus' ? 'minus' : ''}" style="top:${top.toFixed(2)}%;height:${h.toFixed(2)}%;background:${esc(it.color)}" title="${esc(
          it.label
        )}: ${esc(it.display)}"></div>
            <span class="wf-val" style="top:${valTop}">${it.kind === 'minus' ? '−' : ''}${esc(it.display)}</span>
          </div>`;
      })
      .join('');
    const labels = items.map((it) => `<span>${esc(it.label)}</span>`).join('');
    container.innerHTML = `<div class="waterfall" style="--wf-n:${items.length}">
        ${note ? `<div class="wf-note" aria-hidden="true">${esc(note)}</div>` : ''}
        <div class="wf-bars" aria-hidden="true" style="margin-top:24px">${cols}</div>
        <ul class="sr-only">${items.map((it) => `<li>${esc(it.label)}: ${it.kind === 'minus' ? '−' : ''}${esc(it.display)}</li>`).join('')}</ul>
        <div class="wf-labels" aria-hidden="true">${labels}</div>
      </div>`;
  }

  /* =========================================================
     Wykres liniowy
     ========================================================= */

  /** „Ładne” podziałki osi (1, 2, 2.5, 5 × 10^k). */
  function niceTicks(min, max, count, integer) {
    const range = max - min || 1;
    const rough = range / Math.max(1, count);
    const pow = Math.pow(10, Math.floor(Math.log10(rough)));
    const f = rough / pow;
    let step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pow;
    if (integer) step = Math.max(1, Math.round(step));
    const start = Math.floor(min / step) * step;
    const end = Math.ceil(max / step) * step;
    const ticks = [];
    for (let v = start; v <= end + step / 2; v += step) ticks.push(Number(v.toFixed(10)));
    return ticks;
  }

  /** Interpolacja liniowa wartości serii w punkcie x (punkty posortowane rosnąco po x). */
  function valueAt(points, x) {
    if (!points.length) return null;
    if (x <= points[0][0]) return points[0][1];
    const last = points[points.length - 1];
    if (x >= last[0]) return last[1];
    let lo = 0;
    let hi = points.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (points[mid][0] <= x) lo = mid;
      else hi = mid;
    }
    const [x0, y0] = points[lo];
    const [x1, y1] = points[hi];
    return x1 === x0 ? y0 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }

  /**
   * @param {HTMLElement} container
   * @param {object} o
   * @param {Array<{points:number[][], cls:string, label:string, color:string, dashed?:boolean}>} o.series
   * @param {number} o.xMin, o.xMax, o.yMax
   * @param {boolean} [o.xInteger]          — podziałki/hover tylko w liczbach całkowitych
   * @param {Function} o.xFormat, o.yFormat — formatowanie etykiet osi
   * @param {string} [o.xTitle], [o.yTitle]
   * @param {Function} [o.decorate]         — (sx, sy) => string SVG rysowany pod liniami (np. obszary)
   * @param {Array} [o.markers]             — [{ x, y, label }]
   * @param {Array} [o.vlines]              — [{ x, label }]
   * @param {Function} o.tooltip            — (x) => { title, rows: [{ label, value, color }] }
   */
  function renderLineChart(container, o) {
    const W = 720;
    const H = 340;
    const pad = { l: 78, r: 24, t: 20, b: 50 };
    const xTicks = niceTicks(o.xMin || 0, o.xMax, 6, o.xInteger);
    const yTicks = niceTicks(o.yMin || 0, Math.max(o.yMax, 1), 5);
    const x0 = Math.min(o.xMin || 0, xTicks[0]);
    const x1 = xTicks[xTicks.length - 1];
    const y0 = yTicks[0];
    const y1 = yTicks[yTicks.length - 1];
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;
    const sx = (v) => pad.l + ((v - x0) / (x1 - x0 || 1)) * pw;
    const sy = (v) => pad.t + ph - ((v - y0) / (y1 - y0 || 1)) * ph;
    const f1 = (n) => n.toFixed(1);

    const parts = [];
    // Siatka + etykiety osi Y
    parts.push('<g class="grid">');
    yTicks.forEach((v) => parts.push(`<line x1="${pad.l}" x2="${W - pad.r}" y1="${f1(sy(v))}" y2="${f1(sy(v))}"/>`));
    parts.push('</g>');
    yTicks.forEach((v) =>
      parts.push(`<text x="${pad.l - 8}" y="${f1(sy(v) + 4)}" text-anchor="end">${esc(o.yFormat(v))}</text>`)
    );
    xTicks.forEach((v) =>
      parts.push(`<text x="${f1(sx(v))}" y="${H - pad.b + 18}" text-anchor="middle">${esc(o.xFormat(v))}</text>`)
    );
    parts.push(
      `<g class="axis"><line x1="${pad.l}" x2="${W - pad.r}" y1="${pad.t + ph}" y2="${pad.t + ph}"/><line x1="${pad.l}" x2="${pad.l}" y1="${pad.t}" y2="${pad.t + ph}"/></g>`
    );
    if (o.xTitle) parts.push(`<text class="axis-title" x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle">${esc(o.xTitle)}</text>`);
    if (o.yTitle)
      parts.push(
        `<text class="axis-title" transform="translate(14 ${pad.t + ph / 2}) rotate(-90)" text-anchor="middle">${esc(o.yTitle)}</text>`
      );

    // Obszary i dekoracje
    if (o.decorate) parts.push(o.decorate(sx, sy));

    // Serie
    o.series.forEach((s) => {
      const d = s.points.map((p, i) => `${i ? 'L' : 'M'}${f1(sx(p[0]))},${f1(sy(p[1]))}`).join('');
      parts.push(`<path class="series ${esc(s.cls)}" d="${d}"/>`);
    });

    // Linie pionowe (np. planowana sprzedaż)
    (o.vlines || []).forEach((v) => {
      if (v.x < x0 || v.x > x1) return;
      parts.push(`<line class="vline" x1="${f1(sx(v.x))}" x2="${f1(sx(v.x))}" y1="${pad.t}" y2="${pad.t + ph}"/>`);
      parts.push(`<text class="vline-label" x="${f1(sx(v.x) + 5)}" y="${pad.t + 12}">${esc(v.label)}</text>`);
    });

    // Znaczniki (np. punkt BEP)
    (o.markers || []).forEach((m) => {
      const mx = sx(m.x);
      const my = sy(m.y);
      const anchor = mx > pad.l + pw * 0.75 ? 'end' : 'start';
      const dx = anchor === 'end' ? -10 : 10;
      parts.push(`<circle class="marker" cx="${f1(mx)}" cy="${f1(my)}" r="6"/>`);
      parts.push(`<text class="marker-label" x="${f1(mx + dx)}" y="${f1(my - 10)}" text-anchor="${anchor}">${esc(m.label)}</text>`);
    });

    // Elementy hover
    parts.push(`<line class="hover-line" y1="${pad.t}" y2="${pad.t + ph}" visibility="hidden"/>`);
    o.series.forEach((s) => parts.push(`<circle class="hover-dot" r="5" style="fill:${esc(s.color)}" visibility="hidden"/>`));
    parts.push(`<rect class="overlay" x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}"/>`);

    const legend = o.series
      .map(
        (s) =>
          `<span class="legend-item"><span class="legend-swatch line ${s.dashed ? 'dashed' : ''}" style="background:${esc(s.color)}"></span>${esc(
            s.label
          )}</span>`
      )
      .join('');

    // cappy-a11y v1: opis wykresu i te same wartości, które pokazuje kursor, dostępne strzałkami
    const { t } = BizCalc.i18n;
    const say = (x) => {
      const i = o.tooltip(x);
      return `${i.title}. ${i.rows.map((r) => `${r.label.trim()}: ${r.value}`).join(', ')}`;
    };
    let kx = o.xMin || 0;
    const summary = [
      o.ariaLabel || '',
      ...o.series.map((s) => t('a11y.from', { name: s.label, a: o.yFormat(s.points[0][1]), b: o.yFormat(s.points[s.points.length - 1][1]) })),
      ...(o.markers || []).map((m) => m.label),
      t('a11y.keys'),
    ].join('. ');

    container.innerHTML = `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="slider" tabindex="0" aria-label="${esc(summary)}" aria-valuemin="${o.xMin || 0}" aria-valuemax="${o.xMax}" aria-valuenow="${kx}" aria-valuetext="${esc(say(kx))}" xmlns="${SVG_NS}">${parts.join(
      ''
    )}</svg><div class="chart-tooltip" hidden></div><div class="legend">${legend}</div>`;

    // ---------- Interakcja ----------
    const svg = container.querySelector('svg');
    const overlay = svg.querySelector('.overlay');
    const hLine = svg.querySelector('.hover-line');
    const dots = Array.from(svg.querySelectorAll('.hover-dot'));
    const tip = container.querySelector('.chart-tooltip');

    function hide() {
      hLine.setAttribute('visibility', 'hidden');
      dots.forEach((d) => d.setAttribute('visibility', 'hidden'));
      tip.hidden = true;
    }

    function move(evt) {
      const rect = svg.getBoundingClientRect();
      show(evt, rect);
    }

    function show(evt, rect) {
      const vx = ((evt.clientX - rect.left) / rect.width) * W;
      let x = x0 + ((vx - pad.l) / pw) * (x1 - x0);
      x = Math.max(o.xMin || 0, Math.min(o.xMax, x));
      if (o.xInteger) x = Math.round(x);
      const px = sx(x);
      hLine.setAttribute('x1', px);
      hLine.setAttribute('x2', px);
      hLine.setAttribute('visibility', 'visible');
      o.series.forEach((s, i) => {
        const y = valueAt(s.points, x);
        if (y === null) return;
        dots[i].setAttribute('cx', px);
        dots[i].setAttribute('cy', sy(y));
        dots[i].setAttribute('visibility', 'visible');
      });

      const info = o.tooltip(x);
      tip.innerHTML =
        `<div class="tt-title">${esc(info.title)}</div>` +
        info.rows
          .map(
            (r) =>
              `<div class="tt-row"><span>${r.color ? `<i class="dot" style="background:${esc(r.color)}"></i>` : ''}${esc(r.label)}</span><b>${esc(
                r.value
              )}</b></div>`
          )
          .join('');
      tip.hidden = false;
      const cRect = container.getBoundingClientRect();
      const pxScreen = (px / W) * rect.width + (rect.left - cRect.left);
      const tw = tip.offsetWidth;
      let left = pxScreen + 14;
      if (left + tw > cRect.width) left = pxScreen - tw - 14;
      tip.style.left = `${Math.max(0, left)}px`;
      tip.style.top = `${(pad.t / H) * rect.height + 4}px`;
    }

    overlay.addEventListener('pointermove', move);
    overlay.addEventListener('pointerdown', move);
    overlay.addEventListener('pointerleave', hide);
    svg.addEventListener('blur', hide);
    svg.addEventListener('keydown', (e) => {
      const lo = o.xMin || 0;
      const span = o.xMax - lo;
      const unit = o.xInteger ? Math.max(1, Math.round(span / 40)) : span / 40;
      const next = { ArrowRight: kx + unit, ArrowUp: kx + unit, ArrowLeft: kx - unit, ArrowDown: kx - unit, PageUp: kx + 5 * unit, PageDown: kx - 5 * unit, Home: lo, End: o.xMax }[e.key];
      if (e.key === 'Escape') hide();
      if (next === undefined) return;
      e.preventDefault();
      kx = Math.max(lo, Math.min(o.xMax, next));
      svg.setAttribute('aria-valuenow', String(kx));
      svg.setAttribute('aria-valuetext', say(kx));
      const rect = svg.getBoundingClientRect();
      show({ clientX: rect.left + (sx(kx) / W) * rect.width }, rect);
    });
  }

  /** Odczyt koloru ze zmiennej CSS (do legend/kropek). */
  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  BizCalc.charts = { renderStackedBars, renderWaterfall, renderLineChart, niceTicks, valueAt, cssVar };
})(typeof globalThis !== 'undefined' ? globalThis : window);
