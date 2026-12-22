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
    if(domain==='rest_command')return {};
    calls.push([domain,service,service_data]);
    return {response:service==='afterglow_wake'?{accepted:false,room:'living',reason:'other_app'}:window.rejectNext?{}:{accepted:true,room:service_data.room}};
  }};
  c.hass=fake;
 });
 await card.waitForLoadState('networkidle');

 card.setDefaultTimeout(3500);
 const post=()=>card.locator('#compose').click(), close=()=>card.getByRole('button',{name:'Close'}).click();
 const button=name=>card.getByRole('button',{name});
 await post();assert(await button('Send postcard').isDisabled());await close();
 card.once('dialog',d=>d.dismiss());await button('Launch on TV').click();
 assert.equal((await card.evaluate(()=>calls)).length,0);
 card.once('dialog',d=>d.accept());await button('Launch on TV').click();
 await button('Van Gogh').click();
 await card.evaluate(()=>{fake.states['sensor.afterglow_living'].state='visible';document.querySelector('afterglow-card').hass=fake});
 await post();await card.getByRole('textbox').fill('Tea & cake?');
 await close();await button('Family room').click();
 assert.equal(await card.getByRole('textbox').count(),0);
 assert.equal(await button('Launch on TV').count(),0);
 await button('Night garden').click();
 await button('Living room').click();
 await post();assert.equal(await card.getByRole('textbox').inputValue(),'Tea & cake?');
 if (process.argv[3]) await card.screenshot({path:process.argv[3],fullPage:true});
 await button('Send postcard').click();
 await close();await button('Next artwork').click();
 await button('Pause').click();
 await card.getByLabel('Time per artwork').selectOption('300');
 assert.deepEqual(await card.evaluate(()=>calls),[['script','afterglow_launch',{room:'living'}],
  ['script','afterglow_collection',{room:'living',collection:'Van Gogh'}],
  ['script','afterglow_collection',{room:'family',collection:'Night garden'}],
  ['script','afterglow_postcard',{room:'living',paper:'classic',message:'Tea & cake?',seconds:45}],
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
 assert(await button('Launch on TV').isDisabled());await button('Daily schedule').click();
 card.once('dialog',d=>d.dismiss());await button('Daylight resume').click();
 assert.equal(await card.evaluate(()=>window.toggle),undefined);
 card.once('dialog',d=>d.accept());await button('Daylight resume').click();
 assert.deepEqual(await card.evaluate(()=>window.toggle),['input_boolean','turn_on',{entity_id:'input_boolean.afterglow_auto_resume'}]);
 await card.evaluate(()=>{fake.states['remote.test']={state:'off'};document.querySelector('afterglow-card').hass=fake});
 await close();const wake=button('Turn on & open Afterglow');
 card.once('dialog',d=>d.dismiss());await wake.click();
 assert.equal(await card.evaluate(()=>calls.length),7);
 card.once('dialog',d=>d.accept());await wake.click();
 assert.deepEqual(await card.evaluate(()=>calls.at(-1)),['script','afterglow_wake',{room:'living'}]);
 await card.getByText(/another app may be open/).waitFor({timeout:3000});
 await card.evaluate(()=>{
   fake.states['sensor.afterglow_living'].state='visible';
   document.querySelector('afterglow-card').hass=fake;
   window.rejectNext=true;
 });
 assert.equal(await wake.count(),0);
 await post();await card.getByRole('textbox').fill('Keep my draft');
 await button('Send postcard').click();
 assert.equal(await card.getByRole('textbox').inputValue(),'Keep my draft');
 assert(await card.getByRole('dialog').getByText(/Could not confirm/).isVisible());
 await card.evaluate(()=>{window.rejectNext=false});
 await card.setViewportSize({width:360,height:760});
 assert(await card.evaluate(()=>document.documentElement.scrollWidth<=360));
 await card.evaluate(()=>{const c=document.querySelector('afterglow-card'); c.setConfig({tv:'tv',family_tv:'tv2'});
 fake.states['sensor.afterglow_family'].state='visible'; c.hass=fake});
 await close();await button('Family room').click();
 assert.equal(await button('Daylight resume').count(),0);
 await post();assert.equal(await card.getByRole('textbox').inputValue(),'');await close();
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
 await button('Daily schedule').click();
 await card.getByRole('slider',{name:'6 pm'}).fill('40');
 assert.deepEqual(await card.evaluate(()=>calls.at(-1)),['script','afterglow_brightness',{room:'living',setting:'evening',level:40}]);
 assert(await card.evaluate(()=>document.documentElement.scrollWidth<=360));
 await close();await card.evaluate(()=>{
   const c=document.querySelector('afterglow-card');
   fake.states['sensor.afterglow_gallery']={state:'Painted hours',attributes:{label:'A bell in the fog',index:0,count:3,collections:['Pacific coast', 'Color and form', 'Color in concert', 'Fuji in blue', 'Modern masters', 'Monet • Haystacks', 'Monet • Water and light', 'Night garden', 'Painted hours', 'Paper tides', 'Paris to the coast', 'Salt air', 'Snow and mist', 'Soft signals', 'Sunday by the river', 'The Grand Tour', 'The great outdoors', 'Tidelands', 'Van Gogh', 'Water and Weather']}};
   fake.states['sensor.afterglow_living'].attributes.collection='Painted hours';
   document.body.style.paddingTop='56px';
   delete fake.states['sensor.afterglow_brightness_living'].attributes.levels;
   fake.callWS=async()=>({response:{status:200,content:{item:'a',rating:'normal',shuffle:[],collection:'Painted hours',living_minute:765,lamp:true,texture:55,levels:{morning:75,day:90,evening:55,night:30,glow:75,texture:55,direction:100,spread:100,warmth:100}}}});
   return c.refreshLight(true);
 });
 assert.equal(await card.getByRole('slider',{name:'Paint texture'}).inputValue(),'55');
 for(const name of ['Picture light','Paint texture','Direction','Warmth','Spread']){
   const control=card.getByRole('slider',{name});
   assert(await control.isEnabled());
   assert.equal(await control.getAttribute('max'),'200');
 }
 assert(await card.evaluate(()=>document.documentElement.scrollWidth<=360));
 await card.getByText(/Drawn 12:45/).waitFor();
 for(const [width,height] of [[1024,768],[1280,800],[1680,1050],[1920,1080],[1040,720]]){
   await card.setViewportSize({width,height});
   await card.evaluate(()=>Promise.all([...document.querySelector('afterglow-card').shadowRoot.querySelectorAll('img')].map(i=>i.decode())));
   const size=await card.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]);
   console.log(width,height,size);
   if(process.argv[3]) await card.screenshot({path:process.argv[3].replace('.jpg',width+'.jpg'),fullPage:true});
   assert.deepEqual(size,[width,height]);
 }
 await card.evaluate(()=>{
   const frame=document.querySelector('afterglow-card').frame;
   fake.callWS=async({service_data:{command}})=>{
     if(command?.action==='catalog')return {response:{status:200,content:{works:[
       {title:'Where the river bends',item:'river',collection:'Painted hours',index:2,count:4,public:false,rating:'love'},
       {title:'The monthly canvas',item:'monthly',collection:'Painted hours',index:3,count:4,public:true,rating:'normal'},
       {title:'Hidden',item:'hidden',collection:'Painted hours',rating:'hide'}]}}};
     if(command?.action==='hang')frame.item=command.item;
     if(command?.action==='keep')frame.kept=command.value;
     if(command?.action==='rate'){frame.rating=command.value;frame.loved=true}
     if(command?.action==='canvas')frame.edition=command.month;
     return {response:{status:200,content:frame}};
   };
 });
 await button('Find art').click();
 await card.getByLabel('Search art').fill('river painted');
 await card.locator('#plates button').first().waitFor();
 assert.match(await card.locator('#plates b').first().evaluate(el=>el.style.backgroundImage),/folio-hours/);
 assert.equal(await card.locator('#plates button').count(),1);
 await card.getByLabel('Search art').fill('');
 assert.equal(await card.locator('#plates button').count(),2);
 await card.selectOption('#filter','love');
 await button(/Where the river/).click();
 assert.equal(await card.evaluate(()=>document.querySelector('afterglow-card').frame.item),'river');
 await card.locator('#keep').click();
 await button('Release').waitFor();
 await card.locator('#book').click();
 await button('Love').click();
 assert.equal(await button('Love').getAttribute('aria-pressed'),'true');
 assert(await button('Play favorites').isEnabled());
 await card.selectOption('#edition',{index:1});
 await card.locator('#hangMonth').click();
 assert(await card.evaluate(()=>!!document.querySelector('afterglow-card').frame.edition));
 await card.setViewportSize({width:360,height:760});
 await card.evaluate(async()=>{
   window.mix=[];
   fake.callWS=async({domain,service,service_data})=>{
     if(domain==='rest_command')return {response:{status:200,content:{levels:{},shuffle:window.mix}}};
     calls.push([domain,service,service_data]);
     window.mix=service_data.collections||[];
     return {response:{accepted:true,room:service_data.room}};
   };
   await document.querySelector('afterglow-card').refreshLight(true);
 });
 const exact=name=>card.getByRole('button',{name,exact:true});
 await exact('Shuffle').click();
 assert(await exact('Play shuffle').isDisabled());
 await exact('Select all').click();
 await exact('Clear all').click();
 await exact('Van Gogh').click();
 await exact('Salt air').click();
 assert(await card.evaluate(()=>document.documentElement.scrollWidth<=360));
 await exact('Play shuffle').click();
 assert.deepEqual(await card.evaluate(()=>calls.at(-1)),['script','afterglow_shuffle',{collections:['Van Gogh','Salt air'],room:'living'}]);
 await exact('Edit shuffle').click();
 await exact('Salt air').click();
 await exact('Cancel').click();
 assert.equal(await exact('Salt air').getAttribute('aria-pressed'),'true');
 await exact('Van Gogh').click();
 assert.deepEqual(await card.evaluate(()=>calls.at(-1)),['script','afterglow_collection',{collection:'Van Gogh',room:'living'}]);
 await exact('Shuffle').waitFor();
 console.log('Shuffle selection, cancellation and return to single collection OK');
 console.log('Mock HA launch, confirmation, collection, postcard and mobile width OK');
 } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
