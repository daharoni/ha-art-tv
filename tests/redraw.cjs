// Exercise the actual standalone TV page with enough CPU pressure to split
// a frame, then move on while the previous brush pass is still unfinished.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const p=await browser.newPage();
  p.setDefaultTimeout(16000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.resolve('.local/Afterglow.html')).href);
  const w=p.frames()[1];
  await w.waitForFunction(()=>typeof painted!=='undefined'&&painted);
  await p.click('#river');
  await w.waitForFunction(()=>current.label==='Where the river bends'&&painted===current.item&&!pending);
  assert(await w.evaluate(()=>Number.isInteger(report().livingMinute)));
  const session=await p.context().newCDPSession(p);
  await session.send('Emulation.setCPUThrottlingRate',{rate:4});
  const info=await w.evaluate(async()=>{
    const start=lastMinute,key=painted;
    const original=canvas.toDataURL('image/jpeg',.4);
    window.studioMinute=(start+60)%1440;
    await sync();
    if(pending!==key)throw Error('Expected a split brush pass');
    const intact=canvas.toDataURL('image/jpeg',.4)===original;
    document.dispatchEvent(new KeyboardEvent('keydown',{keyCode:13}));
    const responsive=!info.hidden&&!!pending;
    hideInfo();
    await sync({action:'next'});
    return {intact,responsive};
  });
  assert.deepEqual(info,{intact:true,responsive:true});
  await w.waitForFunction(()=>current.index===3&&!pending&&painted===current.item);
  assert(await w.evaluate(()=>monthly(current)&&!useStill.has(current.item)));
  await p.click('#river');
  await w.waitForFunction(()=>current.index===2&&painted===current.item&&!pending);
  const metrics=await w.evaluate(()=>({elapsed:drawMs,longest:drawSlice}));
  console.log('Throttled Chrome, ms',metrics);
  assert(metrics.elapsed>metrics.longest);
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
