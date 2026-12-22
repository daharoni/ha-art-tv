// Generate only public collection covers for the Home Assistant dashboard.
// Run from the repo root with @napi-rs/canvas, passing the output directory.
const {createCanvas, loadImage} = require('@napi-rs/canvas');
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const out = process.argv[2];
if (!out) throw Error('Provide a directory for the dashboard covers');
fs.mkdirSync(out, {recursive:true});
const scene = createCanvas(1920,1080);
const paint=vm.runInNewContext(fs.readFileSync('tv/coast.js','utf8')+'\npaint', {
  document:{querySelector:()=>scene}
});
function save(image,name,width) {
  const thumb = createCanvas(width,width*9/16);
  const scale=Math.max(thumb.width/image.width,thumb.height/image.height);
  const w=image.width*scale,h=image.height*scale;
  thumb.getContext('2d').drawImage(image,(thumb.width-w)/2,(thumb.height-h)/2,w,h);
  fs.writeFileSync(path.join(out,name+'.jpg'),thumb.toBuffer('image/jpeg',88));
}
paint(0);
save(scene,'coast',1440);
// One vertical contact strip per public collection, never read personal files.
async function strip(name,count,get){
  const sheet=createCanvas(320,count*180),ctx=sheet.getContext('2d');
  for(let i=0;i<count;i++){
    const source=await get(i),scale=Math.max(320/source.width,180/source.height);
    const w=320/scale,h=180/scale;
    ctx.drawImage(source,(source.width-w)/2,(source.height-h)/2,w,h,0,180*i,320,180);
  }
  fs.writeFileSync(path.join(out,'folio-'+name+'.jpg'),sheet.toBuffer('image/jpeg',84));
}
(async()=>{
  const index={};
  await strip('coast',3,i=>{paint(i);return scene});
  for(const [folder,name] of Object.entries({'Water and Weather':'weather','Painted hours':'hours','Paper tides':'paper','Tidelands':'tidelands','Monet • Haystacks':'wheat','Van Gogh':'crows','Modern masters':'modern','Soft signals':'sun',
    'Fuji in blue':'fuji','Snow and mist':'mist','Salt air':'sail','Monet • Water and light':'pond','Night garden':'garden',
    'Color in concert': 'concert', 'Paris to the coast': 'harbor', 'The great outdoors': 'autumn', 'The Grand Tour': 'venice', 'Sunday by the river': 'sunday', 'Color and form': 'hills'})){
    const dir=path.join('gallery',folder);
    const files=fs.readdirSync(dir).filter(n=>n.endsWith('.jpg')).sort();
    index[name]=files.map(f=>f.slice(3,-4).normalize('NFC'));
    await strip(name,files.length,i=>loadImage(path.join(dir,files[i])));
    const file=files.find(f=>f.startsWith(name==='weather'?'09 ':'01 '));
    save(await loadImage(path.join(dir,file)),name,560);
  }
  fs.writeFileSync(path.join(out,'folio-index.json'),JSON.stringify(index));
})();
