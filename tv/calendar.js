// The almanac turns a calendar date into light and season for the living
// landscape. The monthly canvas is one abstract waterfront per month that
// starts as washes and gathers broken colour a day at a time.
// Everything is seeded from the date. No clock, no network, no randomness.

// almanac('2026-12-22', 615, {condition:'fog', sunrise:418, sunset:1007})
// Returns minute remapped so sunrise lands on 360 and sunset on 1080, the
// anchors of drawWeather's light, plus 0..1 season and weather amounts.
function almanac(date,minutes,weather){
  // A generic temperate northern latitude, not the home's. Sunrise and
  // sunset from HA replace it whenever they are supplied.
  const latitude=38,tau=2*Math.PI;
  const parts=String(date||'').split('-').map(Number);
  const year=parts[0]>0?Math.floor(parts[0]):2026;
  const month=parts[1]>=1&&parts[1]<=12?Math.floor(parts[1]):1;
  const day=parts[2]>=1&&parts[2]<=31?Math.floor(parts[2]):1;
  const leap=year%4===0&&(year%100!==0||year%400===0);
  const doy=[0,31,59,90,120,151,181,212,243,273,304,334][month-1]+day+(leap&&month>2?1:0);
  const before=year-1;
  const dayNumber=365*year+Math.floor(before/4)-Math.floor(before/100)+Math.floor(before/400)+doy;
  const clock=((Number(minutes)||0)%1440+1440)%1440;
  function clamp(v){return v<0?0:v>1?1:v}
  function hash(n,salt){
    let s=Math.imul(n|0,374761393)+Math.imul(salt,668265263)|0;
    s=Math.imul(s^(s>>>13),1274126177);
    return ((s^(s>>>16))>>>0)/4294967296;
  }
  // Smooth value noise, so nothing steps at midnight or between frames.
  function drift(x,salt){
    const i=Math.floor(x),f=x-i,e=f*f*(3-2*f);
    return hash(i,salt)*(1-e)+hash(i+1,salt)*e;
  }
  const when=dayNumber+clock/1440;

  // Solar day length from declination. Ignores longitude, the equation of
  // time and daylight saving.
  const declination=-23.44*Math.cos(tau*(doy+10)/365.25)*Math.PI/180;
  const hourAngle=Math.acos(Math.max(-1,Math.min(1,-Math.tan(latitude*Math.PI/180)*Math.tan(declination))));
  const half=Math.max(150,Math.min(570,hourAngle*720/Math.PI));
  let sunrise=720-half,sunset=720+half;
  if(weather&&isFinite(weather.sunrise)&&isFinite(weather.sunset)&&
    weather.sunrise>=1&&weather.sunset<=1439&&weather.sunset-weather.sunrise>=60){
    sunrise=Number(weather.sunrise);sunset=Number(weather.sunset);
  }
  let minute;
  if(clock<sunrise)minute=360*clock/sunrise;
  else if(clock<sunset)minute=360+720*(clock-sunrise)/(sunset-sunrise);
  else minute=1080+360*(clock-sunset)/(1440-sunset);

  // Seasons. Spring and autumn each last about fifty days either side of
  // their peak and are fully over before the year turns. Each year they
  // arrive up to nine days early or late.
  let season=(doy-1+clock/1440)/365.25;
  if(latitude<0)season=(season+.5)%1;
  const summer=.5-.5*Math.cos(tau*(season+11/365.25));
  function swell(center,salt){
    const d=(season-center-(hash(year,salt)-.5)*18/365.25)*1.8;
    return Math.abs(d)<.25?Math.cos(tau*d)**3:0;
  }
  const bloom=clamp(swell(.365,41)*(.82+.18*drift(when/4,42)));
  const autumn=clamp(swell(.82,43)*(.82+.18*drift(when/4,44)));

  // Offline weather: slow fronts a few days long, greyer and wetter in winter.
  const front=drift(when/2.7,11)*.6+drift(when/9,12)*.4;
  const seededCloud=clamp((front-.5)*1.5+.36+(1-summer)*.18);
  const dawn=.5+.5*Math.cos((minute-330)*Math.PI/720);
  const seededMist=clamp(drift(when/2.3,21)**2*(.25+.35*(1-summer)+.25*autumn)*(.4+.6*dawn));
  const seededRain=clamp((seededCloud-.72)/.28)**2*drift(when/1.3,31)*.8;
  const states={
    'sunny':[.06,0,.04],'clear-night':[.05,0,.06],'partlycloudy':[.42,0,.08],
    'cloudy':[.82,0,.16],'fog':[.6,0,.95],'rainy':[.88,.6,.3],'pouring':[1,1,.4],
    'lightning':[.92,.1,.15],'lightning-rainy':[1,.85,.3],'hail':[.95,.7,.2],
    'snowy':[.9,.35,.45],'snowy-rainy':[.92,.55,.4],'windy':[.3,0,.02],
    'windy-variant':[.6,0,.04]
  };
  const condition=weather&&typeof weather.condition==='string'?weather.condition:'';
  let cloud=seededCloud,mist=seededMist,rain=seededRain;
  if(Object.prototype.hasOwnProperty.call(states,condition)){
    const known=states[condition];
    cloud=known[0]+(seededCloud-.5)*.12;
    rain=known[1]?known[1]+(drift(when/1.3,31)-.5)*.15:0;
    mist=known[2]+seededMist*.25;
  }
  return {minute:Math.max(0,Math.min(1439.999,minute)),summer:summer,bloom:bloom,autumn:autumn,
    mist:clamp(mist),cloud:clamp(cloud),rain:clamp(rain)};
}

