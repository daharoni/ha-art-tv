// Build a self-contained Mac preview. Only bundled public works go into it.
const fs=require('node:fs'),{createCanvas,loadImage}=require('@napi-rs/canvas');
const read=f=>fs.readFileSync(f,'utf8');
(async()=>{
  const shows={}, images={};
  for(const name of ['Tidelands','Paper tides','Monet • Haystacks','Van Gogh','Painted hours','Water and Weather']){
    const folder='gallery/'+name;
    shows[name]=[];
    for(const file of fs.readdirSync(folder).filter(f=>f.endsWith('.jpg')).sort()){
      const item='item'+Object.keys(images).length;
      shows[name].push({item,label:file.slice(3,-4).normalize('NFC')});
      const pic=await loadImage(folder+'/'+file);
      if(name==='Paper tides'||name==='Water and Weather'){
        const page=createCanvas(1920,Math.round(1920*pic.height/pic.width));
        page.getContext('2d').drawImage(pic,0,0,1920,page.height);
        images[item]=page.toBuffer('image/jpeg',91).toString('base64');
      }else images[item]=fs.readFileSync(folder+'/'+file,'base64');
    }
  }
  const scripts=['coast','tidelands','calendar','weather','app'].map(name=>read('tv/'+name+'.js')).join('\n');
  const tv=read('tv/index.html').split('<script src="settings.js">')[0]+
    '<script>window.screenConfig={base:"",key:"studio",room:"living",get previewMinute(){return window.studioMinute}}; window.fetch=parent.previewFetch;'+
    scripts+'\nwindow.refreshWall=()=>sync();</script></body></html>';
  const html=read('tools/studio.html').replace('/* bundle */',()=> 'const bundle='+JSON.stringify({shows,images,tv}).replaceAll('<','\\u003c')+';');
  fs.mkdirSync('.local',{recursive:true});
  fs.writeFileSync('.local/Afterglow.html',html);
})().catch(e=>{console.error(e);process.exitCode=1});
