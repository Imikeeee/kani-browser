// The link preview card's own page. Only the × needs a hand: it asks main to close the card. The frame has no
// Node and no page scripts of its own, so this preload is the whole of its behaviour.
const { ipcRenderer } = require('electron');
const wire = () => {
  const x = document.getElementById('peek-close');
  if (!x) return;
  x.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    ipcRenderer.send('peek:close');
  });
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire, { once: true });
else wire();
