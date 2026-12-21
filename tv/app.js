'use strict';
const config = window.screenConfig;
const room = config.room || (location.search === '?living' ? 'living' : 'family');
const endpoint = config.base + '/tv/' + room;
const $ = selector => document.querySelector(selector);
const card = $('main'), info = $('aside'), canvas = $('canvas');
let current = null, noteId = null, painted = null, pending = null, status = '';
let cardTimer, infoTimer, pollTimer, cursor = 0, selecting = false;
const queue = [];
let busy = false, received = false;

async function request(command, file) {
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 6000);
  const headers = {Authorization:'Bearer ' + config.key};
  const options = {headers, signal:abort.signal};
  if (command) {
    options.method = 'POST';
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(command);
  }
  try {
    const result = await fetch(endpoint + (file ? '/' + file : ''), options);
    if (!result.ok) throw Error('Bridge returned ' + result.status);
    return await (file ? result.blob() : result.json());
  } finally { clearTimeout(timeout); }
}

const renderers = {
  print: async key => paint(Number(key.slice(6))),
  photo: async key => {
    const blob = await request(null, key);
    const url = URL.createObjectURL(blob);
    try {
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve; image.onerror = reject; image.src = url;
      });
      if (current.item !== key) return;
      const scale = Math.min(canvas.width/image.width, canvas.height/image.height);
      const w = scale*image.width, h = scale*image.height;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#e3d8c1'; ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
    } finally { URL.revokeObjectURL(url); }
  }
};
async function artwork(key) {
  if (pending || painted === key) return;
  pending = key;
  try {
    await renderers[key.startsWith('print:') ? 'print' : 'photo'](key);
    if (current.item === key) painted = key;
  } catch (error) {
    status = 'Image unavailable';
    showInfo();
  } finally { pending = null; }
}
function clearCard() {
  clearTimeout(cardTimer);
  received = false;
  card.className = '';
  noteId = null;
  card.hidden = true;
}
function showInfo() {
  clearTimeout(infoTimer);
  if (selecting) {
    $('h1').textContent = current.collections[cursor];
    $('#keys').textContent = '↑ ↓  Browse collections     ·     OK  Choose     ·     Back  Cancel';
    $('#diagnostics').textContent = (cursor+1)+' of '+current.collections.length;
  } else {
    const print = current && current.item.startsWith('print:') && prints[current.index];
    $('h1').textContent = print ? print[0] : current ? current.label || current.collection : 'Afterglow';
    $('#keys').textContent = '← →  Artwork     ·     ↑ ↓  Collections     ·     OK  '+(current && current.paused ? 'Resume' : 'Pause');
    const position = current ? (current.index+1)+' of '+current.count : '';
    $('#diagnostics').textContent = status === 'Connected'
      ? (current ? current.collection+'   ·   ' : '') + position + (current && current.paused ? '   ·   Paused' : '') : status;
  }
  info.hidden = false;
  infoTimer = setTimeout(() => { info.hidden = true; selecting = false; }, selecting ? 15000 : 4500);
}
function update(view, command) {
  if (selecting && current && current.collections[cursor] !== view.collections[cursor]) {
    selecting = false; info.hidden = true;
  }
  current = view;
  artwork(view.item);
  if (!view.note || view.note.ms <= 0) {
    if (command.action === 'ack' && view.acknowledged === noteId && noteId === command.id) {
      received = true;
      card.className = 'received';
      $('footer span:last-child').textContent = 'Marked as seen';
      clearTimeout(cardTimer);
      cardTimer = setTimeout(clearCard, 1150);
    } else if (!received) clearCard();
  }
  else {
    if (noteId !== view.note.id) {
      clearCard();
      selecting = false; info.hidden = true;
      // A tiny postage stamp cut from the picture on the wall.
      $('.stamp canvas').getContext('2d').drawImage(canvas,880,130,760,900,0,0,152,180);
      $('footer span:last-child').textContent = 'OK to mark as seen';
      $('p').textContent = view.note.text;
      $('#to').textContent = 'To the '+room+' room';
      card.hidden = false;
      noteId = view.note.id;
    }
    clearTimeout(cardTimer);
    cardTimer = setTimeout(clearCard, view.note.ms);
  }
}
function report() {
  return {action:'report', visible:!document.hidden,
          showing:noteId || (painted && painted === current.item ? 'art' : null)};
}
async function sync(action) {
  if (action) queue.push(action);
  if (busy) return;
  busy = true;
  clearTimeout(pollTimer);
  try {
    const command = queue.shift() || report();
    const view = await request(command);
    status = 'Connected';
    if (!document.hidden) {
      update(view, command);
      if (['next','previous','select','pause','resume'].includes(command.action) && !noteId) showInfo();
    }
  } catch (error) {
    if (status !== 'Waiting for bridge') {status = 'Waiting for bridge'; showInfo();}
  } finally {
    busy = false;
    if (!document.hidden) pollTimer = setTimeout(() => sync(), queue.length ? 0 : 1500);
  }
}
document.addEventListener('keydown', event => {
  const k = event.keyCode;
  if (![13,27,37,38,39,40,10009].includes(k) || event.repeat) return;
  event.preventDefault();
  if (k === 10009 || k === 27) {
    if (!info.hidden) {info.hidden = true; selecting = false;}
    else if (window.tizen) window.tizen.application.getCurrentApplication().exit();
    return;
  }
  if (noteId) {
    if (k === 13 && !received) sync({action:'ack',id:noteId});
    return;
  }
  if (!current) return showInfo();
  if (k === 38 || k === 40) {
    const list = current.collections;
    if (!selecting) cursor = list.indexOf(current.collection);
    else cursor = (cursor + (k === 38 ? -1 : 1) + list.length) % list.length;
    selecting = true; showInfo();
  } else if (k === 13 && selecting) {
    selecting = false;
    sync({action:'select',collection:current.collections[cursor]});
  } else if (k === 13 && !info.hidden) sync({action:current.paused ? 'resume' : 'pause'});
  else if (k === 13) showInfo();
  else if (!selecting) sync({action:k === 37 ? 'previous':'next'});
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearTimeout(pollTimer); clearCard();
    request(report()).catch(() => {});
  } else sync();
});
paint(0);
sync();
