// Offline three-way comparisons from the bundled public gallery.
// Optional argument: private JSON with initial picks. Never saved in the gallery.
const fs=require('node:fs'),{createCanvas,loadImage}=require('@napi-rs/canvas');
const rounds=[
 ['First impressions','Monet • Water and light:1','Paper tides:1','Snow and mist:1'],
 ['Water','The great outdoors:4','Color and form:2','Paris to the coast:6'],
 ['Stylized landscapes','Fuji in blue:2','Tidelands:2','Color and form:5'],
 ['Abstraction','Color in concert:1','Paper tides:2','Soft signals:1'],
 ['The garden','Night garden:3','Van Gogh:3','Paris to the coast:4'],
 ['Color and energy','Modern masters:2','Color in concert:6','Color and form:3'],
 ['Structure and gesture','Modern masters:3','Color in concert:5','Modern masters:1'],
 ['Waterfronts','Monet • Water and light:2','Sunday by the river:1','Salt air:3'],
 ['Evening','Soft signals:3','The Grand Tour:3','Tidelands:3'],
 ['The city','Paris to the coast:2','The Grand Tour:5','The Grand Tour:2'],
 ['When the sun is low','Monet • Haystacks:4','Tidelands:1','The great outdoors:3'],
 ['A final surprise','Color and form:6','Van Gogh:1','Color in concert:3']
];
// Preserve the actual TV fill framing, including the original matted set.
const source=fs.readFileSync('tv/app.js','utf8');
const windowFor=Function('canvas',source.slice(source.indexOf('const windows'),source.indexOf('const framingKey'))+
  source.slice(source.indexOf('function pictureWindow'),source.indexOf('// A photograph'))+';return pictureWindow')({width:1920,height:1080});
(async()=>{
 const page=createCanvas(960,540),ctx=page.getContext('2d');
 const sets=[];
 for(const [theme,...choices] of rounds){
   const works=[];
   for(const id of choices){
     const [collection,index]=id.split(':'),dir='gallery/'+collection;
     const file=fs.readdirSync(dir).find(f=>f.startsWith(index.padStart(2,'0')+' '));
     const label=file.slice(3,-4).normalize('NFC'),pic=await loadImage(dir+'/'+file);
     ctx.drawImage(pic,...windowFor(pic,label,true),0,0,960,540);
     works.push({id,label,collection,src:page.toDataURL('image/jpeg',.91)});
   }
   sets.push({theme,works});
 }
 const picks=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):[];
 const data=JSON.stringify({sets,picks}).replaceAll('<','\\u003c');
 const html=fs.readFileSync('tools/tasting.html','utf8').replace('/* data */',()=> 'const data='+data+';');
 fs.mkdirSync('.local',{recursive:true});
 fs.writeFileSync('.local/Art tasting.html',html);
})().catch(e=>{console.error(e);process.exitCode=1});
