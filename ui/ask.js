// Kani's own box for a page that asks something: a line of text (prompt) or a sign-in (a site's own password box).
// What to show arrives in the address as JSON; the answer goes back once, then the box closes.
const q = JSON.parse(decodeURIComponent(location.hash.slice(1) || '%7B%7D'));
const $ = (s) => document.querySelector(s);
for (const k of ['a', 'b', 'c']) if (q.look && q.look[k]) document.documentElement.style.setProperty('--' + k, q.look[k]);
// Clear: the window is Windows' glass and the box a wash of the look over it, as the menus are
if (q.glass) {
  const six = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  document.documentElement.classList.add('glass');
  document.documentElement.style.setProperty('--wash', (q.look && six(q.look.a) && six(q.look.b) ? washFor(q.look.a, q.look.b) : 86) + '%');
}
if (q.card) document.body.classList.add('card');
// what a site asks leave for, drawn in the look's own colours
const GLYPHS = {
  geolocation: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
  camera: '<path d="M3.5 8.5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2z"/><path d="M15.5 10.5l5-2.5v8l-5-2.5"/>',
  microphone: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  notifications: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  'clipboard-read': '<rect x="5.5" y="4.5" width="13" height="16" rx="2"/><path d="M9 4.5v-1h6v1M9 10h6M9 14h4"/>',
};
$('.who').textContent = q.who || '';
$('.msg').textContent = q.msg || '';
const inputs = (q.fields || []).map((f) => {
  const i = document.createElement('input');
  i.type = f.secret ? 'password' : 'text';
  i.value = f.value || '';
  i.placeholder = f.label || '';
  i.setAttribute('aria-label', f.label || 'Answer');
  i.spellcheck = false;
  $('.fields').append(i);
  return i;
});
$('.yes').textContent = q.yes || 'OK';
$('.no').textContent = q.no || 'Cancel';
// an app being opened shows its own icon; a box with a tick to remember the answer sends { ok, check }
if (q.icon) ($('.icon').src = q.icon), ($('.icon').hidden = false), document.body.classList.add('iconed');
if (Object.hasOwn(GLYPHS, q.glyph)) {
  $('.glyph').innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + GLYPHS[q.glyph] + '</svg>';
  $('.glyph').hidden = false;
  document.body.classList.add('iconed');
}
if (q.title) document.body.classList.add('titled');
if (q.check) ($('.check').hidden = false), ($('.check span').textContent = q.check), ($('.check input').checked = !!q.checked);
let sent = false;
const done = (v) => {
  if (sent) return;
  sent = true;
  window.ask.done(v);
};
$('#f').addEventListener('submit', (e) => {
  e.preventDefault();
  if (q.check) return done({ ok: true, check: $('.check input').checked });
  done(inputs.length > 1 ? inputs.map((i) => i.value) : inputs.length ? inputs[0].value : true);
});
// a box with a tick says no with the tick too (Block, kept for the site); Esc or letting it go is only a no
$('.no').addEventListener('click', () => done(q.check ? { ok: false, check: $('.check input').checked } : null));
addEventListener('keydown', (e) => e.key === 'Escape' && done(null));
const r = $('#f').getBoundingClientRect();
window.ask.size(Math.ceil(r.width), Math.ceil(r.height));
(inputs[0] || $(q.focus === 'no' ? '.no' : '.yes')).focus();
if (inputs[0]) inputs[0].select();
