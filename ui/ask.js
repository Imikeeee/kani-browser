// Kani's own box for a page that asks something: a line of text (prompt) or a sign-in (a site's own password box).
// What to show arrives in the address as JSON; the answer goes back once, then the box closes.
const q = JSON.parse(decodeURIComponent(location.hash.slice(1) || '%7B%7D'));
const $ = (s) => document.querySelector(s);
for (const k of ['a', 'b', 'c']) if (q.look && q.look[k]) document.documentElement.style.setProperty('--' + k, q.look[k]);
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
let sent = false;
const done = (v) => {
  if (sent) return;
  sent = true;
  window.ask.done(v);
};
$('#f').addEventListener('submit', (e) => {
  e.preventDefault();
  done(inputs.length > 1 ? inputs.map((i) => i.value) : inputs.length ? inputs[0].value : true);
});
$('.no').addEventListener('click', () => done(null));
addEventListener('keydown', (e) => e.key === 'Escape' && done(null));
const r = $('#f').getBoundingClientRect();
window.ask.size(Math.ceil(r.width), Math.ceil(r.height));
(inputs[0] || $('.yes')).focus();
if (inputs[0]) inputs[0].select();
