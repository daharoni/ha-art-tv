// Offline TV client tests. Run from the project root with `node tests/tv.cjs`.
// Mock DOM, mock bridge and a fake clock. No server, canvas package or network needed.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const source = fs.readFileSync('tv/app.js', 'utf8');
const items = {'Pacific coast':['print:0','print:1','print:2'], Monet:['aaa','bbb'], 'Soft signals':['ccc']};

function boot(room='family') {
  let now = 1e6, ids = 0;
  const timers = new Map(), nodes = {}, events = {}, calls = [];
  const ctx2d = {fillRect() {}, drawImage() {}};
  nodes['#relief'] = {style:{}};
  nodes['#boost'] = {style:{}};
  nodes['#lamp'] = {style:{}};
  nodes['#shade'] = {style:{}};
  nodes.canvas = {style:{},width:1920, height:1080, getContext:() => ctx2d};
  nodes['.stamp canvas'] = {getContext:() => ctx2d};
  const document = {hidden:false,
    querySelector:key => nodes[key] || (nodes[key] = {hidden:true, textContent:'', className:''}),
    addEventListener:(key, func) => { events[key] = func; }};
  // mode: ok, down, hang or hold. image: ok, bad or hang. deaf ignores aborts, like a reply already in transit.
  const bridge = {mode:'ok', image:'ok', deaf:false, held:null, paused:false, collection:'Pacific coast',
    index:0, note:null, acknowledged:null, exits:0};
  const view = () => ({levels:bridge.levels,lamp:bridge.lamp,brightness:bridge.brightness,paused:bridge.paused, collections:Object.keys(items), collection:bridge.collection,
    item:items[bridge.collection][bridge.index], index:bridge.index, count:items[bridge.collection].length,
    note:bridge.note && {...bridge.note}, acknowledged:bridge.acknowledged});
  function apply(c) {
    const count = items[bridge.collection].length;
    if (c.action === 'select') { bridge.collection = c.collection; bridge.index = 0; }
    else if (c.action === 'next') bridge.index = (bridge.index+1) % count;
    else if (c.action === 'previous') bridge.index = (bridge.index-1+count) % count;
    else if (c.action === 'pause' || c.action === 'resume') bridge.paused = c.action === 'pause';
    else if (c.action === 'ack' && bridge.note && bridge.note.id === c.id) { bridge.acknowledged = c.id; bridge.note = null; }
  }
  function fetch(url, options) {
    const body = options.body ? JSON.parse(options.body) : null;
    const file = /\/tv\/family\/(.+)$/.exec(url);
    calls.push(file ? {file:file[1]} : body);
    return new Promise((resolve, reject) => {
      if (!bridge.deaf) options.signal.addEventListener('abort', () => reject(new Error('aborted')));
      if (bridge.mode === 'hang') return;
      if (bridge.mode === 'down') return reject(new Error('offline'));
      if (file) return resolve({ok:true, status:200, blob:async () => ({})});
      if (bridge.mode === 'hold') {
        apply(body);
        const snapshot = view();
        bridge.held = () => resolve({ok:true, status:200, json:async () => snapshot});
        return;
      }
      apply(body);
      resolve({ok:true, status:200, json:async () => view()});
    });
  }
  function Image() {
    const image = {width:400, height:300};
    Object.defineProperty(image, 'src', {set() {
      if (bridge.image === 'ok') image.onload();
      else if (bridge.image === 'bad') image.onerror();
    }});
    return image;
  }
  const sandbox = {document, fetch, Image, AbortController, location:{search:''},
    window:{screenConfig:{base:'http://bridge.invalid', key:'test', room},
      tizen:{application:{getCurrentApplication:() => ({exit() { bridge.exits++; }})}}},
    URL:{createObjectURL:() => 'blob:test', revokeObjectURL() {}},
    Date:{now:() => now},
    setTimeout:(fn, ms) => { timers.set(++ids, {id:ids, at:now+(ms || 0), fn}); return ids; },
    clearTimeout:id => { timers.delete(id); },
    prints:[['First light'],['The long afternoon'],['Home by dusk']]};
  sandbox.paint = index => { if (!sandbox.prints[index]) throw Error('No such print'); };
  const context = vm.createContext(sandbox);
  vm.runInContext(source, context, {filename:'tv/app.js'});
  const flush = async () => { for (let i = 0; i < 4; i++) await new Promise(setImmediate); };
  async function advance(ms) {
    const end = now + ms;
    await flush();
    for (;;) {
      let next = null;
      for (const t of timers.values()) if (t.at <= end && (!next || t.at < next.at || (t.at === next.at && t.id < next.id))) next = t;
      if (!next) break;
      timers.delete(next.id);
      now = Math.max(now, next.at);
      next.fn();
      await flush();
    }
    now = end;
  }
  return {bridge, nodes, calls, advance, document,
    peek:expression => vm.runInContext(expression, context),
    press:keyCode => events.keydown({keyCode, preventDefault() {}}),
    visible:shown => { document.hidden = !shown; events.visibilitychange(); },
    sent:action => calls.filter(c => c.action === action),
    files:key => calls.filter(c => c.file === key).length};
}
const UP = 38, DOWN = 40, LEFT = 37, RIGHT = 39, OK = 13, BACK = 10009;
const tests = [];
const test = (name, run) => tests.push([name, run]);

