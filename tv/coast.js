// Deterministic, layered coastal prints. Draw only when the scene changes.
const prints = [
  ['First light','#839eb2','#ffdeb2','#fff4c2','#919999','#616f77','#45757a','#244a51','#163439'],
  ['The long afternoon','#679292','#f1d692','#fef1c6','#c29964','#9e654b','#478384','#344f47','#203936'],
  ['Home by dusk','#574f70','#ef9676','#ffdaa2','#916472','#604961','#374965','#25384e','#172c3d']
];
function paint(index) {
  const canvas = document.querySelector('canvas'), c = canvas.getContext('2d');
  const [,sky,haze,sun,far,near,sea,cliff,ink] = prints[index];
  let seed=81;
  function random(){ seed=seed*16807%2147483647; return seed/2147483647 }
  function wash(top,bottom,y,height){
    const g=c.createLinearGradient(0,y,0,y+height);
    g.addColorStop(0,top);g.addColorStop(1,bottom);
    c.fillStyle=g;c.fillRect(0,y,1920,height);
  }
  function shape(color,points){
    c.fillStyle=color;c.beginPath();
    points.forEach(([x,y])=>c.lineTo(x,y));c.closePath();c.fill();
  }
  function ridge(color,points){
    const edge=[];
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1], [xx,yy]=points[i], steps=Math.ceil(Math.abs(xx-x)/6);
      for(let j=0;j<steps;j++){
        const t=j/steps;
        edge.push([x+(xx-x)*t,y+(yy-y)*t+random()*5+3*Math.sin(j*.3)]);
      }
    }
    edge.push(points[points.length-1]);shape(color,edge);
  }
  wash(sky,haze,0,610);
  const x=[1330,1190,1250][index], y=[380,249,490][index];
  c.fillStyle=sun;c.beginPath();c.arc(x,y,92,0,2*Math.PI);c.fill();
  ridge(far,[[0,395],[355,485],[550,445],[870,580],[1130,555],[1440,575],[1780,448],[1920,477],[1920,610],[0,610]]);
  ridge(near,[[0,357],[150,381],[355,490],[450,489],[660,554],[1030,610],[0,610]]);
  wash(sea,ink,606,474);
  for(let i=0;i<2600;i++){
    const d=random(), a=random()*1920;
    c.fillStyle=Math.abs(a-x)<(20+d*215)*random()?sun:haze;
    c.globalAlpha=c.fillStyle === sun ? .5 : random()*.18;
    c.fillRect(a,606+474*d,3+random()*(30+100*d),1+3*d);
  }
  c.globalAlpha=1;
  ridge(cliff,[[1920,474],[1740,541],[1680,624],[1518,652],[1450,686],[1328,715],[1920,718]]);
  c.save();
  c.translate([-350,0,370][index],[12,0,25][index]);
  shape(ink,[[1060,766],[1132,766],[1120,775],[1070,775]]);
  shape(sun,[[1098,678],[1098,760],[1060,760]]);
  shape(haze,[[1103,702],[1126,759],[1103,759]]);
  c.restore();
  ridge(cliff,[[0,496],[243,562],[460,730],[633,767],[677,851],[930,898],[1080,985],[1450,1080],[0,1080]]);
  function pine(x,y,h){
    c.fillStyle=ink;c.fillRect(x-3,y-h,6,h+12);
    for(let j=0;j<18;j++){
      const t=random(),w=h*(.04+.14*t);
      c.beginPath();c.ellipse(x+(random()-.5)*w,y-h+t*h*.74,w,h*.085,0,0,Math.PI*2);c.fill();
    }
  }
  ridge(ink,[[0,807],[122,721],[330,782],[534,919],[740,958],[1045,1080],[0,1080]]);
  for(const tree of [[42,797,353],[156,770,423],[250,809,240],[302,824,330],[395,885,169],[588,988,138]]) pine(...tree);
  ridge(ink,[[1265,1080],[1535,973],[1730,943],[1920,830],[1920,1080]]);
  const pixels=c.getImageData(0,0,1920,1080), a=pixels.data;
  for(let k=0;k<a.length;k+=4){
    const n=(random()+random()-1)*19;a[k]+=n;a[k+1]+=n;a[k+2]+=n;
  }
  c.putImageData(pixels,0,0);
}
