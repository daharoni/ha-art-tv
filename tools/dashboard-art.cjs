// Generate only public collection covers for the Home Assistant dashboard.
// Run from the repo root with @napi-rs/canvas, passing the output directory.
const {createCanvas, loadImage} = require('@napi-rs/canvas');
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const out = process.argv[2];
if (!out) throw Error('Provide a directory for the dashboard covers');
fs.mkdirSync(out, {recursive:true});
const scene = createCanvas(1920,1080);
vm.runInNewContext(fs.readFileSync('tv/coast.js','utf8')+'\npaint(0)', {
  document:{querySelector:()=>scene}
});
function save(image,name,width) {
  const thumb = createCanvas(width,width*9/16);
  thumb.getContext('2d').drawImage(image,0,0,thumb.width,thumb.height);
  fs.writeFileSync(path.join(out,name+'.jpg'),thumb.toBuffer('image/jpeg',88));
}
save(scene,'coast',1440);
(async()=>{
  for(const [folder,name] of Object.entries({'Monet • Haystacks':'wheat','Van Gogh':'crows','Modern masters':'modern','Soft signals':'sun',
    'Fuji in blue':'fuji','Snow and mist':'mist','Salt air':'sail','Monet • Water and light':'pond','Night garden':'garden'})){
    const dir=path.join('gallery',folder);
    const file=fs.readdirSync(dir).find(f=>f.startsWith('01 '));
    save(await loadImage(path.join(dir,file)),name,560);
  }
})();
