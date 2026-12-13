// Toast popups and the capped harbor feed log.
export function toast(el, text, kind = '') {
  if (!el) return;
  const d = document.createElement('span');
  d.className = 'toast' + (kind ? ' ' + kind : '');
  d.textContent = text;
  el.appendChild(d);
  while (el.children.length > 3) el.removeChild(el.firstChild);
  setTimeout(() => { d.style.opacity = '0'; d.style.transition = 'opacity .4s'; }, 2600);
  setTimeout(() => d.remove(), 3100);
}
export function feedLog(el, text) {
  if (!el) return;
  const d = document.createElement('div');
  d.textContent = text;
  el.appendChild(d);
  while (el.children.length > 5) el.removeChild(el.firstChild);
  [...el.children].forEach((c, i, a) => { c.style.opacity = String(0.45 + 0.55 * (i + 1) / a.length); });
}