test('shade follows the room and reports the applied value', async () => {
  const t=boot('living');
  await t.advance(0);
  assert.equal(t.nodes['#shade'].style.opacity,'0');
  t.bridge.lamp=true;
  t.bridge.brightness=30;
  await t.advance(3100);
  assert.equal(t.nodes['#shade'].style.opacity,'0.7');
  assert.equal(t.sent('report').at(-1).brightness,30);
  assert.equal(t.nodes['#lamp'].style.opacity,'0.75');
  assert.equal(t.nodes['#relief'].style.opacity,'0.275');
  assert.equal(t.nodes['#relief'].hidden,true);
  t.bridge.lamp=false;
  t.bridge.brightness=0;
  await t.advance(1600);
  assert.equal(t.nodes['#lamp'].style.opacity,'0');
  assert.equal(t.nodes['#shade'].style.opacity,'0.7');
});

test('extended ranges keep original intensity at 100 and clear boost', async () => {
  const t=boot('living');
  await t.advance(0);
  t.bridge.brightness=150; t.bridge.lamp=true; t.bridge.levels={glow:200,texture:200};
  await t.advance(1600);
  assert.equal(t.nodes.canvas.style.filter,'brightness(150%)');
  for(const name of ['#lamp','#boost','#relief']) assert.equal(t.nodes[name].style.opacity,'1');
  t.bridge.brightness=1; t.bridge.levels={glow:100,texture:100};
  await t.advance(1600);
  assert.equal(t.nodes.canvas.style.filter,'none');
  assert.equal(t.nodes['#shade'].style.opacity,'0.99');
  assert.equal(t.nodes['#boost'].style.opacity,'0');
  assert.equal(t.nodes['#relief'].style.opacity,'0.5');
});

test('ridge detection rejects flat fields, pigment edges and hue shifts', () => {
  const t=boot();
  const strength=a=>t.peek('ridge('+JSON.stringify(a)+',4,4)');
  const grey=v=>[v,v,v,255];
  assert.equal(strength([...grey(50),...grey(50),...grey(50)]),0);
  assert.equal(strength([...grey(50),...grey(100),...grey(100)]),0);
  assert.equal(strength([...grey(50),150,50,50,255,...grey(50)]),0);
  assert(strength([...grey(50),...grey(78),...grey(50)])>.9);
});

test('fill stays inside each mount and keeps the canvas aspect ratio', async () => {
  const t = boot('living');
  await t.advance(0);
  assert.equal(t.peek('fill'), true);
  assert.equal(t.peek('windows.size'), 15);
  for (const [label,[w,h]] of t.peek('windows')) {
    const [x,y,width,height] = t.peek('pictureWindow({width:3840,height:2160},'+JSON.stringify(label)+',true)');
    assert(x >= (3840-w)/2 && y >= (2160-h)/2);
    assert(Math.abs(width/height - 16/9) < 1e-8);
    assert(Math.abs(x*2+width-3840)<1e-8 && Math.abs(y*2+height-2160)<1e-8);
  }
  t.press(DOWN); t.press(LEFT); t.press(BACK);
  assert.equal(t.peek('fill'),true);
  t.press(UP); t.press(RIGHT); t.press(OK);
  assert.equal(t.peek('fill'),false);
  assert.equal(t.sent('select').length,0);
  assert.equal(boot().peek('fill'),false);
});

