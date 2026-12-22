const tidalTitles=['The long sandbar','Over the kelp beds','An island keeps time'];
function drawTidelands(canvas,index,minutes){
  const ctx=canvas.getContext('2d'), tau=2*Math.PI,time=minutes*tau/1440;
  let seed=54021+index;
  function rand(){seed=seed*16807%2147483647;return seed/2147483647}
  const sun=(1-Math.cos(time))/2, twilight=Math.sin(time)**6;
  function color(n,d,t){
    return 'rgb('+[0,2,4].map(i=>{
      const v=x=>parseInt(x.slice(i,i+2),16);
      return Math.round((v(n)*(1-sun)+v(d)*sun)*(1-twilight)+v(t)*twilight);
    }).join(',')+')';
  }
  const palette=[
    ['74b4c4','ebd7a5','347d87','193f50','cb8059'],
    ['e2ab85','ffe4aa','689e93','163d46','9a6247'],
    ['a5aaa2','faf1ce','809298','253743','a95434']
  ][index];
  const sky=color('132141',palette[0],'924964'), haze=color('637495',palette[1],'ffb274');
  const water=color('274965',palette[2],'80556d'), ink=color('0c182d',palette[3],'342b40');
  const sand=color('485273',palette[4],'db795a');
  function wash(a,b,top,bottom){
    const g=ctx.createLinearGradient(0,top,0,bottom);
    g.addColorStop(0,a);g.addColorStop(1,b);ctx.fillStyle=g;ctx.fillRect(0,top,1920,bottom-top);
  }
  function disc(x,y,r,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()}
  function cape(points,fill,alpha=1){
    ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle=fill;ctx.beginPath();
    let z=0;
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[x,y]=points[i],count=Math.max(2,Math.floor(Math.abs(x-a)/3));
      for(let j=0;j<count;j++){
        z=z*.88+rand()*3.4-1.7;
        ctx.lineTo(a+(x-a)*j/count,b+(y-b)*j/count+z);
      }
    }
    ctx.closePath();ctx.fill();ctx.restore();
  }
  const h=[610,482,683][index],x=[1324,590,1020][index]-100*Math.sin(time),y=h-96-225*sun;
  wash(sky,haze,0,h);
  const light=color('d5e6ea','fff5cd','ffe1ae');
  for(let j=0;j<29;j++){
    const a=rand()*1920,b=rand()*h,w=rand()*390+80;
    ctx.globalAlpha=.045;ctx.fillStyle=light;
    ctx.fillRect(a,b,w,rand()*7+1);
  }
  ctx.globalAlpha=1;disc(x,y,[98,123,164][index],light);
  wash(haze,water,h,1080);
  for(let i=0;i<3;i++){
    const side=index===1?1920:0,dx=side?-1:1;
    const pts=[[side,h+28+i*22]];
    for(let j=0;j<16;j++)pts.push([side+dx*j*(83-i*14),h-(16-j)*(rand()*8+8)+i*40]);
    cape(pts,ink,.15+i*.13);
  }
  if(index===2)cape([[610,h+30],[795,h-21],[882,h-108],[974,h-132],[992,h-95],[1088,h-90],[1160,h+10],[1390,h+45]],ink);
  for(let i=0;i<3300;i++){
    const a=rand()*1920,b=h+rand()*(1080-h),w=rand()*(b-h)*.16+1;
    const gleam=Math.abs(a-x)<(b-h)*.35+rand()*30;
    ctx.globalAlpha=rand()*(gleam ? .75 : .3);ctx.fillStyle=rand()<.4||gleam?light:ink;
    ctx.fillRect(a,b,w,rand()*3+.6);
  }
  ctx.globalAlpha=1;
  const tide=35*Math.sin(2*time);
  if(index===0){
    cape([[-20,694+tide],[980,805+tide],[1360,822+tide],[102,863+tide],[-20,897+tide]],sand);
    cape([[1960,900-tide],[510,974-tide],[80,1120],[1960,1120]],ink);
  }else if(index===1){
    cape([[1940,180],[1730,207],[1575,414],[1510,483],[1322,627],[1174,704],[1930,873]],sand);
    cape([[1940,243],[1760,345],[1500,580],[1465,704],[989,885],[1930,1088]],ink);
    cape([[-10,775],[397,895],[866,1090],[-10,1090]],ink);
  }else{
    cape([[-10,879+tide],[370,973+tide],[801,1085],[-10,1100]],ink);
    cape([[1930,862],[1600,963],[1055,1100],[1940,1100]],sand);
  }
  for(let j=0;j<47000;j++){
    ctx.globalAlpha=.11*rand();ctx.fillStyle=rand()<.5?'#fff3c4':'#0d1321';
    ctx.fillRect(rand()*1920,rand()*1080,rand()*3+1,1.5);
  }
}
