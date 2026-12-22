const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
  const p=await browser.newPage({viewport:{width:1380,height:920}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(require('node:url').pathToFileURL(path.resolve('.local/Afterglow.html')).href);
  const w=p.frames()[1];
  await w.waitForFunction(()=>typeof painted!=='undefined' && painted && painted===current.item,null,{timeout:6000});
  const pick=async name=>{
    await p.selectOption('#show',name);
    await w.waitForFunction(n=>current.collection===n&&painted===current.item,name,{timeout:6000});
  };
  const capture=async name=>{
    if(process.argv[2])await p.screenshot({path:process.argv[2]+'/'+name+'.jpg',quality:90});
  };
  const set=async (id,v)=>p.locator('#'+id).fill(String(v));
  await set('clock',720);
  await w.waitForFunction(()=>lastMinute===720);
  await p.waitForTimeout(1300);
  await capture('studio');
  const pixel=()=>w.evaluate(()=>canvas.toDataURL('image/jpeg',.35));
  const before=await pixel();
  assert(await p.locator('#texture').isHidden());
  await w.evaluate(()=>sync({action:'pause'}));
  await set('clock',840);
  await w.evaluate(()=>sync());
  assert.equal(await pixel(),before);
  await w.evaluate(()=>sync({action:'resume'}));
  await set('clock',1080);
  await w.waitForFunction(()=>lastMinute===1080);
  assert((await pixel())!==before);
  await w.evaluate(()=>{window.drawTidelands=()=>{throw Error('simulated draw failure')}});
  await set('clock',1170);
  await w.waitForFunction(()=>useStill.has(current.item)&&painted===current.item&&status==='Connected',null,{timeout:4000});
  await pick('Painted hours');
  const dusk=await pixel();
  await set('clock',745);
  await w.waitForFunction(()=>report().livingMinute===745,null,{timeout:6000});
  assert.notEqual(await pixel(),dusk);
  await capture('hours');
  await pick('Paper tides'); await capture('paper');
  await p.click('#send');
  await w.waitForSelector('article.midnight',{timeout:3000});
  await capture('letter');
  await w.locator('article').click();await p.keyboard.press('Enter');
  await w.waitForSelector('.received',{timeout:3000});
  await p.click('#clear');
  await pick('Monet • Haystacks');
  await set('direction',20);await set('warmth',165);await set('spread',83);
  await w.waitForFunction(()=>opticsKey==='20/165/83'&&!document.querySelector('#relief').hidden,null,{timeout:8000});
  await p.waitForTimeout(1400);await capture('light');
  await p.selectOption('#paper','airmail');await p.click('#send');
  await w.waitForSelector('article.airmail',{timeout:3000});
  await capture('airmail');
  assert.deepEqual(errors,[]); console.log('Studio artwork, time, directional relief, postcards and postmark OK');
 } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
