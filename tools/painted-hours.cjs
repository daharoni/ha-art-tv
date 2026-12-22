// Static editions for clients without the living renderer.
const {createCanvas}=require('@napi-rs/canvas'),fs=require('node:fs'),vm=require('node:vm');
const scene=createCanvas(1920,1080),dir='gallery/Painted hours';
const draw=vm.runInNewContext(fs.readFileSync('tv/weather.js','utf8')+'\n;({drawWeather,weatherTitles})');
fs.mkdirSync(dir,{recursive:true});
draw.weatherTitles.forEach((title,index)=>{
  const ctx=scene.getContext('2d');
  ctx.save();
  draw.drawWeather(scene,index,720);
  ctx.restore();
  fs.writeFileSync(dir+'/0'+(index+1)+' '+title+'.jpg',scene.toBuffer('image/jpeg',94));
});
const drawMonth=vm.runInNewContext(fs.readFileSync('tv/calendar.js','utf8')+'\ndrawMonth');
drawMonth(scene,'2026-12-31');
fs.writeFileSync(dir+'/04 The monthly canvas.jpg',scene.toBuffer('image/jpeg',94));
