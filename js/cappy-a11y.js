/* cappy-a11y v1 – fragmenty ze wzorca WCAG dla aplikacji CappySoft (kopia lokalna) */

// cappy-a11y v1 – announce (dostosowane: gdy otwarte jest okno, komunikat trafia do środka, bo reszta strony jest wtedy wyłączona)
const A11Y_LIVE = {};
function announce(text, urgent = false) {
  const id = urgent ? 'a11y-alert' : 'a11y-polite';
  const el = A11Y_LIVE[id] = A11Y_LIVE[id] || document.getElementById(id);
  if (!el) return;
  setTimeout(() => {
    const host = document.querySelector('dialog[open]') || document.body;
    if (el.parentNode !== host) host.append(el);
    el.textContent = '';
    // krótka przerwa, żeby czytnik ogłosił ten sam tekst ponownie
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.textContent = text; }, 50);
  }, 0);
}

// cappy-a11y v1 – keepFocus (dodatek tej aplikacji): ekran jest budowany od nowa po każdej zmianie, więc fokus klawiatury
// wraca na to samo miejsce. Po kliknięciu myszą nic się nie zmienia.
function keepFocus(root, draw, fallback) {
  const a = document.activeElement, path = [];
  const kb = a && a !== root && root.contains(a) && a.matches(':focus-visible');
  if (kb) for (let e = a; e !== root; e = e.parentNode) path.unshift([...e.parentNode.children].indexOf(e));
  draw();
  if (!kb || (document.activeElement !== root && root.contains(document.activeElement))) return;
  let e = root;
  for (const i of path) e = e && e.children[Math.min(i, e.children.length - 1)];
  if (!e || e.tagName !== a.tagName || e.disabled) e = fallback && fallback();
  if (e) e.focus({ preventScroll: true });
}