test('picker browses with the D-pad and keeps the artwork until OK', async () => {
  const t = boot();
  await t.advance(0);
  assert.equal(t.peek('painted'), 'print:0');
  assert.equal(t.nodes.nav.hidden, true);
  t.press(DOWN);
  assert.equal(t.nodes.nav.hidden, false);
  assert.equal(t.nodes['#tag2'].textContent, 'Pacific coast');
  assert.match(t.nodes['#hint'].textContent, /On the wall now/);
  t.press(DOWN);
  assert.equal(t.nodes['#tag1'].textContent, 'Pacific coast');
  assert.equal(t.nodes['#tag2'].textContent, 'Monet');
  assert.equal(t.nodes['#tag3'].textContent, 'Soft signals');
  assert.equal(t.nodes['#tag0'].hidden, true);
  assert.equal(t.nodes['#tag4'].hidden, true);
  assert.match(t.nodes['#hint'].textContent, /Back  Cancel/);
  assert.equal(t.nodes['#place'].textContent, '2 of 3');
  t.press(LEFT); t.press(RIGHT);
  await t.advance(3000);
  assert.equal(t.sent('select').length + t.sent('next').length + t.sent('previous').length, 0);
  assert.equal(t.peek('painted'), 'print:0');
  assert.equal(t.bridge.collection, 'Pacific coast');
  t.press(UP); t.press(UP);
  assert.equal(t.nodes['#tag2'].textContent, 'Soft signals');
  t.press(OK);
  assert.equal(t.nodes.nav.className, 'sending');
  assert.equal(t.peek('painted'), 'print:0');
  await t.advance(0);
  assert.deepEqual(t.sent('select'), [{action:'select', collection:'Soft signals'}]);
  assert.equal(t.nodes.nav.className, 'hung');
  assert.equal(t.nodes.nav.hidden, false);
  assert.equal(t.nodes['#tag2'].textContent, 'Soft signals');
  assert.equal(t.nodes['#tag1'].hidden, true);
  assert.equal(t.nodes.aside.hidden, true);
  assert.equal(t.peek('painted'), 'ccc');
  await t.advance(1400);
  assert.equal(t.nodes.nav.hidden, true);
});

test('picker closes by itself and OK on the hanging collection sends nothing', async () => {
  const t = boot();
  await t.advance(0);
  t.press(DOWN); t.press(OK);
  assert.equal(t.nodes.nav.hidden, true);
  t.press(UP);
  await t.advance(15000);
  assert.equal(t.nodes.nav.hidden, true);
  assert.equal(t.peek('selecting'), false);
  assert.equal(t.sent('select').length, 0);
});

test('Back peels one layer, sets a postcard aside without marking it seen, and exits only from bare art', async () => {
  const t = boot();
  await t.advance(0);
  t.press(DOWN); t.press(DOWN); t.press(BACK);
  assert.equal(t.nodes.nav.hidden, true);
  await t.advance(2000);
  assert.equal(t.sent('select').length, 0);
  assert.equal(t.bridge.exits, 0);
  t.press(OK);
  assert.equal(t.nodes.aside.hidden, false);
  t.press(BACK);
  assert.equal(t.nodes.aside.hidden, true);
  assert.equal(t.bridge.exits, 0);
  t.bridge.note = {id:'n1', text:'Dinner?', ms:45000};
  await t.advance(1500);
  assert.equal(t.nodes.main.hidden, false);
  assert.equal(t.nodes.p.textContent, 'Dinner?');
  assert.equal(t.calls[t.calls.length-1].showing === 'n1' || t.peek('noteId') === 'n1', true);
  t.press(DOWN);
  assert.equal(t.nodes.nav.hidden, true);
  t.press(BACK);
  assert.equal(t.nodes.main.hidden, true);
  assert.equal(t.bridge.exits, 0);
  await t.advance(4000);
  assert.equal(t.nodes.main.hidden, true);
  assert.equal(t.sent('ack').length, 0);
  assert.equal(t.calls[t.calls.length-1].showing, 'art');
  t.press(BACK);
  assert.equal(t.bridge.exits, 1);
});

