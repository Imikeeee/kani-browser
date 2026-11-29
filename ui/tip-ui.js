// Called by the main process: puts the words, optional tab preview image, and colours in, and says how big the hint came out.
const safe = (v) => (typeof v === 'string' && v.length < 240 && /^[#a-z0-9 ().,%+*\/\-]+$/i.test(v) ? v : null);
function set(o) {
  const t = document.getElementById('t');
  const txt = document.getElementById('txt');
  const img = document.getElementById('img');
  if (o.look) for (const k of ['a', 'b']) if (safe(o.look[k])) document.documentElement.style.setProperty('--' + k, o.look[k]);
  txt.textContent = o.text || '';
  if (o.img && typeof o.img === 'string' && o.img.startsWith('data:image/')) {
    img.src = o.img;
    img.hidden = false;
  } else {
    img.hidden = true;
    img.removeAttribute('src');
  }
  const r = t.getBoundingClientRect();
  return { w: r.width, h: r.height };
}
