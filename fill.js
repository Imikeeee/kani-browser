// Autofill: the addresses you chose to save, kept in one file encrypted by Windows (the same lock as Kani's mail
// passwords), so another user of this PC, or a copy of the file, can't read them.
const { app, safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');

const FILE = () => path.join(app.getPath('userData'), 'autofill.bin');
const FIELDS = ['given', 'family', 'org', 'street', 'line2', 'city', 'state', 'zip', 'country', 'email', 'tel', 'url'];
let data = null;

function load() {
  if (data) return data;
  data = { addresses: [] };
  try {
    const buf = fs.readFileSync(FILE());
    data = JSON.parse(safeStorage.decryptString(buf));
    if (!Array.isArray(data.addresses)) data.addresses = [];
  } catch {}
  return data;
}
function save() {
  if (!safeStorage.isEncryptionAvailable()) return false;
  fs.writeFileSync(FILE(), safeStorage.encryptString(JSON.stringify(data)));
  return true;
}
const clean = (a) => Object.fromEntries(FIELDS.filter((k) => a && typeof a[k] === 'string' && a[k].trim()).map((k) => [k, a[k].trim().slice(0, 200)]));
const key = (a) => [a.email || '', a.street || '', a.zip || a.city || ''].join('|').toLowerCase().replace(/\s+/g, ' ');

const list = () => load().addresses.slice().sort((a, b) => (b.used || 0) - (a.used || 0));
// One line that says which identity/address it is: name, email, street, city.
const label = (a) => {
  const name = [a.given, a.family].filter(Boolean).join(' ');
  const loc = [a.street, a.city].filter(Boolean).join(', ');
  return [name, a.email, loc].filter(Boolean).join(' · ');
};
// An identity already saved (same email + street/postcode) is the same one: new details fill its gaps.
function known(a) {
  return load().addresses.find((x) => key(x) === key(a));
}
function add(a) {
  const c = clean(a);
  if (!c.street && !c.email) return null;
  const was = known(c);
  if (was) Object.assign(was, c);
  else load().addresses.push({ id: Date.now().toString(36), ...c, used: Date.now() });
  return save() ? was || c : null;
}
function used(id) {
  const a = load().addresses.find((x) => x.id === id);
  if (a) (a.used = Date.now()), save();
  return a;
}
function remove(id) {
  load().addresses = load().addresses.filter((x) => x.id !== id);
  save();
}
// Whether saving this one would add anything: a new address, or details the saved one lacks.
function isNew(a) {
  const c = clean(a);
  const was = known(c);
  return !was || Object.keys(c).some((k) => !was[k]);
}

// Cards: number, name and expiry. The security code is never kept (as in Chrome); the page asks you for it.
const luhn = (n) => {
  let sum = 0;
  for (let i = 0; i < n.length; i++) {
    let d = +n[n.length - 1 - i];
    if (i % 2) (d *= 2), d > 9 && (d -= 9);
    sum += d;
  }
  return n.length >= 12 && sum % 10 === 0;
};
const brand = (n) => (/^4/.test(n) ? 'Visa' : /^(5[1-5]|2[2-7])/.test(n) ? 'Mastercard' : /^3[47]/.test(n) ? 'Amex' : /^6(011|5)/.test(n) ? 'Discover' : 'Card');
function cleanCard(c) {
  const number = String((c && c.number) || '').replace(/\D/g, '');
  if (!luhn(number)) return null;
  let month = String((c && c.month) || '').replace(/\D/g, '').slice(-2).padStart(2, '0');
  let year = String((c && c.year) || '').replace(/\D/g, '');
  if (year.length === 2) year = '20' + year;
  if (!(+month >= 1 && +month <= 12) || year.length !== 4) month = year = '';
  return { number, month, year, name: String((c && c.name) || '').trim().slice(0, 80) };
}
const cards = () => (load().cards || (data.cards = [])).slice().sort((a, b) => (b.used || 0) - (a.used || 0));
const cardLabel = (c) => `${brand(c.number)} •••• ${c.number.slice(-4)}` + (c.month ? `, ${c.month}/${c.year.slice(-2)}` : '') + (c.name ? `, ${c.name}` : '');
const cardKnown = (c) => (load().cards || []).find((x) => x.number === c.number);
function cardIsNew(c) {
  const k = cleanCard(c);
  const was = k && cardKnown(k);
  return !!k && (!was || (k.month && (k.month !== was.month || k.year !== was.year)) || (k.name && !was.name));
}
function addCard(c) {
  const k = cleanCard(c);
  if (!k) return null;
  load().cards = load().cards || [];
  const was = cardKnown(k);
  if (was) for (const f of ['month', 'year', 'name']) k[f] && (was[f] = k[f]);
  else data.cards.push({ id: 'c' + Date.now().toString(36), ...k, used: Date.now() });
  return save() ? was || k : null;
}
function usedCard(id) {
  const c = (load().cards || []).find((x) => x.id === id);
  if (c) (c.used = Date.now()), save();
  return c;
}
function removeCard(id) {
  load().cards = (load().cards || []).filter((x) => x.id !== id);
  save();
}

module.exports = { list, label, add, used, remove, isNew, clean, cards, cardLabel, cardIsNew, addCard, usedCard, removeCard, cleanCard };