test('OK on a postcard leaves the ink mark only after the bridge confirms', async () => {
  const t = boot();
  await t.advance(0);
  t.press(DOWN);
  t.bridge.note = {id:'n2', text:'Pancakes are ready.', ms:45000};
  await t.advance(1500);
  assert.equal(t.nodes.nav.hidden, true);
  assert.equal(t.nodes.main.hidden, false);
  t.bridge.mode = 'down';
  t.press(OK);
  await t.advance(0);
  assert.equal(t.nodes.main.className, '');
  assert.match(t.nodes['footer span:last-child'].textContent, /Press OK again/);
  assert.equal(t.nodes.main.hidden, false);
  t.bridge.mode = 'ok';
  t.press(OK);
  await t.advance(0);
  assert.equal(t.bridge.acknowledged, 'n2');
  assert.equal(t.nodes.main.className, 'received');
  await t.advance(1200);
  assert.equal(t.nodes.main.hidden, true);
  assert.equal(t.nodes.main.className, '');
});

test('a slow collection request times out, says so and keeps the wall as it was', async () => {
  const t = boot();
  await t.advance(0);
  t.press(DOWN); t.press(DOWN);
  t.bridge.mode = 'hang';
  t.press(OK);
  assert.match(t.nodes['#hint'].textContent, /Hanging/);
  t.press(DOWN);
  assert.equal(t.nodes['#tag2'].textContent, 'Monet');
  await t.advance(6000);
  assert.equal(t.peek('choosing'), null);
  assert.equal(t.nodes.nav.hidden, false);
  assert.equal(t.nodes.nav.className, '');
  assert.match(t.nodes['#hint'].textContent, /No confirmation/);
  assert.equal(t.peek('painted'), 'print:0');
  assert.equal(t.bridge.collection, 'Pacific coast');
  t.bridge.mode = 'ok';
  t.press(OK);
  await t.advance(0);
  assert.equal(t.nodes.nav.className, 'hung');
  assert.equal(t.peek('painted'), 'aaa');
});

test('a missing bridge is polled gently, mentioned once and recovers', async () => {
  const t = boot();
  await t.advance(0);
  t.bridge.mode = 'down';
  const before = t.calls.length;
  await t.advance(1500);
  assert.equal(t.nodes.aside.hidden, false);
  assert.equal(t.nodes['#diagnostics'].textContent, 'Waiting for bridge');
  await t.advance(20000);
  assert.equal(t.nodes.aside.hidden, true);
  assert(t.calls.length - before <= 5, 'backs off while the bridge is away');
  assert.equal(t.peek('painted'), 'print:0');
  t.bridge.mode = 'ok';
  await t.advance(15000);
  assert.equal(t.peek('status'), 'Connected');
  assert.equal(t.peek('misses'), 0);
  assert.equal(t.nodes.aside.hidden, true);
});

test('a picture that fails keeps the last one up and retries later without a storm', async () => {
  const t = boot();
  await t.advance(0);
  t.bridge.image = 'bad';
  t.press(DOWN); t.press(DOWN); t.press(OK);
  await t.advance(0);
  assert.equal(t.peek('painted'), 'print:0');
  assert.equal(t.peek('failed'), 'aaa');
  assert.equal(t.peek('pending'), null);
  await t.advance(4000);
  assert.equal(t.files('aaa'), 1);
  assert.equal(t.calls[t.calls.length-1].showing, 'art');
  t.press(OK);
  assert.match(t.nodes['#diagnostics'].textContent, /would not load/);
  t.bridge.image = 'ok';
  await t.advance(3000);
  assert.equal(t.files('aaa'), 2);
  assert.equal(t.peek('painted'), 'aaa');
  assert.equal(t.peek('failed'), null);
  t.bridge.image = 'hang';
  t.press(BACK);
  t.press(RIGHT);
  await t.advance(0);
  assert.equal(t.peek('pending'), 'bbb');
  await t.advance(10000);
  assert.equal(t.peek('pending'), null);
  assert.equal(t.peek('failed'), 'bbb');
  assert.equal(t.peek('painted'), 'aaa');
});

