const {sin,cos,sqrt,PI,abs,max,min} = Math;
const tau=2*PI;

function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,"#ffffff");
  g.addColorStop(.09,color);
  g.addColorStop(.34,color+"47");
  g.addColorStop(1,color+"00");
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}

function pulsar(c,t){
  c.globalCompositeOperation="lighter";
  const phase=t*2.75;
  const pulse=.55+.45*cos(phase);
  // Linhas do campo magnético em torno do eixo inclinado.
  for(let i=0;i<24;i++){
    const a=i*PI/12+t*.42;
    const side=cos(a);
    const radius=124+19*sin(i*85);
    c.strokeStyle="rgba(92,196,255,"+(.12+.26*abs(side))+")";
    c.lineWidth=.85;
    c.beginPath();
    for(let j=0;j<=74;j++){
      const p=j*PI/74;
      const x=side*radius*sin(p)**2;
      const y=-(50+radius*.35*sin(p))*cos(p)+sin(a)*sin(p)*16;
      c.lineTo(x,y);
    }
    c.stroke();
  }
  for(const s of [-1,1]){
    glow(c,s*5,-s*54,30+23*pulse,"#6deaff");
    for(let j=0;j<95;j++){
      const f=(t*.54+j*.137)%1;
      const x=s*(5+sin(f*8+t*3+j)*f*26);
      const y=-s*(59+f*124);
      c.fillStyle="rgba(155,226,255,"+((1-f)*.92)+")";
      c.fillRect(x,y,1.3,3);
    }
  }
  c.globalAlpha=.37+.22*pulse;
  glow(c,0,0,106+pulse*9,"#86eaff");
}

function accretion(c,t){
  // Project a tilted disk and its far, lensed image into the canvas.
  c.globalCompositeOperation="lighter";
  const fog=c.createRadialGradient(0,0,32,0,0,315);
  fog.addColorStop(0,"#d85c2529");fog.addColorStop(.53,"#ce49251e");fog.addColorStop(1,"#84241900");
  c.save();c.scale(1,.42);c.fillStyle=fog;c.fillRect(-315,-315,630,630);c.restore();
  function flow(front){
    c.globalCompositeOperation="lighter";
    for(let i=0;i<330;i++){
      const r=68+Math.pow(i/329,1.65)*252;
      const heat=Math.exp(-Math.pow((r-95)/85,2));
      c.strokeStyle=heat>.64?"#fff1c6":heat>.2?"#ffab59":"#e35829";
      c.globalAlpha=(.12+.16*(.5+.5*sin(i*37+t*1.5)))*(1-i/340);
      c.lineWidth=.55+1.55*(.5+.5*sin(i*17));
      c.beginPath();
      for(let j=0;j<=100;j++){
        const a=PI*j/100, x=r*cos(a), z=r*sin(a)*(front?1:-1);
        const lift=73.2*Math.exp(-.49*(x/60)**2)*min(1,max(0,(-z-15)/60));
        const y=-.105*z+lift+2.4*sin(x*.046+z*.031+t*.4)+1.2*sin(a*14+r*.11-t*.8);
        if(j===0)c.moveTo(x,-y);else c.lineTo(x,-y);
      }
      c.stroke();
    }
    c.globalAlpha=1;
  }
  flow(false);
  c.globalCompositeOperation="source-over";
  const shadow=c.createRadialGradient(-8,-13,4,0,0,61);
  shadow.addColorStop(0,"#0c0308");shadow.addColorStop(.82,"#210b0b");shadow.addColorStop(1,"#9f3717");
  c.fillStyle=shadow;c.beginPath();c.arc(0,0,60,0,tau);c.fill();
  c.globalCompositeOperation="lighter";
  c.strokeStyle="#ffb56d";c.shadowColor="#ff6f27";c.shadowBlur=13;c.lineWidth=1.8;
  c.beginPath();c.arc(0,0,60.5,0,tau);c.stroke();c.shadowBlur=0;
  flow(true);
  for(let i=0;i<900;i++){
    const r=76+Math.pow((i*.6180339)%1,1.4)*229;
    const a=i*2.39996+t*.72/Math.pow(r/60,1.35);
    const x=r*cos(a),z=r*sin(a);
    const lift=73.2*Math.exp(-.49*(x/60)**2)*min(1,max(0,(-z-15)/60));
    const y=.105*z-lift+sin(i*33+t*2)*r*.022;
    if(x*x+y*y<3600&&z<0)continue;
    c.fillStyle=i%5?"#ff9645":"#fff2c7";c.globalAlpha=.24+.31*sin(i*7+t)**2;
    c.fillRect(x,y,.8+i%3*.43,.8+i%3*.43);
  }
  c.globalAlpha=1;
}