// One painting per calendar month on a 1920x1080 canvas. Day 1 is a finished
// set of washes. Every later day keeps yesterday's marks and adds smaller,
// brighter ones, so the month ends in broken colour.
function drawMonth(canvas,date,sails=[]){
  const c=canvas.getContext('2d'),w=1920,h=1080,tau=2*Math.PI;
  const parts=String(date||'').split('-').map(Number);
  const year=parts[0]>0?Math.floor(parts[0]):2026;
  const month=parts[1]>=1&&parts[1]<=12?Math.floor(parts[1]):1;
  const leap=year%4===0&&(year%100!==0||year%400===0);
  const days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][month-1];
  const day=Math.max(1,Math.min(days,Math.floor(parts[2])||1));
  const progress=(day-1)/(days-1);
  function stream(seed){
    let s=seed%2147483646+1;
    const next=()=>(s=s*16807%2147483647)/2147483647;
    next();next();next();
    return next;
  }
  const monthSeed=(year*12+month)*7919+101;
  const comp=stream(monthSeed),detail=stream(monthSeed*3+17),notes=stream(monthSeed*5+3);

  // Roles: sky top, sky low, land, far water, near water, ground, accent, light.
  const base=[
    [[218,30,62],[48,45,86],[232,32,30],[205,26,68],[214,34,44],[36,24,84],[8,72,52],[52,70,93]],
    [[262,22,64],[18,55,84],[275,26,32],[220,24,66],[238,30,42],[330,18,78],[42,85,58],[40,60,94]],
    [[196,38,66],[70,40,86],[150,26,32],[176,30,62],[192,40,40],[84,36,62],[340,62,60],[60,60,93]],
    [[202,52,70],[330,50,88],[140,34,38],[186,44,66],[200,48,44],[96,44,60],[350,70,66],[50,80,94]],
    [[208,60,66],[56,62,86],[128,40,34],[178,50,58],[196,56,40],[72,52,58],[318,58,58],[54,85,92]],
    [[212,66,62],[44,70,84],[160,40,30],[188,58,54],[206,62,38],[48,62,66],[12,80,58],[50,90,92]],
    [[222,62,58],[30,78,80],[190,42,28],[196,60,50],[216,60,34],[38,70,64],[356,78,56],[46,92,90]],
    [[200,50,64],[38,74,78],[24,40,34],[176,46,52],[198,50,36],[42,68,58],[280,40,52],[44,90,90]],
    [[206,42,66],[34,66,80],[20,44,32],[190,36,56],[208,42,38],[30,60,52],[168,50,44],[44,80,90]],
    [[214,36,60],[28,72,76],[350,40,28],[200,30,52],[222,38,34],[22,70,48],[52,88,56],[40,85,88]],
    [[230,22,56],[24,48,78],[280,22,26],[212,20,54],[230,28,32],[18,40,40],[40,78,58],[36,60,88]],
    [[236,36,40],[340,40,74],[240,36,20],[222,30,46],[236,40,26],[214,24,72],[36,88,62],[48,70,90]]
  ][month-1];
  // The same month in another year leans a little warmer or cooler.
  const lean=(comp()-.5)*26;
  const shifts=[[0,0,0],[8,6,9],[-10,4,-9],[16,-8,15],[-18,10,-16],[30,16,5],[-32,14,-4]];
  const tones=base.map(([hue,sat,lum])=>shifts.map(([dh,ds,dl])=>
    'hsl('+Math.round(((hue+lean+dh)%360+360)%360)+','+
    Math.round(Math.max(4,Math.min(96,sat+ds)))+'%,'+
    Math.round(Math.max(6,Math.min(96,lum+dl)))+'%)'));

  // Composition: a horizon, a stepped far shore, a quay cutting in from one
  // side, tall panes of light and a low sun.
  const horizon=Math.round(h*(.36+comp()*.26)),left=comp()<.5,tilt=(comp()-.5)*.44;
  const nearY=horizon+(h-horizon)*(.22+comp()*.3),farY=h+50+comp()*260;
  const quayA=left?nearY:farY,quayB=(left?farY-nearY:nearY-farY)/w;
  const shore=[];
  for(let x=-60;x<w+60;){
    const width=90+comp()*330,gap=comp()<.3,rise=12+comp()*comp()*150;
    shore.push([x,x+width,gap?0:rise]);x+=width;
  }
  const sunX=w*(.15+comp()*.7),sunY=horizon*(.28+comp()*.45),sunR=38+comp()*50;
  function shoreTop(x){
    for(let i=0;i<shore.length;i++)if(x<shore[i][1])return shore[i][2];
    return 0;
  }
  function region(x,y){
    if(y>quayA+quayB*x)return 5;
    if(y>horizon)return y<horizon+(h-horizon)*.4?3:4;
    if(y>horizon-shoreTop(x))return 2;
    return y<horizon*.5?0:1;
  }
  function wash(top,bottom,a,b){
    const g=c.createLinearGradient(0,top,0,bottom);g.addColorStop(0,a);g.addColorStop(1,b);
    c.fillStyle=g;c.fillRect(0,top,w,bottom-top);
  }
  function shape(color,alpha,pts){
    c.globalAlpha=alpha;c.fillStyle=color;c.beginPath();
    for(let i=0;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);
    c.closePath();c.fill();
  }
  // A flat knife stroke that follows the plane it lands on.
  function stroke(x,y,length,width,place,color,alpha,wobble){
    let dx=length*.5,dy=0;
    if(place===2){dx=wobble*4;dy=length*.2}
    else if(place===5)dy=dx*quayB+wobble*6;
    else if(place<2)dy=dx*tilt+wobble*10;
    else dy=wobble*2;
    c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=width;
    c.beginPath();c.moveTo(x-dx,y-dy);c.lineTo(x+dx,y+dy);c.stroke();
  }

  // The caller's transform is kept, so a scaled context draws a small proof.
  c.save();
  c.globalCompositeOperation='source-over';c.lineCap='butt';
  c.beginPath();c.rect(0,0,w,h);c.clip();

  // Day 1: opaque washes and the big planes.
  c.globalAlpha=1;
  wash(0,horizon,tones[0][0],tones[1][0]);
  wash(horizon,h,tones[3][0],tones[4][0]);
  for(let i=0;i<3;i++){
    const x=comp()*w*.8-w*.1,width=w*(.25+comp()*.45),top=comp()*horizon*.6,deep=horizon*(.2+comp()*.4);
    shape(tones[i%2][1+i],.2,[[x,top+tilt*x*.3],[x+width,top+tilt*(x+width)*.3],
      [x+width+60,top+deep+tilt*width],[x-40,top+deep]]);
  }
  for(let i=0;i<26;i++){
    const x=comp()*w,y=comp()*h,place=region(x,y);
    c.globalAlpha=.05+comp()*.05;c.fillStyle=tones[place][1+i%4];
    c.beginPath();c.ellipse(x,y,160+comp()*300,40+comp()*90,place<2?tilt:0,0,tau);c.fill();
  }
  for(let i=7;i>0;i--){
    c.globalAlpha=.06;c.fillStyle=tones[7][0];
    c.beginPath();c.arc(sunX,sunY,sunR*(1+i*.55),0,tau);c.fill();
  }
  c.globalAlpha=.92;c.beginPath();c.arc(sunX,sunY,sunR,0,tau);c.fill();
  // The far shore in flat-topped steps, and its soft double in the water.
  for(const [alpha,scale] of [[.94,-1],[.24,.55]]){
    const pts=[[-60,horizon]];
    for(const [a,b,rise] of shore)pts.push([a+14,horizon+scale*rise],[b-14,horizon+scale*rise]);
    pts.push([w+60,horizon]);
    shape(tones[2][0],alpha,pts);
  }
  for(let i=0;i<10;i++){
    const y=horizon+(h-horizon)*comp()**1.6,x=comp()*w-300,width=400+comp()*1100,thick=6+comp()*(y-horizon)*.12;
    shape(tones[i%3?3:1][i%4],.16,[[x,y],[x+width,y+comp()*8-4],[x+width-30,y+thick],[x+20,y+thick]]);
  }
  for(let i=0;i<44;i++){
    const y=horizon+4+(h-horizon)*comp()**1.3,spread=sunR*.6+(y-horizon)*.22;
    c.globalAlpha=.12+comp()*.2;c.fillStyle=tones[7][0];
    c.fillRect(sunX+(comp()-.5)*spread*2-spread*.4,y,spread*(.3+comp()*.7),2+comp()*(3+(y-horizon)*.02));
  }
  shape(tones[5][0],.96,[[-10,quayA-10*quayB],[w+10,quayA+(w+10)*quayB],[w+10,h+10],[-10,h+10]]);
  shape(tones[5][2],.5,left?[[-10,quayA+70],[w*.62,h+10],[-10,h+10]]:[[w+10,quayA+w*quayB+70],[w*.38,h+10],[w+10,h+10]]);
  // Tall panes and ruled lines keep the picture in registered planes.
  for(let i=0;i<3;i++){
    const x=comp()*w,width=90+comp()*420,lean=(comp()-.5)*90;
    shape(tones[i===1?2:7][0],.07+comp()*.06,[[x,0],[x+width,0],[x+width+lean,h],[x+lean,h]]);
    c.globalAlpha=.3;c.strokeStyle=tones[i===1?7:2][0];c.lineWidth=2;
    c.beginPath();c.moveTo(x,0);c.lineTo(x+lean,h);c.stroke();
  }
  c.globalAlpha=.4;c.strokeStyle=tones[7][0];c.lineWidth=2.5;
  const start=comp()*w*.5;
  c.beginPath();c.moveTo(start,horizon);c.lineTo(start+w*(.3+comp()*.4),horizon);c.stroke();
  // Wide, faint brushwork so the washes already read as paint.
  for(let i=0;i<420;i++){
    const x=comp()*w,y=comp()*h,place=region(x,y);
    stroke(x,y,90+comp()*210,14+comp()*30,place,tones[place][1+i%4],.07+comp()*.07,comp()-.5);
  }
  for(let i=0;i<1300;i++){
    c.globalAlpha=.03+comp()*.05;c.fillStyle=i%2?tones[7][0]:tones[2][2];
    c.fillRect(comp()*w,comp()*h,2+comp()*12,1.5);
  }

  // Days 2 onward. Marks are generated in a fixed order and each takes the
  // same nine draws, so today's painting is yesterday's plus new marks.
  // total sets how dense the last day is.
  const total=5200,count=Math.floor(total*(progress*.4+progress*progress*.6));
  for(let i=0;i<count;i++){
    const f=i/total,a=detail(),b=detail(),d=detail(),e=detail(),g=detail(),
      k=detail(),q=detail(),u=detail(),v=detail();
    const x=a*w,y=b<.45?horizon+(d+e-1)*h*(.34-f*.12):d*h;
    const place=region(x,y),fine=f**.55;
    let role=place;
    if(q<.02+.11*f*f)role=q<.012+.05*f*f?7:6;
    else if(place>2&&place<5&&u<.24)role=u<.12?1:0;
    else if(place===5&&u<.12)role=2;
    else if(place<2&&u<.1)role=1-place;
    const tone=Math.min(6,Math.floor(k*(3+4.2*f)));
    stroke(x,y,(250-238*fine)*(.5+g),(36-33.5*fine)*(.5+v*.9),place,tones[role][tone],
      (role>5?.2:.15)+f*(role>5?.7:.52),e-.5);
  }
  // Small sails arrive one at a time from the second week on.
  // On the quay they stand as mooring posts instead.
  for(let j=0;j<12;j++){
    const x=w*(.06+notes()*.88),depth=notes()**1.5,y=horizon+10+(h-horizon)*.7*depth,
      tack=notes()<.5?-1:1,bright=notes()<.4;
    if(progress<.36+j*.052)continue;
    const size=18+depth*120,dry=region(x,y)===5;
    if(dry){
      c.globalAlpha=.85;c.fillStyle=tones[2][2];c.fillRect(x,y-size*.6,3+size*.05,size*.6);
      c.fillStyle=tones[6][0];c.fillRect(x-1,y-size*.6,5+size*.05,4+size*.05);
      continue;
    }
    shape(tones[2][4],.9,[[x-size*.42,y],[x+size*.42,y-size*.02],[x+size*.26,y+size*.11],[x-size*.3,y+size*.1]]);
    shape(tones[bright?6:7][0],.95,[[x,y-size],[x,y-size*.08],[x+tack*size*.44,y-size*.1]]);
    shape(tones[bright?7:1][3],.85,[[x-tack*3,y-size*.78],[x-tack*3,y-size*.08],[x-tack*size*.26,y-size*.1]]);
    for(let i=1;i<6;i++){
      c.globalAlpha=.5-i*.07;c.fillStyle=tones[i%2?(bright?6:7):2][i%2?0:4];
      c.fillRect(x-size*.3+tack*i*2,y+size*(.12+i*.13),size*(.62-i*.07),1.5+size*.022);
    }
  }
  // A pennant for each day the household marked, independent of the paint seed.
  for(const d of sails){
    if(d>day || d<1 || d>days)continue;
    const flag=stream(monthSeed*7+d*19531);
    const x=w*(.09+.82*((d*17+month)%31)/30);
    const room=Math.min(h,quayA+x*quayB)-horizon;
    const y=horizon+room*(.28+.56*flag()),size=56+flag()*32;
    shape(tones[2][4],1,[[x-36,y],[x+42,y],[x+29,y+10],[x-27,y+10]]);
    shape(tones[7][0],1,[[x,y-size],[x,y-6],[x-32,y-8]]);
    shape(tones[6][0],1,[[x+4,y-size+10],[x+5,y-6],[x+37,y-9]]);
    shape(tones[6][0],1,[[x,y-size-3],[x-26,y-size-7],[x,y-size-14]]);
    for(let j=0;j<7;j++){
      c.globalAlpha=.62-j*.08;c.fillStyle=tones[j%2?6:7][0];
      c.fillRect(x-26+flag()*16,y+14+j*5,20+flag()*18,3);
    }
  }
  c.restore();
}
