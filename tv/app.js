'use strict';
const config = window.screenConfig;
const room = config.room || (location.search === '?living' ? 'living' : 'family');
const endpoint = config.base + '/tv/' + room;
const $ = selector => document.querySelector(selector);
const card = $('main'), info = $('aside'), canvas = $('canvas'), drawer = $('nav');
let current = null, noteId = null, painted = null, pending = null, status = '';
let cardTimer, infoTimer, pollTimer, pickTimer, cursor = 0, selecting = false;
// choosing: collection sent to the bridge and not yet confirmed. dismissed: postcard put away with Back.
let confirmed = null, choosing = null, dismissed = null, tack = false;
// epoch changes on every hide or resume so replies from an earlier life are dropped.
let photoFlight = null, flight = null, epoch = 0, misses = 0;
let failed = null, failures = 0, retryAt = 0;
const queue = [];
let busy = false, received = false;

async function request(command, file, tracked) {
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), file ? 20000 : 6000);
  const headers = {Authorization:'Bearer ' + config.key};
  const options = {headers, signal:abort.signal};
  if (tracked) flight = abort;
  if (file) photoFlight = abort;
  if (command) {
    options.method = 'POST';
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(command);
  }
  try {
    const result = await fetch(endpoint + (file ? '/' + file : ''), options);
    if (!result.ok) {
      const error = Error('Bridge returned ' + result.status);
      error.refused = result.status;
      throw error;
    }
    return await (file ? result.blob() : result.json());
  } finally {
    clearTimeout(timeout);
    if (photoFlight === abort) photoFlight = null;
    if (flight === abort) flight = null;
  }
}

// Centered windows in the bundled 4K mats, in original file pixels (ART.md).
// Key by title so sorting, adding a folder or skipping a work cannot shift crops.
const windows = new Map([
  ["Claude Monet — Stacks of Wheat (End of Summer)", [3000, 1773]],
  ["Claude Monet — Stacks of Wheat (End of Day, Autumn)", [2948, 1920]],
  ["Claude Monet — Stack of Wheat (Snow Effect, Overcast Day)", [2736, 1920]],
  ["Claude Monet — Stacks of Wheat (Sunset, Snow Effect)", [2972, 1920]],
  ["Claude Monet — Stack of Wheat (Thaw, Sunset)", [2759, 1920]],
  ["Vincent van Gogh — Wheatfield with Crows", [3508, 1669]],
  ["Vincent van Gogh — Wheat Field with Cypresses", [2412, 1920]],
  ["Vincent van Gogh — The Poet's Garden", [2435, 1920]],
  ["Vincent van Gogh — The Bedroom", [2453, 1920]],
  ["Wassily Kandinsky — Yellow–Red–Blue", [3009, 1920]],
  ["Wassily Kandinsky — Landscape with Two Poplars", [2437, 1920]],
  ["Marsden Hartley — Movement No. 10", [2406, 1920]],
  ["Franz Marc — The Bull", [2883, 1920]],
  ["Marsden Hartley — Landscape No. 3, Cash Entry Mines, New Mexico", [2471, 1920]],
  ["Piet Mondrian — Farm near Duivendrecht", [2417, 1920]]
]);
const framingKey = 'afterglow.frame.' + room;
let fill = room === 'living';
try {
  const saved = window.localStorage.getItem(framingKey);
  if (saved === 'fill' || saved === 'frame') fill = saved === 'fill';
} catch (_) { /* Storage may be unavailable on a TV. */ }
let draftFill = fill;

function pictureWindow(image, label, full) {
  const {width, height} = image;
  if (!full) return [0,0,width,height];
  const mat = width === 3840 && height === 2160 && windows.get(label);
  const [artWidth,artHeight] = mat || [width,height];
  // Inset a few pixels at the mat seam to avoid a bright edge from JPEG bleed.
  const scale = Math.min((artWidth-(mat?8:0))/canvas.width, (artHeight-(mat?8:0))/canvas.height);
  const w = canvas.width*scale, h = canvas.height*scale;
  return [(width-w)/2,(height-h)/2,w,h];
}

