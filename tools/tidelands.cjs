// Static editions for clients without the living renderer.
const {createCanvas}=require('@napi-rs/canvas'),fs=require('node:fs'),vm=require('node:vm');
const scene=createCanvas(1920,1080),dir='gallery/Tidelands';
const draw=vm.runInNewContext(fs.readFileSync('tv/tidelands.js','utf8')+'\n;({drawTidelands,tidalTitles})');
fs.mkdirSync(dir,{recursive:true});
draw.tidalTitles.forEach((title,index)=>{
  const ctx=scene.getContext('2d');
  ctx.save();
  draw.drawTidelands(scene,index,720);
  ctx.restore();
  fs.writeFileSync(dir+'/0'+(index+1)+' '+title+'.jpg',scene.toBuffer('image/jpeg',94));
});