test('a newer picture is painted as soon as a slow one finishes', async () => {
  const t = boot();
  await t.advance(0);
  t.bridge.collection = 'Monet';
  t.bridge.image = 'hang';
  await t.advance(1500);
  assert.equal(t.peek('pending'), 'aaa');
  t.bridge.collection = 'Pacific coast'; t.bridge.index = 1;
  await t.advance(10000);
  assert.equal(t.peek('painted'), 'print:1');
});

test('suspend clears overlays and queued presses, reports hidden and stops polling until resume', async () => {
  const t = boot();
  await t.advance(0);
  t.press(DOWN);
  t.bridge.mode = 'hold';
  await t.advance(1500);
  t.bridge.mode = 'ok';
  t.press(BACK); t.press(RIGHT); t.press(RIGHT);
  assert.equal(t.peek('queue.length'), 2);
  t.visible(false);
  assert.equal(t.peek('queue.length'), 0);
  assert.equal(t.nodes.nav.hidden, true);
  await t.advance(0);
  const hidden = t.calls[t.calls.length-1];
  assert.equal(hidden.visible, false);
  assert.equal(hidden.action, 'report');
  assert(hidden.sequence > t.calls[0].sequence);
  assert.equal(t.peek('busy'), false);
  const quiet = t.calls.length;
  await t.advance(60000);
  assert.equal(t.calls.length, quiet);
  t.visible(true);
  await t.advance(0);
  assert.equal(t.calls.length, quiet+1);
  assert.deepEqual(t.calls[quiet], {action:'report', lamp:false, texture:0, brightness:100, client:hidden.client, sequence:hidden.sequence+1, livingItem:'print:0', livingMinute:null, visible:true, showing:'art'});
  assert.equal(t.sent('next').length, 0);
  await t.advance(1500);
  assert.equal(t.calls.length, quiet+2);
});

test('a reply from before a suspend never puts an expired postcard on screen', async () => {
  const t = boot();
  await t.advance(0);
  t.bridge.deaf = true;
  t.bridge.note = {id:'old', text:'Stale', ms:45000};
  t.bridge.mode = 'hold';
  await t.advance(1500);
  const late = t.bridge.held;
  t.bridge.mode = 'ok'; t.bridge.note = null;
  t.visible(false);
  await t.advance(0);
  t.visible(true);
  late();
  await t.advance(0);
  assert.equal(t.nodes.main.hidden, true);
  assert.equal(t.peek('noteId'), null);
  const count = t.calls.length;
  await t.advance(1500);
  assert(t.calls.length > count, 'polling continues after the stale reply');
  assert.equal(t.nodes.main.hidden, true);
});

test('a reply held longer than the timeout is ignored', async () => {
  const t = boot();
  await t.advance(0);
  t.bridge.deaf = true;
  t.bridge.note = {id:'old', text:'Stale', ms:45000};
  t.bridge.mode = 'hold';
  await t.advance(1500);
  const late = t.bridge.held;
  t.bridge.mode = 'ok'; t.bridge.note = null;
  await t.advance(9000);
  late();
  await t.advance(0);
  assert.equal(t.nodes.main.hidden, true);
  await t.advance(1500);
  assert.equal(t.peek('status'), 'Connected');
});

test('a failed image never earns a hanging stamp', async () => {
  const t = boot();
  await t.advance(0);
  t.bridge.image = 'bad';
  t.press(DOWN); t.press(DOWN); t.press(OK);
  await t.advance(0);
  assert.equal(t.nodes.nav.hidden, true);
  assert.equal(t.peek('painted'), 'print:0');
  assert.match(t.nodes['#diagnostics'].textContent, /would not load/);
});

test('a postcard that expired in transit stays hidden', async () => {
  const t = boot();
  await t.advance(0);
  t.bridge.note = {id:'old', text:'Tea?', ms:1000};
  t.bridge.mode = 'hold';
  await t.advance(3000);
  t.bridge.held();
  await t.advance(0);
  assert.equal(t.nodes.main.hidden, true);
});

(async () => {
  let failures = 0;
  for (const [name, run] of tests) {
    try { await run(); console.log('ok   ' + name); }
    catch (error) { failures++; console.log('FAIL ' + name + '\n' + (error.stack || error)); }
  }
  console.log(failures ? failures + ' failed' : 'All ' + tests.length + ' TV tests passed');
  process.exit(failures ? 1 : 0);
})();
