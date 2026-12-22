// Run from the project root with @napi-rs/canvas available.
// Use the TV's own crop, gain, strip renderer and visibility logic on the bundled files.
const {createCanvas,Image}=require('@napi-rs/canvas');
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const canvas=createCanvas(1920,1080),layer=createCanvas(1920,1080);
const source=fs.readFileSync('tv/app.js','utf8');
const painting=source.slice(source.indexOf('const windows'),source.indexOf('async function artwork'));
const makeRenderer=Function('canvas','$','window','room','document','request','URL','Image','setTimeout','clearTimeout',`
  let lamp=true, painted=null, current, epoch=0;
  ${painting}
  texture=75;
  return {
    impasto, reliefStrength,
    async show(view,full) {
      current=view; fill=full; clearRelief(); painted=view.item;
      if(reliefStrength(view)) await renderers.photo(view.item, epoch);
      illuminate();
      return paintBounds;
    }
  };
`);
let timer;
const tv=makeRenderer(canvas,()=>layer,{},'living',{hidden:false},async (_,file)=>fs.readFileSync(file),
  {createObjectURL:image=>image,revokeObjectURL(){}},
  Image,
  fn=>{timer=fn;return fn;},fn=>{if(timer===fn) timer=null;});
(async()=>{
  let count=0, skipped=0;
  for(const collection of fs.readdirSync('gallery')){
    const dir=path.join('gallery',collection);
    if(!fs.statSync(dir).isDirectory()) continue;
    for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.jpg'))){
      const label=file.slice(3,-4),item=path.join(dir,file),view={label,collection,item};
      assert(!tv.reliefStrength({...view,collection:'Personal'}));
      const strength=tv.reliefStrength(view);
      if(!strength){await tv.show(view,true);assert(layer.hidden);skipped++;continue;}
      assert(strength>0&&strength<=1);
      assert.equal(tv.reliefStrength({...view,label:label.normalize('NFD')}),strength);
      count++;
      for(const full of [true,false]){
        const [left,top,right,bottom]=await tv.show(view,full);
        assert(layer.hidden);
        while(timer){const step=timer;timer=null;step();}
        assert(!layer.hidden,item);
        const pixels=layer.getContext('2d').getImageData(0,0,1920,1080).data;
        let marks=0;
        for(let i=3;i<pixels.length;i+=4){
          if(!pixels[i]) continue;
          const x=(i>>2)%1920,y=Math.floor((i>>2)/1920);
          if(x<left||x>=right||y<top||y>=bottom) throw Error('Paint on mat: '+file);
          marks++;
        }
        assert(marks>0,item);
      }
    }
  }
  assert.equal(count,41);
  assert.equal(skipped,67);
  console.log(count+' paintings in both framing modes, '+skipped+' untouched images');
})().catch(e=>{console.error(e);process.exitCode=1});