// A photograph contains pigment as well as relief. Look for narrow peaks with
// similar neighbours on BOTH sides. Reject broad edges and large hue changes.
function ridge(data, i, offset) {
  const a=i-offset, b=i+offset;
  const r=data[i]*2-data[a]-data[b];
  const g=data[i+1]*2-data[a+1]-data[b+1];
  const blue=data[i+2]*2-data[a+2]-data[b+2];
  const peak=(r+2*g+blue)/8;
  if (peak<5 || peak>70) return 0;
  const edge=Math.max(Math.abs(data[a]-data[b]),Math.abs(data[a+1]-data[b+1]),Math.abs(data[a+2]-data[b+2]));
  const hue=Math.max(r,g,blue)-Math.min(r,g,blue);
  return Math.max(0,Math.min(1,(peak-5)/23,(70-peak)/24,1-edge/48,1-hue/56));
}

let reliefKey=null, reliefTimer, texture=0;
// Scale the shared slider for each reproduction. A missing entry means lamp only.
// Match both collection and full label so a personal folder cannot inherit a treatment.
const impasto = new Map([
  ['Water and Weather',new Map([
    ["Claude Monet — The Seine at Giverny", 0.55],
    ["Auguste Renoir — Regatta at Argenteuil", 0.55],
    ["Claude Monet — Banks of the Seine, Vétheuil", 0.85],
    ["Gustave Caillebotte — Skiffs", 0.75],
    ["Claude Monet — The Bridge at Argenteuil", 0.75],
    ["Georges Seurat — Seascape at Port-en-Bessin, Normandy", 0.65],
    ["Eugène Boudin — Low Tide at Scheveningen", 0.65],
    ["Camille Pissarro — The Louvre, Afternoon, Rainy Weather", 0.5],
    ["Camille Pissarro — Charing Cross Bridge, London", 0.5],
  ])],
  ["Color and form", new Map([
    ["Marsden Hartley — The Last of New England—The Beginning of New Mexico", 0.8],
    ["Arthur Wesley Dow — Boats at Rest", 0.7],
    ["Marsden Hartley — Still Life No. 3", 0.6],
    ["Paul Cézanne — The Bay of Marseille, Seen from L'Estaque", 0.7],
  ])],
  ["Color in concert", new Map([
    ["Wassily Kandinsky — Painting with Troika", 0.75],
    ["Wassily Kandinsky — Houses at Murnau", 0.85],
    ["Wassily Kandinsky — Composition VII", 0.65],
  ])],
  ["Modern masters", new Map([
    ["Wassily Kandinsky — Landscape with Two Poplars", 0.55],
    ["Marsden Hartley — Movement No. 10", 0.7],
    ["Piet Mondrian — Farm near Duivendrecht", 0.9],
  ])],
  ["Monet • Haystacks", new Map([
    ["Claude Monet — Stacks of Wheat (End of Summer)", 0.95],
    ["Claude Monet — Stacks of Wheat (End of Day, Autumn)", 0.45],
    ["Claude Monet — Stack of Wheat (Snow Effect, Overcast Day)", 0.65],
    ["Claude Monet — Stacks of Wheat (Sunset, Snow Effect)", 0.95],
    ["Claude Monet — Stack of Wheat (Thaw, Sunset)", 0.85],
  ])],
  ["Monet • Water and light", new Map([
    ["Claude Monet — Water Lily Pond", 0.8],
    ["Claude Monet — The Beach at Sainte-Adresse", 0.85],
    ["Claude Monet — Boats on the Beach at Étretat", 1],
    ["Claude Monet — The Petite Creuse River", 0.85],
  ])],
  ["Paris to the coast", new Map([
    ["Camille Pissarro — The Place du Havre, Paris", 0.95],
    ["Childe Hassam — The Little Pond, Appledore", 0.85],
    ["Pierre-Auguste Renoir — Seascape", 0.65],
  ])],
  ["Salt air", new Map([
    ["Winslow Homer — The Herring Net", 0.5],
  ])],
  ["Sunday by the river", new Map([
    ["Paul Signac — Les Andelys, Côte d'Aval", 0.6],
    ["Alfred Sisley — The Seine at Port-Marly, Piles of Sand", 0.8],
    ["Alfred Sisley — Watering Place at Marly", 1],
    ["Georges Seurat — Final Study for ‘Bathers at Asnières’", 0.85],
    ["Vincent van Gogh — Fishing in Spring, the Pont de Clichy", 0.95],
  ])],
  ["Van Gogh", new Map([
    ["Vincent van Gogh — Wheatfield with Crows", 1],
    ["Vincent van Gogh — Wheat Field with Cypresses", 1],
    ["Vincent van Gogh — The Poet's Garden", 1],
    ["Vincent van Gogh — The Bedroom", 0.85],
  ])],
]);
function reliefStrength(view) {
  const group = impasto.get(view.collection);
  return group && view.label && group.get(view.label.normalize('NFC')) || 0;
}
// One source position, beam width and color for both the wash and the paint.
let optics = {x:.5, size:1, color:[255,218,152]}, opticsKey='';
function aim(levels) {
  const {direction=100, warmth=100, spread=100}=levels;
  const key=[direction,warmth,spread].join('/');
  if (opticsKey===key) return;
  opticsKey=key;
  const x=.5+(direction-100)*.0038, size=.52+spread*.0048;
  const stops=[[194,222,255],[255,218,152],[255,158,74]];
  const a=warmth<100?0:1, t=warmth/100-a;
  const color=stops[a].map((v,i)=>Math.round(v*(1-t)+stops[a+1][i]*t));
  optics={x,size,color};
  const beam='radial-gradient(ellipse '+(63*size)+'% 97% at '+(x*100)+'% -8%,rgba('+color+',.13),rgba('+color+',.045) 52%,transparent 84%),'+
    'radial-gradient(ellipse '+(76*size)+'% 108% at '+(x*100)+'% 8%,transparent 18%,rgba(23,13,7,.06) 56%,rgba(10,7,5,.24) 90%,rgba(6,4,3,.36) 115%)';
  $('#lamp').style.background=$('#boost').style.background=beam;
  clearRelief();
}
let paintBounds = null;
function clearRelief() {
  clearTimeout(reliefTimer);
  reliefKey=null;
  $('#relief').hidden=true;
}
function illuminate() {
  const gain = current && reliefStrength(current);
  if (!lamp || !texture || !painted || document.hidden || !gain || current.item!==painted || !paintBounds) {
    clearRelief();
    return;
  }
  if (reliefKey===painted) return;
  clearRelief();
  reliefKey=painted;
  const layer=$('#relief'), w=canvas.width, h=canvas.height;
  const row=w*4, source=optics.x*w;
  const glint=optics.color.map(v=>Math.round((255+v)/2));
  const beam=new Float32Array(w);
  for(let x=0;x<w;x++) beam[x]=Math.max(.04,1-.55*Math.pow(2*(x-source)/(w*optics.size),2));
  const [left,top,right,bottom]=paintBounds;
  let y=top;
  // Carry shadows across strip boundaries without leaving a line every 48 rows.
  const carry=new Uint8ClampedArray(row);
  // Work only on a new hanging, in small strips to keep remote input responsive.
  function strip() {
    if (document.hidden || reliefKey!==painted || !lamp) return;
    try {
      const count=Math.min(48,bottom-y), ctx=layer.getContext('2d');
      // Clear the old footprint too when the next painting has a wider mat.
      if(y===top) ctx.clearRect(0,0,w,h);
      const pixels=canvas.getContext('2d').getImageData(0,y-3,w,count+6).data;
      const out=ctx.createImageData(w,count), d=out.data;
      d.set(carry);
      carry.fill(0);
      for (let j=0;j<count;j++) {
        const height=1-.60*(y+j)/h;
        for(let x=left;x<right;x++) {
          const i=(j+3)*row+x*4, k=i-3*row;
          const dx=Math.abs(x-source)<w*.12 ? 0 : x<source ? -1 : 1;
          const direction=row+dx*4;
          const strength=Math.max(ridge(pixels,i,row*2),.8*ridge(pixels,i,direction*2));
          if (!strength) continue;
          const shine=gain*strength*height*beam[x];
          // A warm glint on the upper lip, a much softer shadow just below.
          d[k]=glint[0]; d[k+1]=glint[1]; d[k+2]=glint[2]; d[k+3]=204*shine;
          if(x+dx<left || x+dx>=right || y+j+1>=bottom) continue;
          if(j+1<count) d[k+direction+3]=84*shine;
          else carry[(x+dx)*4+3]=84*shine;
        }
      }
      ctx.putImageData(out,0,y);
      y+=count;
      if(y<bottom) reliefTimer=setTimeout(strip,8);
      else layer.hidden=false;
    } catch (_) { layer.hidden=true; } // Low-memory TVs keep the broad lamp.
  }
  reliefTimer=setTimeout(strip,0);
}

