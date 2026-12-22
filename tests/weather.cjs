// Run with @napi-rs/canvas. The clock is the only changing input.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createCanvas}=require('@napi-rs/canvas'),{createHash}=require('node:crypto');
const draw=vm.runInNewContext(fs.readFileSync('tv/weather.js','utf8')+'\ndrawWeather');
const canvas=createCanvas(1920,1080),ctx=canvas.getContext('2d');
function frame(index,time){
  ctx.save();draw(canvas,index,time);ctx.restore();
  const pixels=ctx.getImageData(0,0,1920,1080).data;
  for(let k=3;k<pixels.length;k+=4)assert.equal(pixels[k],255);
  return createHash('sha256').update(pixels).digest('hex');
}
for(let i=0;i<3;i++){
  const morning=frame(i,600);
  assert.notEqual(frame(i,601),morning);
  assert.equal(frame(i,600),morning);
}
console.log('Three opaque paintings change with time and repeat exactly at the same minute');
const {drawMonth,almanac}=vm.runInNewContext(fs.readFileSync('tv/calendar.js','utf8')+'\n;({drawMonth,almanac})');
function month(date,sails){
  ctx.clearRect(0,0,1920,1080);drawMonth(canvas,date,sails);
  const pixels=ctx.getImageData(0,0,1920,1080).data;
  for(let i=3;i<pixels.length;i+=4)assert.equal(pixels[i],255);
  return createHash('sha256').update(pixels).digest('hex');
}
const end=month('2024-02-29');
assert.notEqual(month('2024-02-28'),end);
assert.notEqual(month('2025-02-28'),end);
assert.equal(month('2024-02-29'),end);
const sky={condition:'fog',sunrise:412,sunset:1013};
assert.equal(almanac('2026-12-21',412,sky).minute,360);
assert.equal(almanac('2026-12-21',1013,sky).minute,1080);
assert(almanac('2026-12-21',600,sky).mist>.9);
assert(almanac('2026-05-17',600).bloom>almanac('2026-12-21',600).bloom);
console.log('Season, solar anchors, fog and monthly replay OK');

assert.equal(month('2024-02-13',[14]),month('2024-02-13'));
assert.notEqual(month('2024-02-14',[14]),month('2024-02-14'));
assert.notEqual(month('2024-02-29',[14]),end);
