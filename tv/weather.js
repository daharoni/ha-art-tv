// Three imaginary waterfronts. Geometry and brush marks stay registered as
// the light moves. The almanac supplies local solar time and a seasonal palette.
const weatherTitles=['A bell in the fog','Sails after rain','Where the river bends'];
// Tools can finish a frame immediately. The TV consumes the same sequence
// in short turns, retaining the previous painting until the final brush mark.
function drawWeather(...args){
  const it=weatherLayers(...args);
  while(!it.next().done){}
}
function* weatherLayers(canvas,index,minutes,season={}){
  const {summer=.5,bloom=1,autumn=0,mist=0,cloud=0,rain=0}=season;
  minutes=season.minute ?? minutes;
  const c=canvas.getContext('2d'),w=1920,h=1080,t=minutes*Math.PI/720;
  const sun=(1-Math.cos(t))/2, dusk=Math.sin(t)**6, wind=Math.sin(t*2+.7);
  let state=633+index;
  function r(){state=state*16807%2147483647;return state/2147483647}
  function tint(n,d,e) {
    const channel=i=>{
      const read=s=>parseInt(s.substring(i,i+2),16);
      const base=(read(n)*(1-sun)+read(d)*sun)*(1-dusk)+read(e)*dusk;
      const overcast=[122,143,156][i/2]*(.45+.55*sun);
      return Math.round(base+(overcast-base)*(.36*cloud+.14*rain));
    };
    return 'rgb('+[0,2,4].map(channel)+')';
  }
  const sky=tint('22203e',['8a9eb4','69a1b0','839eaf'][index],'8e6e94'),
    pearl=tint('76718d',['f7d8ac','fff2cc','e6e0b9'][index],'ffae73'),
    silver=tint('c4bab1','fff7db','ffd388'), deep=tint('111832','264d5e','483453'),
    rose=tint('955973','c36846','e05342'),leaf=tint('223344','516845','594553'),
    sea=tint('243454',['70879e','1b777f','385f63'][index],'595578');
  const frost=tint('3e415c','adb8c0','996c78'),canopy=tint('223439','568032','875331');
  const ochre=tint('55343c','c67a32','a54f38');
  // A high winter river gives way to a lower bank and leafy shallows in summer.
  const horizon=[610,490,Math.round(440+78*(summer-.5))][index],sx=[1340,535,960][index]+245*Math.sin(t+1);
  function wash(y,bottom,a,b){
    const g=c.createLinearGradient(0,y,0,bottom);g.addColorStop(0,a);g.addColorStop(1,b);
    c.fillStyle=g;c.fillRect(0,y,w,bottom-y);
  }
  function patch(x,y,rx,ry,color,alpha=1,angle=0){
    c.fillStyle=color;c.globalAlpha=alpha;c.beginPath();c.ellipse(x,y,rx,ry,angle,0,Math.PI*2);c.fill();
  }
  function shape(color,alpha,...pts){
    c.globalAlpha=alpha;c.fillStyle=color;c.beginPath();pts.forEach(([x,y])=>c.lineTo(x,y));c.closePath();c.fill();
  }
  wash(0,horizon,sky,pearl);
  for(let j=0;j<175;j++){
    const y=r()*horizon;
    patch(r()*w+wind*65,y,30+r()*260,9+r()*60,j%3===0?sky:pearl,.035+r()*.065,-.09);
  }
  for(let j=10;j>0;j--)patch(sx,255+60*Math.cos(t),j*41,j*32,silver,.047);
  if(!index)patch(sx,255+60*Math.cos(t),47,47,silver,.85*(1-cloud));
  for(let j=0;j<120;j++){
    const x=r()*w,k=10+r()*86;
    c.fillStyle=deep;c.globalAlpha=.08+r()*.14;
    if(index===0)c.fillRect(x,horizon-k-125,26+r()*110,250);
    else patch(x,horizon-24,110,k*(.4+Math.cos(x/280)**2),sea,.21);
  }
  if(index===0){
    for(let j=0;j<9;j++){
      const x=100+r()*1700,y=200+r()*160;
      shape(deep,.28,[x,y],[x+9,y],[x+17,460],[x-8,460]);
      for(let k=0;k<19;k++)patch(x+k*(6+wind),y-k*4,10+k*2,12+k,sky,.065);
    }
    // A receding viaduct with sky visible through the spans.
    c.fillStyle=deep;c.globalAlpha=.68;c.beginPath();
    c.moveTo(-50,378);c.lineTo(1970,478);c.lineTo(1970,horizon);
    let x=1970;
    for(const width of [210,245,295,350,430,540]){
      const top=445+x*.045;
      c.lineTo(x-32,horizon);c.bezierCurveTo(x-34,top,x-width+24,top,x-width+20,horizon);
      x-=width;
    }
    c.closePath();c.fill();
    for(let x=10;x<w;x+=116){
      c.fillStyle=deep;c.globalAlpha=.65;c.fillRect(x,350+.05*x,4,42);
      patch(x,350+.05*x,7,6,silver,.9);
    }
  }else if(index===1){
    shape(leaf,.86,[0,194],[180,271],[321,375],[707,435],[1102,489],[0,513]);
    for(let j=0;j<72;j++){
      const x=r()*790,y=332+x*.15+r()*38;
      c.fillStyle=[rose,pearl,silver,deep][j%4];c.globalAlpha=.83;
      c.fillRect(x,y,14+r()*49,12+r()*30);
    }
  }else{
    for(let i=0;i<2100;i++){
      const x=r()*2120-100,b=1-Math.exp(-((x-1150)**2)/105000);
      const y=horizon-r()*b*(410+100*Math.cos(x/91));
      const rank=(i*137%211)/211;
      let hue=[leaf,deep,deep,sea,pearl][i%5];
      if(i%5<3){
        if(rank<autumn)hue=ochre;
        else if(rank<summer*.65)hue=canopy;
        else if(rank>.6+summer*.55)hue=frost;
      }
      patch(x,y,24+r()*62,10+r()*45,hue,.2+r()*.47);
    }
  }
  // Haze gathers around the far bank and goes into its reflection.
  c.globalAlpha=.64*mist;
  wash(0,horizon,'transparent',pearl);
  c.globalAlpha=1;wash(horizon,h,pearl,sea);
  // Reflect a frozen copy of the shoreline, then break up its verticals.
  yield;
  const mirror=c.getImageData(0,0,w,horizon);
  const reflected=c.getImageData(0,horizon,w,h-horizon);
  for(let j=0;j<h-horizon;j++){
    const k=Math.floor(horizon-1-j*(horizon-1)/(h-horizon)),dx=Math.round((r()-.5)*(12+j*.14)+wind*7*Math.sin(j*.15));
    const offset=(k*w+Math.max(0,dx))*4;
    reflected.data.set(mirror.data.subarray(offset,offset+(w-Math.abs(dx))*4),(j*w+Math.max(0,-dx))*4);
  }
  c.putImageData(reflected,0,horizon);
  c.globalAlpha=.46;wash(horizon,h,sky,sea);
  for(let j=0;j<4900;j++){
    const x=r()*w,y=horizon+r()*(h-horizon),f=(y-horizon)/600;
    const a=Math.exp(-(((x-sx)/(65+f*220))**2));
    patch(x,y,3+r()*(9+f*48),.6+r()*4,j%3?[deep,sea,sky,pearl][j%4]:silver,.06+r()*.28+a*(j%3?0:.44),.045*Math.sin(y*.04+t));
  }
  if(index===1){
    for(const [x,y,size] of [[1220,728,1],[1555,580,.52],[900,522,.25],[479,614,.35]]){
      const a=y-size*442;
      shape(deep,.94,[x-size*168,y],[x+size*115,y-4],[x+size*59,y+size*32],[x-size*125,y+size*30]);
      shape(silver,.97,[x,a],[x-5,y-24*size],[x-163*size,y-37*size]);
      shape(pearl,.9,[x+6,a+97*size],[x+14,y-27*size],[x+121*size,y-38*size]);
      shape(rose,.96,[x,a],[x-71*size,a+15],[x,a+27]);
      c.fillStyle=deep;c.fillRect(x,a-8,4,y-a);
      for(let j=0;j<360;j++){
        const d=r()*420*size;
        patch(x+(r()-.6)*(285*size-.48*d)+wind*18,y+33*size+d,2+r()*31,1+r()*4,j%4?silver:deep,.1+r()*.36);
      }
    }
  }
  if(index===2){
    for(let i=0;i<650;i++){
      const x=r()*w,y=horizon+120+r()*545;
      if(y<910+120*(.5-summer)-270*Math.cos(x*.005+1.2)+50*Math.sin(x/57))continue;
      patch(x,y,8+r()*52,2+r()*14,[leaf,sea,deep,pearl][i%4],.75);
      if(i%7===0){
        const open=Math.max(0,Math.min(1,4*(bloom-(i*59%101)/136)));
        if(open)patch(x,y-10,20*open,10*open,i%2?silver:rose,.96);
      }
    }
  }
  if(rain){
    const saved=state;
    for(let j=0;j<850;j++){
      const x=r()*w,y=horizon+r()*(h-horizon);
      patch(x,y,4+32*r(),1+3*r(),silver,rain*.34);
    }
    state=saved;
  }
  // Lay down short, seeded broken-color strokes sampled from the underpainting.
  yield;
  const rgb=c.getImageData(0,0,w,h).data;
  c.lineCap='round';
  for(let j=0;j<49000;j++){
    if(j%384===0)yield;
    const x=r()*w,y=r()*h,water=y>=horizon,small=j>33000;
    const k=4*(Math.floor(x)+Math.floor(y)*w),v=(r()-.5)*57,b=(r()-.5)*43;
    const length=(small?3:11)+r()*(small?10:41),slope=water ? .06*Math.sin(y/13+t):.32*Math.sin(x/80+y/140)-.22;
    const dy=slope*length+(r()-.5)*(water?6:14);
    c.strokeStyle='rgb('+Math.round(rgb[k]+v+b)+','+Math.round(rgb[k+1]+v)+','+Math.round(rgb[k+2]+v-b)+')';
    c.globalAlpha=small ? .46:.33;c.lineWidth=1+r()*(small?4:13);
    c.beginPath();c.moveTo(x-length*.5,y-dy*.5);c.lineTo(x+length*.5,y+dy*.5);c.stroke();
  }
  c.globalAlpha=1;
}
