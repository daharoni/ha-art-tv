const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:880}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(require('node:url').pathToFileURL(path.resolve('.local/Art tasting.html')).href);
  await page.waitForSelector('.pic',{timeout:4000});
  const start=await page.evaluate(()=>index);
  if(process.argv[2])await page.screenshot({path:process.argv[2]});
  await page.locator('.large').first().click();assert(await page.locator('dialog').isVisible());await page.click('#close');
  await page.locator('.pic').first().click();
  await page.locator('.like').nth(2).click();
  await page.fill('textarea','A keeper');
  await page.click('#next');
  await page.reload();
  assert.equal(await page.evaluate(()=>index),start+1);
  await page.click('#back');assert.equal(await page.inputValue('textarea'),'A keeper');
  assert.equal(await page.locator('.like').nth(2).getAttribute('aria-pressed'),'true');
  await page.setViewportSize({width:360,height:840});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=360));
  await page.click('#next');
  for(let i=start+1;i<12;i++){
   assert.equal(await page.locator('.pic').count(),3);
   await page.click('#none');await page.click('#next');
  }
  assert.equal(await page.innerText('h1'),'On your wall');
  const [download]=await Promise.all([page.waitForEvent('download'),page.click('#save')]);
  const result=JSON.parse(require('node:fs').readFileSync(await download.path()));
  assert.equal(result.length,12);assert.equal(result[start].note,'A keeper');assert.equal(result[start].also.length,1);
  assert.deepEqual(errors,[]); console.log('12 rounds, runners-up, persistence, mobile view and export OK');
 } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