function rings(c,r,front) {
  for(let i=0;i<98;i++){
    const f=i/98;
    if((f>.59&&f<.65)||(f>.91&&f<.94))continue;
    c.globalAlpha=(.3+.42*cos(f*71)**2)*min(1,f*8)*min(1,(1-f)*12);
    c.strokeStyle=i%3?"#e0c4a1":"#ffeadd";
    c.lineWidth=max(.32,r*.012);
    c.beginPath();
    const d=r*(1.29+f*1.16);
    c.ellipse(0,0,d,d*.242,0,front?0:PI,front?PI:tau);
    c.stroke();
  }
  c.globalAlpha=1;
}

// Textura esférica da atmosfera com faixas de nuvens e iluminação direcional.
let saturnMap;
function saturnTexture(){
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=512;
  const c=canvas.getContext("2d");
  const image=c.createImageData(512,512);
  for(let i=0;i<512*512;i++){
    const x=(i%512-256)/256,y=(Math.floor(i/512)-256)/256,r=x*x+y*y;
    if(r>1)continue;
    const z=sqrt(1-r);
    const v=y+.216*z+.002*sin(30*x+40*y)*cos(x*14+5*y);
    const clouds=cos(v*22)*.074+cos(v*74)*.034+cos(v*166)*.023+cos(v*637)*.023+cos(v*9)*.1;
    const ringShadow=v>.12&&v<.31?.64:1;
    const lum=.085+Math.pow(max(0,.23*z-.81*x-.52*y),.55)*ringShadow*(1+clouds);
    const rim=(1-z)**4*max(0,-x-y);
    image.data.set([lum*249+rim*63,lum*203+rim*117,lum*(138+42*abs(v))+rim*170+11,255],i*4);
  }
  c.putImageData(image,0,0);
  return canvas;
}
function saturn(c,t){
  c.translate(0,-9);
  rings(c,93,false);
  saturnMap ||= saturnTexture();
  c.drawImage(saturnMap,-93,-93,186,186);
  rings(c,93,true);
  for(let i=0;i<4;i++){
    const a=t*.16+i*1.53;
    planet(c,224*cos(a),125*sin(a),i===0?9:4,"#c9dbed",0,false);
  }
}

const planets=[
  [66,3.3,"#c7a382",0],[88,6,"#ffce88",2],[114,7.6,"#46aaff",4],
  [139,5,"#e26c4a",1.34],[177,17,"#e7ba8b",3.3],[217,13,"#ffe0a7",.2],
  [249,8,"#72ecfd",5],[283,7.7,"#356ef2",2.74]
];
function planet(c,x,y,r,color,angle,ring){
  c.save();
  c.translate(x,y);
  if(ring)rings(c,r,false);
  c.save();
  c.rotate(angle);
  c.beginPath();c.arc(0,0,r,0,tau);
  const g=c.createRadialGradient(-r*.67,-r*.36,0,-r*.72,-r*.25,r*1.63);
  g.addColorStop(0,"white");g.addColorStop(.23,color);
  g.addColorStop(.64,"#18172b");g.addColorStop(1,"#040719");
  c.fillStyle=g;c.fill();c.restore();
  if(r>11){
    c.save();c.beginPath();c.arc(0,0,r,0,tau);c.clip();
    for(let i=-8;i<=8;i++){
      c.strokeStyle=i%3?"#ffe4ab42":"#7b451549";
      c.lineWidth=i%2?1:2;
      c.beginPath();c.moveTo(-r,i*r*.12);c.quadraticCurveTo(0,i*r*.12+4,r,i*r*.12);c.stroke();
    }
    c.restore();
  }
  if(ring)rings(c,r,true);
  c.restore();
}

