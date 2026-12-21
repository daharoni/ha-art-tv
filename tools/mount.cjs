// Optional offline 4K export. Run from project root with @napi-rs/canvas installed.
const {createCanvas, loadImage} = require('@napi-rs/canvas');
const fs = require('node:fs'), path = require('node:path');
const {execFileSync} = require('node:child_process');
const works = require('./museum.json');
const canvas = createCanvas(3840,2160), c = canvas.getContext('2d');
const cache = process.argv[2] || '.local/originals';
fs.mkdirSync(cache,{recursive:true});
async function mount(work) {
  const source = path.join(cache,work.id + path.extname(work.image));
  if (!fs.existsSync(source)) {
    execFileSync('curl',['--fail','-LsS','--retry','2',work.image,'-o',source+'.part']);
    fs.renameSync(source+'.part',source);
  }
  const image = await loadImage(source);
  const scale = Math.min(1,3520/image.width,1920/image.height);
  const w = Math.round(image.width*scale), h = Math.round(image.height*scale);
  const x = Math.round((3840-w)/2), y = Math.round((2160-h)/2);
  // The window is cut to the painting's aspect ratio. No source pixels are cropped.
  const dark = ['met','crows','100191','144467'].includes(work.id);
  c.fillStyle = dark ? '#262927' : '#e8e1d2';
  c.fillRect(0,0,3840,2160);
  c.fillStyle = dark ? '#746e62' : '#c9c0ae';
  c.fillRect(x-6,y-6,w+12,h+12);
  c.fillStyle = dark ? '#514f47' : '#fff9eb';
  c.fillRect(x-3,y-3,w+9,h+9);
  c.imageSmoothingQuality = 'high';
  c.drawImage(image,x,y,w,h);
  const dir = path.join('.local/art',work.group);
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,work.filename), canvas.toBuffer('image/jpeg',95));
  console.log('| [' + work.title + '](' + work.source + ') | ' + work.artist + ' | ' + work.date +
    ' | '+ image.width + ' × ' + image.height + ' | '+ w + ' × ' + h + ' |');
}
(async()=>{for(const work of works) await mount(work)})();
