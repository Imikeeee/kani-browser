// Autofill: the addresses you chose to save, kept in one file encrypted by Windows (the same lock as Kani's mail
// passwords), so another user of this PC, or a copy of the file, can't read them.
const { app, safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');

const FILE = () => path.join(app.getPath('userData'), 'autofill.bin');
const FIELDS = ['given', 'family', 'org', 'street', 'line2', 'city', 'state', 'zip', 'country', 'email', 'tel'];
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
const key = (a) => [a.street, a.zip || a.city].join('|').toLowerCase().replace(/\s+/g, ' ');

const list = () => load().addresses.slice().sort((a, b) => (b.used || 0) - (a.used || 0));
// One line that says which address it is: name, street, city.
const label = (a) => [[a.given, a.family].filter(Boolean).join(' '), a.street, a.city].filter(Boolean).join(', ');
// An address already saved (same street and postcode) is the same one: new details fill its gaps.
function known(a) {
  return load().addresses.find((x) => key(x) === key(a));
}
function add(a) {
  const c = clean(a);
  if (!c.street) return null;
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

module.exports = { list, label, add, used, remove, isNew, clean };