const renderers = {
  print: async key => paint(Number(key.slice(6))),
  photo: async (key, born) => {
    const blob = await request(null, key);
    const url = URL.createObjectURL(blob);
    try {
      const image = new Image();
      await new Promise((resolve, reject) => {
        const slow = setTimeout(() => reject(Error('Image took too long')), 10000);
        image.onload = () => { clearTimeout(slow); resolve(); };
        image.onerror = () => { clearTimeout(slow); reject(Error('Image could not be read')); };
        image.src = url;
      });
      if (document.hidden || born !== epoch || !current || current.item !== key) return;
      if (!image.width || !image.height) throw Error('Empty image');
      const [x,y,sw,sh] = pictureWindow(image,current.label,fill);
      const scale = Math.min(canvas.width/sw, canvas.height/sh);
      const w = scale*sw, h = scale*sh;
      const ctx = canvas.getContext('2d');
      // Keep the ridge samples and shadows inside the actual paint in either frame mode.
      const mat = !fill && image.width===3840 && image.height===2160 && windows.get(current.label);
      const dx = Math.ceil((canvas.width-(mat ? mat[0]*scale : w))/2)+4;
      const dy = Math.ceil((canvas.height-(mat ? mat[1]*scale : h))/2)+4;
      paintBounds = [dx,dy,canvas.width-dx,canvas.height-dy];
      ctx.fillStyle = '#e3d8c1'; ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,x,y,sw,sh,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
    } finally { URL.revokeObjectURL(url); }
  }
};
// The bundled JPEG is a permanent still for older clients. On this TV
// the same scene follows local time, with no continuous animation.
let lastMinute = null, lastFrame = '', drawMs=null, drawSlice=null;
function monthly(view){
  return view.collection==='Painted hours' && view.index===3 && view.label==='The monthly canvas';
}
const useStill=new Set();
function livingPrint(view) {
  if (useStill.has(view.item)) return false;
  if (monthly(view)) return typeof drawMonth==='function';
  if (view.collection==='Painted hours') return typeof drawWeather==='function' && weatherTitles[view.index]===view.label;
  return view.collection==='Tidelands' && typeof drawTidelands==='function' &&
    tidalTitles[view.index]===view.label;
}
async function hangTide(view,born) {
  const now=new Date(), minute=config.previewMinute ?? (now.getHours()*60+now.getMinutes());
  const date=view.edition || view.previewDate || [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
  const frame=monthly(view)?date+(view.sails?.length?' / '+view.sails.join(','):''):JSON.stringify([date,minute,view.weather]);
  if (painted===view.item && (view.paused || lastFrame===frame)) return true;
  const ctx=canvas.getContext('2d');
  ctx.save();
  try {
    const start=Date.now();
    let longest=0,turn=start;
    if(monthly(view))drawMonth(canvas,date,view.sails);
    else if(view.collection==='Painted hours'){
      const season=almanac(date,minute,view.weather);
      if(typeof document.createElement==='function'){
        const page=document.createElement('canvas');
        page.width=1920;page.height=1080;
        page.getContext('2d',{willReadFrequently:true});
        try{
          const layers=weatherLayers(page,view.index,minute,season);
          turn=Date.now();
          while(!layers.next().done){
            if(Date.now()-turn<14)continue;
            longest=Math.max(longest,Date.now()-turn);
            await new Promise(resolve=>setTimeout(resolve,4));
            if(born!==epoch || document.hidden || current.item!==view.item ||
                (painted===view.item && (current.paused || noteId || selecting)))return null;
            turn=Date.now();
          }
          ctx.drawImage(page,0,0);
        }finally{page.width=page.height=0}
      }else drawWeather(canvas,view.index,minute,season);
    }else drawTidelands(canvas,view.index,minute);
    drawSlice=Math.max(longest,Date.now()-turn);
    drawMs=Date.now()-start;
    lastFrame=frame;
    lastMinute=minute;
    return true;
  } catch (_) {
    // Recover with the JPEG without turning a local draw failure into a
    // network error or retrying the renderer every poll.
    useStill.add(view.item);
    painted=null;
    return false;
  } finally { ctx.restore(); }
}
async function artwork(key) {
  if (pending) return;
  if (painted === key && (!livingPrint(current) || selecting || noteId)) return;
  // A picture that would not load stays off the wall for a while. The last one keeps hanging.
  if (failed === key && Date.now() < retryAt) return;
  const born = epoch;
  pending = key;
  try {
    const rendered=livingPrint(current) && await hangTide(current,born);
    if(rendered===null)return;
    if (!rendered) {
      await renderers[key.startsWith('print:') ? 'print' : 'photo'](key, born);
    }
    if (born !== epoch || document.hidden) return;
    if (current && current.item === key) { painted = key; illuminate(); }
    if (confirmed === key) hung(current);
    if (failed === key) { failed = null; failures = 0; }
  } catch (error) {
    if (born !== epoch || document.hidden || current.item !== key) return;
    failures = failed === key ? failures + 1 : 1;
    failed = key;
    retryAt = Date.now() + Math.min(60000, 5000 * Math.pow(3, failures - 1));
    if (confirmed === key) { closePicker(); showInfo(); }
    else if (!info.hidden) showInfo();
  } finally {
    pending = null;
    if (!document.hidden && current && current.item !== key) artwork(current.item);
  }
}
function clearCard() {
  clearTimeout(cardTimer);
  received = false;
  card.className = '';
  noteId = null;
  card.hidden = true;
}
let menu=null;
function wallMenu(step){
  if(!current || painted!==current.item)return hideInfo();
  const options=[
    [current.kept?'Release artwork':'Keep on wall','keep',!current.kept],
    ['Love','rate','love'],['More like this','rate','more'],['Less often','rate','less'],
    ['Never show','rate','hide'],['Clear rating','rate','normal']
  ];
  if(current.loved)options.push([current.favorites?'Stop favorites':'Play favorites','favorites',!current.favorites]);
  const index=((menu?menu.index+step:0)+options.length)%options.length;
  const [title,action,value]=options[index];
  menu={index,action,value,item:current.item};
  clearTimeout(infoTimer);
  $('h1').textContent='‹   '+title+(value===current.rating?'  ✓':'')+'   ›';
  $('#keys').textContent='← →  Choose     ·     OK  Apply     ·     Back  Cancel';
  $('#diagnostics').textContent=current.label||current.collection;
  infoTimer=setTimeout(hideInfo,12000);
}
function hideInfo() {
  menu=null;
  clearTimeout(infoTimer);
  info.hidden = true;
}
function showInfo() {
  clearTimeout(infoTimer);
  const print = current && current.item.startsWith('print:') && prints[Number(current.item.slice(6))];
  $('h1').textContent = print ? print[0] : current ? current.label || current.collection : 'Afterglow';
  menu=null;
  $('#keys').textContent = '↓  Keep & rate     ·     ↑  Collections     ·     OK  '+(current && current.paused ? 'Resume' : 'Pause');
  const position = current ? (current.index+1)+' of '+current.count : '';
  let line = status;
  if (status === 'Connected') {
    line = (current ? current.collection+'   ·   ' : '') + position + (current && current.paused ? '   ·   Paused' : '');
    if(current && current.kept) line+='   ·   Kept';
    if(current && current.rating && current.rating!=='normal')line+='   ·   '+({love:'Loved',more:'More like this',less:'Less often'}[current.rating]||'');
    if (current && failed === current.item) line = 'This picture would not load. The last one stays up.';
  }
  $('#diagnostics').textContent = line;
  info.hidden = false;
  infoTimer = setTimeout(hideInfo, 4500);
}
// The collection drawer. Paper tags drift past a moored sailboat. The art behind is untouched until OK.
function showPicker(message) {
  clearTimeout(pickTimer);
  hideInfo();
  const list = current.collections, n = list.length;
  const before = Math.min(2, Math.floor((n-1)/2)), after = Math.min(2, n-1-before);
  for (let slot = 0; slot < 5; slot++) {
    const offset = slot-2, tag = $('#tag'+slot);
    const shown = offset === 0 || (!choosing && offset >= -before && offset <= after);
    tag.hidden = !shown;
    if (shown) tag.textContent = list[(cursor+offset+2*n) % n];
  }
  const here = list[cursor] === current.collection;
  $('#hint').textContent = message || (choosing ? 'Hanging…'
    : here ? (draftFill === fill ? 'On the wall now' : 'OK  Apply') +
      '    ·    ← →  ' + (draftFill ? 'Fill screen' : 'Framed')
    : '↑ ↓  Browse    ·    OK  Hang    ·    Back  Cancel');
  $('#place').textContent = choosing ? '' : (cursor+1)+' of '+n;
  drawer.className = choosing ? 'sending' : '';
  tack = !tack;
  $('#boat').className = tack ? 'port' : 'starboard';
  drawer.hidden = false;
  selecting = true;
  pickTimer = setTimeout(closePicker, 15000);
}
function closePicker() {
  clearTimeout(pickTimer);
  selecting = false; choosing = null; confirmed = null;
  drawer.hidden = true; drawer.className = '';
}
function pickFailed() {
  if (!choosing) return;
  choosing = null;
  showPicker('No confirmation. Check the wall.');
}
// Only a reply from the bridge earns the ink postmark.
function hung(view) {
  if (view.collection !== choosing || painted !== view.item) return;
  confirmed = null;
  clearTimeout(pickTimer);
  choosing = null; selecting = false;
  for (let slot = 0; slot < 5; slot++) $('#tag'+slot).hidden = slot !== 2;
  $('#tag2').textContent = view.collection;
  $('#hint').textContent = ''; $('#place').textContent = '';
  drawer.className = 'hung';
  drawer.hidden = false;
  pickTimer = setTimeout(closePicker, 1400);
}
function update(view, command) {
  if (selecting && current && current.collections[cursor] !== view.collections[cursor]) closePicker();
  if (confirmed && confirmed !== view.item) closePicker();
  if(menu && menu.item!==view.item)hideInfo();
  current = view;
  illuminate();
  if (command.action === 'select' && choosing === command.collection) {
    if (view.collection !== choosing) pickFailed();
    else {
      confirmed = view.item;
      retryAt = 0;
      if (painted === view.item) hung(view);
    }
  }
  if (photoFlight && pending !== view.item) photoFlight.abort();
  if (!selecting || choosing) artwork(view.item);
  const note = view.note && view.note.ms > 0 && view.note.id !== dismissed ? view.note : null;
  if (!note) {
    if (command.action === 'ack' && view.acknowledged === noteId && noteId === command.id) {
      received = true;
      card.className = 'received';
      $('footer span:last-child').textContent = 'Marked as seen';
      clearTimeout(cardTimer);
      cardTimer = setTimeout(clearCard, 1150);
    } else if (!received) clearCard();
  }
  else {
    if (noteId !== note.id) {
      clearCard();
      closePicker(); hideInfo();
      // A tiny postage stamp cut from the picture on the wall.
      $('.stamp canvas').getContext('2d').drawImage(canvas,880,130,760,900,0,0,152,180);
      $('footer span:last-child').textContent = 'OK to mark as seen';
      const paper=note.paper==='airmail'||note.paper==='midnight'?note.paper:'classic';
      $('article').className=paper;
      $('article small').textContent={classic:'House post',airmail:'Air mail  ·  Pacific coast',midnight:'Night letter'}[paper];
      $('p').textContent = note.text;
      $('#to').textContent = 'To the '+room+' room';
      card.hidden = false;
      noteId = note.id;
    }
    clearTimeout(cardTimer);
    cardTimer = setTimeout(clearCard, note.ms);
  }
}
// Only orders this page's reports. Authentication still uses the room key.
const client = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
let sequence = 0, brightness = null, lamp = false;
function dim(value) {
  if (!Number.isFinite(value) || value < 1 || value > 150 || value === brightness) return;
  brightness = value;
  $('#shade').style.opacity = String(Math.max(0,100 - value) / 100);
  canvas.style.filter = value > 100 ? 'brightness('+value+'%)' : 'none';
}
function report() {
  return {action:'report', lamp, texture:$('#relief').hidden ? 0 : texture, brightness, client, sequence:++sequence, visible:!document.hidden,
          ...(current && livingPrint(current)?{drawMs,drawSlice}:{}),livingItem:painted, livingMinute:current && painted===current.item && livingPrint(current)?lastMinute:null,
          showing:noteId || (painted ? 'art' : null)};
}
async function sync(action) {
  // A mashed remote never builds a long line of requests behind a slow bridge.
  if (action && queue.length < 4) queue.push(action);
  if (busy) return;
  busy = true;
  clearTimeout(pollTimer);
  const command = queue.shift() || report(), born = epoch, sent = Date.now();
  try {
    const view = await request(command, null, true);
    // Replies from before a suspend, or held up longer than any timeout allows, are stale. Ask again.
    if (born === epoch && !document.hidden && Date.now() - sent <= 8000) {
      status = 'Connected'; misses = 0;
      // The reply's remaining lifetime was measured before it crossed the LAN.
      if (view.note) view.note.ms -= Math.max(0, Date.now() - sent);
      dim(view.brightness ?? 100);
      lamp = view.lamp === true;
      const levels=view.levels || {};
      aim(levels);
      texture = lamp ? (levels.texture ?? 55) : 0;
      const glow=lamp ? (levels.glow ?? 75)/100 : 0;
      $('#lamp').style.opacity = String(Math.min(1,glow));
      $('#boost').style.opacity = String(Math.max(0,glow-1));
      $('#relief').style.opacity = String(texture/200);
      update(view, command);
      if (['next','previous','pause','resume','rate','keep','favorites'].includes(command.action) && !noteId && !selecting) showInfo();
    }
  } catch (error) {
    if (born === epoch && !document.hidden) {
      misses++;
      const text = error.refused ? 'The bridge refused this TV ('+error.refused+')' : 'Waiting for bridge';
      const news = status !== text;
      status = text;
      if (command.action === 'select') pickFailed();
      else if (command.action === 'ack') {
        if (noteId === command.id) $('footer span:last-child').textContent = 'Not sent yet. Press OK again';
      } else if ((news || command.action !== 'report') && !selecting && !noteId) showInfo();
    }
  } finally {
    busy = false;
    clearTimeout(pollTimer);
    if (!document.hidden) {
      const wait = queue.length || born !== epoch ? 0 : misses ? Math.min(15000, 1500*Math.pow(2, misses)) : 1500;
      pollTimer = setTimeout(() => sync(), wait);
    }
  }
}
document.addEventListener('keydown', event => {
  const k = event.keyCode;
  if (![13,27,37,38,39,40,10009].includes(k) || event.repeat) return;
  event.preventDefault();
  if (k === 10009 || k === 27) {
    // Back peels away one layer at a time and only leaves from bare art.
    if (!drawer.hidden) closePicker();
    else if (!info.hidden) hideInfo();
    else if (noteId && !received) { dismissed = noteId; clearCard(); }
    else if (!noteId && window.tizen) window.tizen.application.getCurrentApplication().exit();
    return;
  }
  if (noteId) {
    if (k === 13 && !received) sync({action:'ack',id:noteId});
    return;
  }
  if (!current) return showInfo();
  if (choosing) return;
  if(menu){
    if(k===13){
      const {action,value,item}=menu;
      hideInfo();
      if(item===painted && item===current.item)sync({action,value,item});
    }else wallMenu(k===37||k===38?-1:1);
    return;
  }
  if(k===40 && !info.hidden && current.rating && !selecting)return wallMenu(0);
  if (k === 38 || k === 40) {
    const list = current.collections;
    if (!selecting) {
      cursor = Math.max(0, list.indexOf(current.collection));
    }
    else cursor = (cursor + (k === 38 ? -1 : 1) + list.length) % list.length;
    draftFill = fill;
    showPicker();
  } else if (selecting && (k === 37 || k === 39)) {
    if (current.collections[cursor] === current.collection) {
      draftFill = !draftFill;
      showPicker();
    }
  } else if (k === 13 && selecting) {
    if (current.collections[cursor] === current.collection) {
      closePicker();
      if (draftFill !== fill) {
        fill = draftFill;
        try { window.localStorage.setItem(framingKey,fill?'fill':'frame'); } catch (_) {}
        if (!current.item.startsWith('print:')) {
          clearRelief();
          painted = null;
          retryAt = 0;
          artwork(current.item);
        }
      }
      return;
    }
    choosing = current.collections[cursor];
    showPicker();
    sync({action:'select',collection:choosing});
  } else if (k === 13 && !info.hidden) sync({action:current.paused ? 'resume' : 'pause'});
  else if (k === 13) showInfo();
  else if (!selecting) sync({action:k === 37 ? 'previous':'next'});
});
document.addEventListener('visibilitychange', () => {
  epoch++;
  clearTimeout(pollTimer);
  if (document.hidden) {
    clearRelief();
    queue.length = 0;
    clearCard(); closePicker(); hideInfo();
    if (flight) flight.abort();
    if (photoFlight) photoFlight.abort();
    request(report()).catch(() => {});
  } else {
    misses = 0; retryAt = 0;
    sync();
  }
});
paint(0);
sync();
