// Soft signals. Original full-bleed digital prints, rendered once per edition.
const {createCanvas} = require('@napi-rs/canvas');
const fs = require('node:fs');
const folder = '.local/art/Soft signals';
fs.mkdirSync(folder,{recursive:true});
const board=createCanvas(3840,2160), c=board.getContext('2d');
c.scale(2,2);
const pi=Math.PI;
let seed=43;
function random(){seed=seed*16807%2147483647;return seed/2147483647}
function disc(x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*pi);c.fill();
}
function paper(color){c.fillStyle=color;c.fillRect(0,0,1920,1080)}
function save(name,grain){
  const data=c.getImageData(0,0,3840,2160), pixels=data.data;
  for(let i=0;i<pixels.length;i+=4){
    const n=(random()+random()-1)*grain;
    for(let k=0;k<3;k++) pixels[i+k]+=n;
  }
  c.save();c.resetTransform();c.putImageData(data,0,0);c.restore();
  fs.writeFileSync(folder+'/'+name+'.jpg',board.toBuffer('image/jpeg',94));
}
paper('#eee4cd');
disc(1270,412,314,'#e84320');
for(let j=0;j<122;j++){
  c.beginPath();
  for(let x=-5;x<=1930;x+=5){
    const y=540+6*j+134*Math.sin(x*.0039+j*.012-2.7)+75*Math.cos(x*.006-j*.015);
    c.lineTo(x,y);
  }
  c.lineWidth=3.4+2.5*Math.cos(j*.072);c.strokeStyle='#113341';c.stroke();
}
save('01 Undertow',15);
paper('#cb5b35');
c.fillStyle='#e8c068';c.fillRect(0,0,772,1080);
disc(772,502,486,'#122c45');
c.fillStyle='#122c45';c.fillRect(286,502,972,578);
c.fillStyle='#e7ddc4';c.fillRect(772,502,972,578);
disc(1258,502,486,'#e7ddc4');
c.fillStyle='#e7ddc4';c.fillRect(772,0,972,502);
disc(1258,502,486,'#122c45');
c.fillStyle='#e7ddc4';c.fillRect(772,502,972,578);
disc(1258,502,312,'#cb5b35');
c.fillStyle='#122c45';c.fillRect(946,502,624,578);
disc(1258,502,155,'#e8c068');
for(let r=50;r<=455;r+=14){
  c.lineWidth=4;c.strokeStyle='#e7ddc4';c.beginPath();c.arc(772,502,r,pi,1.5*pi);
  c.lineTo(772,0);c.stroke();
  c.fillStyle='#e7ddc4';c.fillRect(772-r-2,502,4,578);
}
save('02 A door left open',23);
paper('#110f26');
c.globalCompositeOperation='lighter';
for(let i=0;i<420;i++){
  const t=i/420, a=t*2*pi;
  c.beginPath();
  c.ellipse(960+360*Math.cos(a),540+86*Math.sin(a*2),480,236+136*Math.cos(a),.51*Math.sin(a),0,pi*2);
  c.strokeStyle='hsla('+(159+t*200)+',78%,60%,.42)';c.lineWidth=1.3;c.stroke();
}
c.globalCompositeOperation='source-over';
disc(960,540,44,'#ffce83');
save('03 A very small star',6);
