// Optional. Run from project root with a fresh local demo and @napi-rs/canvas installed. This changes demo state.
const {createCanvas,loadImage}=require('@napi-rs/canvas'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const canvas=createCanvas(1920,1080), nodes={canvas,'#boost':{style:{}},'#relief':{style:{},hidden:true},'#shade':{style:{}},'#lamp':{style:{}},'.stamp canvas':createCanvas(152,180)},events={};
canvas.style={};
global.document={hidden:false, querySelector:key=>nodes[key]??={hidden:true}, addEventListener:(k,func)=>events[k]=func};
global.window={screenConfig:{base:"http://127.0.0.1:8787",key:"demo",room:"family"}};
global.location={search:""};
const dims=[];
global.Image=function(){const image=new (require('@napi-rs/canvas').Image)();
 const desc=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(image),'src');
 Object.defineProperty(image,'src',{set(url){fetch(url).then(r=>r.arrayBuffer()).then(b=>desc.set.call(image,Buffer.from(b)))}});return image};
vm.runInThisContext(fs.readFileSync('tv/coast.js','utf8'));
vm.runInThisContext(fs.readFileSync('tv/tidelands.js','utf8'));
vm.runInThisContext(fs.readFileSync('tv/calendar.js','utf8'));
vm.runInThisContext(fs.readFileSync('tv/weather.js','utf8'));
vm.runInThisContext(fs.readFileSync('tv/app.js','utf8'));
const pause=ms=>new Promise(r=>setTimeout(r,ms)), press=keyCode=>events.keydown({keyCode,preventDefault(){}});
async function settle(){for(let i=0;i<180 && (pending||busy||queue.length);i++) await pause(25);assert.equal(pending,null);assert.equal(current.item,painted)}
(async()=>{
await settle();assert.equal(current.collections.length,20);
press(40);press(40);press(13);await settle();assert.equal(nodes.nav.className,'hung');console.log(nodes['#tag2'].textContent);
press(13);press(13);await settle();assert.equal(current.paused,true);
press(13);await settle();assert.equal(current.paused,false);
let count=0;
for(const collection of current.collections){
 await sync({action:'select',collection});await settle();
 for(let i=0;i<current.count;i++){
  assert.equal(Number.isInteger(report().livingMinute),['Tidelands','Painted hours'].includes(collection),current.label);
  assert.equal(current.index,i);count++;
  if(i+1<current.count){press(39);await settle()}
 }
}
assert.equal(count,111);console.log('Rendered',count);
const control=async(command)=>await(await fetch(window.screenConfig.base+'/control/family',{method:command?'POST':'GET',headers:{Authorization:'Bearer demo'},body:JSON.stringify(command)})).json();
hideInfo();press(13);press(40);press(13);await settle();
assert((await control()).kept);
press(40);press(39);press(13);await settle();
assert.equal((await control()).rating,'love');
const id=(await control({action:'postcard',text:'Dinner?'})).pending;
await sync();await sync();assert.equal((await control()).showing,id);
press(13);await settle();assert.equal((await control()).acknowledged,id);assert.equal(nodes.main.className,'received');
await pause(1250);assert(nodes.main.hidden);console.log('Postcard confirmed and closed');
await sync({action:'select',collection:'Pacific coast'});await settle();
document.hidden=true;events.visibilitychange();await pause(100);assert.equal((await control()).active,false);console.log('Hidden state received');process.exit();
})().catch(e=>{console.error(e.message,e.stack.slice(-250));process.exit(1)})
