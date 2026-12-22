// Offline browser test. Pass the generated cover directory and optionally a screenshot path.
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
 const card=await browser.newPage({viewport:{width:1160,height:890}});
 await card.route('http://preview.test/**',route=>{
   const file=route.request().url().split('/').pop();
   return file ? route.fulfill({path:process.argv[2]+'/'+file}) : route.fulfill({contentType:'text/html',body:'<body style="background:#181818;margin:0"><afterglow-card></afterglow-card></body>'});
 });
 await card.goto('http://preview.test/');
 await card.addScriptTag({path:'home-assistant/afterglow-card.js',type:'module'});
 await card.evaluate(()=>{
  const c=document.querySelector('afterglow-card');
  c.setConfig({tv:'tv'});
  window.calls=[];
  window.fake={states:{tv:{state:'on'},'sensor.afterglow_family':{state:'idle',attributes:{collection:'Pacific coast'}},'sensor.afterglow_living':{state:'idle',attributes:{collection:'Monet • Haystacks',interval:1800}},'sensor.afterglow_gallery':{state:'Monet • Haystacks',attributes:{collections:['Pacific coast','Fuji in blue','Monet • Water and light','Night garden','Salt air','Snow and mist','Modern masters','Monet • Haystacks','Soft signals','Van Gogh']}}},callWS:async({domain,service,service_data})=>{
    calls.push([domain,service,service_data]);
    return {response:window.rejectNext?{}:{accepted:true,room:service_data.room}};
  }};
  c.hass=fake;
 });
 await card.waitForLoadState('networkidle');

 const button=name=>card.getByRole('button',{name});
 assert(await button('Send postcard').isDisabled());
 card.once('dialog',d=>d.dismiss());await button('Launch on TV').click();
 assert.equal((await card.evaluate(()=>calls)).length,0);
 card.once('dialog',d=>d.accept());await button('Launch on TV').click();
 await button('Van Gogh').click();
 await card.evaluate(()=>{fake.states['sensor.afterglow_living'].state='visible';document.querySelector('afterglow-card').hass=fake});
 await card.getByRole('textbox').fill('Tea & cake?');
 await button('Family room').click();
 assert.equal(await card.getByRole('textbox').count(),0);
 assert.equal(await button('Launch on TV').count(),0);
 await button('Night garden').click();
 await button('Living room').click();
 assert.equal(await card.getByRole('textbox').inputValue(),'Tea & cake?');
 if (process.argv[3]) await card.screenshot({path:process.argv[3],fullPage:true});
 await button('Send postcard').click();
 await button('Next artwork').click();
 await button('Pause').click();
 await card.getByLabel('Time per artwork').selectOption('300');
 assert.deepEqual(await card.evaluate(()=>calls),[['script','afterglow_launch',{room:'living'}],
  ['script','afterglow_collection',{room:'living',collection:'Van Gogh'}],
  ['script','afterglow_collection',{room:'family',collection:'Night garden'}],
  ['script','afterglow_postcard',{room:'living',message:'Tea & cake?',seconds:45}],
  ...['next','pause','interval'].map(operation=>['script','afterglow_playback',{operation,room:'living',...(operation==='interval'?{seconds:300}:{})}])]);
 await card.evaluate(()=>{
   const c=document.querySelector('afterglow-card');
   c.setConfig({tv:'media_player.test'});
   fake.states['sensor.afterglow_living'].state='idle';
   fake.states['media_player.test']={state:'off'};
   fake.states['script.afterglow_wake']={state:'off'};
   fake.states['input_boolean.afterglow_auto_resume']={state:'off'};
   fake.callService=(...args)=>window.toggle=args;
   c.hass=fake;
 });
 assert(await button('Launch on TV').isDisabled());
 card.once('dialog',d=>d.dismiss());await button('Daylight resume').click();
 assert.equal(await card.evaluate(()=>window.toggle),undefined);
 card.once('dialog',d=>d.accept());await button('Daylight resume').click();
 assert.deepEqual(await card.evaluate(()=>window.toggle),['input_boolean','turn_on',{entity_id:'input_boolean.afterglow_auto_resume'}]);
 await card.evaluate(()=>{fake.states['remote.test']={state:'off'};document.querySelector('afterglow-card').hass=fake});
 const wake=button('Turn on & open Afterglow');
 card.once('dialog',d=>d.dismiss());await wake.click();
 assert.equal(await card.evaluate(()=>calls.length),7);
 card.once('dialog',d=>d.accept());await wake.click();
 assert.deepEqual(await card.evaluate(()=>calls.at(-1)),['script','afterglow_wake',{room:'living'}]);
 await card.evaluate(()=>{
   fake.states['sensor.afterglow_living'].state='visible';
   document.querySelector('afterglow-card').hass=fake;
   window.rejectNext=true;
 });
 assert.equal(await wake.count(),0);
 await card.getByRole('textbox').fill('Keep my draft');
 await button('Send postcard').click();
 assert.equal(await card.getByRole('textbox').inputValue(),'Keep my draft');
 await card.evaluate(()=>{window.rejectNext=false});
 await card.setViewportSize({width:360,height:760});
 assert(await card.evaluate(()=>document.documentElement.scrollWidth<=360));
 await card.evaluate(()=>{const c=document.querySelector('afterglow-card'); c.setConfig({tv:'tv',family_tv:'tv2'});
 fake.states['sensor.afterglow_family'].state='visible'; c.hass=fake});
 await button('Family room').click();
 assert.equal(await button('Daylight resume').count(),0);
 assert.equal(await card.getByRole('textbox').inputValue(),'');
 await button('Next artwork').click();
 assert.equal(await card.evaluate(()=>calls.at(-1)[2].room),'family');
 await button('Living room').click();
 await card.evaluate(()=>{
   fake.states['sensor.afterglow_brightness_living']={state:'55',attributes:{light:'auto',levels:{morning:75,day:90,evening:55,night:30}}};
   document.querySelector('afterglow-card').hass=fake;
 });
 const slider=card.getByRole('slider',{name:'Art brightness'});
 assert.equal(await slider.inputValue(),'55');
 assert.equal(await slider.getAttribute('min'),'1');
 assert.equal(await slider.getAttribute('max'),'150');
 assert(await button('Automatic brightness').isDisabled());
 await slider.fill('70');
 assert.deepEqual(await card.evaluate(()=>calls.at(-1)),['script','afterglow_brightness',{room:'living',level:70}]);
 await card.evaluate(()=>{
   fake.states['sensor.afterglow_brightness_living']={state:'70',attributes:{light:70,levels:{morning:75,day:90,evening:55,night:30},lamp:false}};
   document.querySelector('afterglow-card').hass=fake;
 });
 await button('Automatic brightness').click();
 assert.deepEqual(await card.evaluate(()=>calls.at(-1)),['script','afterglow_brightness',{room:'living',level:'auto'}]);
 assert(await card.evaluate(()=>document.documentElement.scrollWidth<=360));
 await button('Picture light').click();
 assert.deepEqual(await card.evaluate(()=>calls.at(-1)),['script','afterglow_brightness',{room:'living',setting:'lamp',level:'on'}]);
 await card.getByText('Daily schedule',{exact:true}).click();
 await card.getByRole('slider',{name:'6 pm'}).fill('40');
 assert.deepEqual(await card.evaluate(()=>calls.at(-1)),['script','afterglow_brightness',{room:'living',setting:'evening',level:40}]);
 assert(await card.evaluate(()=>document.documentElement.scrollWidth<=360));
 await card.evaluate(()=>{
   const c=document.querySelector('afterglow-card');
   delete fake.states['sensor.afterglow_brightness_living'].attributes.levels;
   fake.callWS=async()=>({response:{status:200,content:{lamp:true,texture:55,levels:{morning:75,day:90,evening:55,night:30,glow:75,texture:55}}}});
   return c.refreshLight(true);
 });
 assert.equal(await card.getByRole('slider',{name:'Paint texture'}).inputValue(),'55');
 for(const name of ['Picture light','Paint texture']){
   const control=card.getByRole('slider',{name});
   assert(await control.isEnabled());
   assert.equal(await control.getAttribute('max'),'200');
 }
 assert(await card.evaluate(()=>document.documentElement.scrollWidth<=360));
 console.log('Mock HA launch, confirmation, collection, postcard and mobile width OK');
 } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
