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