function solar(c,t){
  c.lineWidth=.75;
  for(const [radius] of planets){
    c.strokeStyle="#bbd9ff63";
    c.beginPath();c.ellipse(0,0,radius,radius*.52,0,0,tau);c.stroke();
  }
  c.fillStyle="#f6d3a979";
  for(let i=0;i<560;i++){
    const a=i*38.45+t*.069,r=153+6*sin(13*i)+3*cos(i*37);
    c.fillRect(cos(a)*r,sin(a)*r*.52,1,1);
  }
  glow(c,0,0,118+6*sin(t*2),"#ff7721");
  const sun=c.createRadialGradient(-9,-7,0,0,0,42);
  sun.addColorStop(0,"#fffed6");sun.addColorStop(.8,"#ffbe47");sun.addColorStop(1,"#ff6626");
  c.fillStyle=sun;c.beginPath();c.arc(0,0,37,0,tau);c.fill();
  c.globalCompositeOperation="lighter";
  for(let i=0;i<850;i++){
    const a=i*.9337+t*.12;
    const f=sin(i*21.31+t)*sin(7*a+t*.95);
    const r=37+f*8;
    c.fillStyle="#ff871542";
    c.fillRect(cos(a)*r,sin(a)*r,1.6,1.6);
  }
  c.globalCompositeOperation="source-over";
  planets.forEach(([radius,r,color,start],i)=>{
    const a=start+t*.4*(84/radius)**1.5;
    const x=radius*cos(a),y=radius*.52*sin(a);
    planet(c,x,y,r,color,Math.atan2(y,x),i===5);
  });
}

export function drawScene({ctx:c,width,height},type,time,meteor) {
  c.clearRect(0,0,width,height);
  c.save();c.translate(width/2,height/2);c.scale(width/600,height/360);
  if(type==="galaxy"){
    c.scale(1,600/360);c.rotate(-.35);c.scale(1,-.44);
    c.globalCompositeOperation="lighter";
    for(let i=1;i<13000;i++){
      const r=i/45, a=(i%2)*PI-time*.06+4.2*Math.log(1+r*.021)+.37*sin(83*i)+.23*sin(3.036*i)+.45*cos(74*i);
      const x=r*cos(a),y=r*sin(a);
      c.fillStyle=i%6?"#709fff":"#ffbfff";
      c.globalAlpha=(1-r/290)*.73;
      c.fillRect(x,y,1.15+cos(i),1.3+sin(i));
    }
    c.globalAlpha=1;
    glow(c,0,0,145,"#809aff");glow(c,0,0,62,"#ffdab4");
  }
  if(type==="pulsar"){
    c.rotate(.44);
    glow(c,0,0,167,"#247bff");
    const grad=c.createRadialGradient(-14,-12,2,0,0,59);
    grad.addColorStop(0,"#fff");grad.addColorStop(.7,"#39bcff");grad.addColorStop(1,"#537bff");
    c.fillStyle=grad;c.beginPath();c.arc(0,0,59,0,tau);c.fill();
    pulsar(c,time);
  }
  if(type==="singularity"){
    c.rotate(.39-.012*sin(.19*time));
    c.scale(.86,.86);
    accretion(c,time);
  }
  if(type==="solar")solar(c,time);
  if(type==="saturn")saturn(c,time);
  if(type==="sunrise"||type==="shower"){
    c.save();
    if(type==="shower"){c.translate(48,87);c.rotate(-.27)}
    c.shadowColor="#229aff";c.shadowBlur=28;c.strokeStyle="#8fffff";c.lineWidth=3;
    const sea=c.createLinearGradient(0,0,0,145);
    sea.addColorStop(0,"#5696ff");sea.addColorStop(.34,"#163578");sea.addColorStop(1,"#020920");
    c.fillStyle=sea;
    c.beginPath();c.arc(0,487,487,0,tau);c.fill();c.stroke();
    glow(c,10,0,82+sin(time)*7,"#ffcca0");c.restore();
  }
  if(type==="shower"){
    c.globalCompositeOperation="lighter";
    for(let i=0;i<23;i++){
      const t=(time*(.29+.07*(i%4))+i*.689+.33)%1;
      const x=180+sin(i*357)*167-380*t;
      const y=-175+cos(i*191)*65+t*296;
      meteor(c,x,y,i%3?79:158,-.66,t,i%3===0);
    }
  }
  c.restore();
}

