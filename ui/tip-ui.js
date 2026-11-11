// Called by the main process: puts the words and colours in, and says how big the hint came out.
const safe = (v) => (typeof v === 'string' && v.length < 240 && /^[#a-z0-9 ().,%+*\-]+$/i.test(v) ? v : null);
function set(o) {
  const t = document.getElementById('t');
  if (o.look) for (const k of ['a', 'b']) if (safe(o.look[k])) document.documentElement.style.setProperty('--' + k, o.look[k]);
  t.textContent = o.text;
  const r = t.getBoundingClientRect();
  return { w: r.width, h: r.height };
}
