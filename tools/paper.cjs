// Original cut-paper collages. Run at the repository root with @napi-rs/canvas.
const {createCanvas,Path2D}=require('@napi-rs/canvas'), fs=require('node:fs');
const dir='gallery/Paper tides';
fs.mkdirSync(dir,{recursive:true});
const page=createCanvas(3840,2160), c=page.getContext('2d');
c.scale(2,2);
let seed=371;
function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
const cream='#efe2c3', chalk='#f9efd8', red='#cf4827', gold='#e9a72d', ink='#172c38',
  lake='#245559', jade='#77a699', peach='#ef9873', cobalt='#214886', plum='#58283d';
function sheet(color){c.fillStyle=color;c.fillRect(0,0,1920,1080)}
function cut(color,path,lines=0,angle=0){
  c.save(); c.fillStyle=color;
  const p=typeof path==='string'?new Path2D(path):path;
  c.shadowColor='#300f0942'; c.shadowOffsetX=3;c.shadowOffsetY=8;c.shadowBlur=13;
  c.fill(p); c.shadowColor='transparent'; c.clip(p);
  c.strokeStyle='#fff4ce88'; c.lineWidth=2;c.stroke(p);
  if(lines){
    c.translate(960,540); c.rotate(angle);
    c.strokeStyle=lines>0?'#fff2d995':'#14293188';c.lineWidth=2.8;
    for(let y=-1200;y<1200;y+=Math.abs(lines)){
      c.beginPath();c.moveTo(-1200,y);
      c.bezierCurveTo(-500,y+8*rnd(),500,y-9*rnd(),1200,y+7*rnd());c.stroke();
    }
  }
  c.restore();
}
function disc(color,x,y,r,...pattern){
  const p=new Path2D(); p.arc(x,y,r,0,2*Math.PI);cut(color,p,...pattern);
}
function torn(color,points){
  const p=new Path2D(); p.moveTo(...points[0]);
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],[u,v]=points[i], n=Math.ceil(Math.hypot(u-x,v-y)/2);
    let offset=0;
    for(let j=1;j<=n;j++){
      offset=.86*offset+(rnd()-.5)*3;
      p.lineTo(x+(u-x)*j/n,y+(v-y)*j/n+offset);
    }
  }
  p.lineTo(1940,1140);p.lineTo(-20,1140);p.closePath();cut(color,p);
}
function save(name){
  // Grain belongs to the print. A small fiber casts a second, pale edge.
  const img=c.getImageData(0,0,3840,2160),d=img.data;
  for(let i=0;i<d.length;i+=4){
    const n=(rnd()+rnd()-1)*22;
    d[i]+=n;d[i+1]+=n;d[i+2]+=n;
  }
  c.putImageData(img,0,0);
  c.lineWidth=.5;
  for(let i=0;i<44000;i++){
    const x=rnd()*1920,y=rnd()*1080;
    c.strokeStyle=i%2?'#fff9d52e':'#190e031c';
    c.beginPath();c.moveTo(x,y);c.lineTo(x+5*rnd(),y+2*rnd()-1);c.stroke();
  }
  fs.writeFileSync(dir+'/'+name+'.jpg',page.toBuffer('image/jpeg',91));
}
sheet(cream);
disc(red,1320,370,282);
cut(jade,'M-30 160 Q410 40 637 518 T1320 880 L1320 1160 H-30Z');
disc(lake,420,825,475,13,-.7);
torn(cobalt,[[-40,910],[350,780],[865,645],[1340,540],[1970,500]]);
cut(ink,'M450 1120 Q1230 530 1960 557 V1120Z');
cut(chalk,'M966 716 Q1110 516 1100 299 L1150 672Z');
save('01 Passage');
sheet('#e9b795');
cut(plum,'M-40 -30 H1030 Q1190 350 970 440 Q330 645 405 1130 H-40Z');
disc(gold,923,563,393);
cut(red,'M1500 -45 H1960 V1140 H1040 Q1510 650 1500 -45Z',14,.38);
cut(ink,'M-30 240 Q280 200 532 631 Q680 890 1130 1130 H-30Z');
disc(chalk,1562,224,62);
torn(peach,[[-20,1130],[755,890],[1215,839],[1930,620]]);
save('02 Apricot hour');
sheet('#a3c8c2');
disc(chalk,1070,549,487);
cut(cobalt,'M-20 -20 H600 Q350 500 795 740 Q1060 900 1390 1120 H-20Z');
cut(lake,'M1980 150 C1180 250 1740 895 450 1100 H1980Z');
cut(jade,'M1300 -30 C930 100 1040 600 620 740 C1080 690 1130 80 1740 -30Z',10,1.14);
disc(red,827,595,105);
cut(ink,'M-30 550 Q320 510 499 850 T1120 1150 H-30Z',17,-.1);
save('03 A stone skips twice');
sheet('#e8d6b5');
disc(ink,995,502,454);
disc(gold,1009,442,254,10,0);
cut(cream,'M-30 876 L1090 284 L970 1120 H-30Z');
cut(red,'M1420 -40 L1250 885 L1800 1150 H1980 V-40Z');
torn(lake,[[-20,410],[285,612],[816,790],[1260,815],[1960,1080]]);
cut(ink,'M-45 525 Q470 1090 1320 1120 H-45Z');
disc(chalk,305,230,36);
save('04 The keeper');
