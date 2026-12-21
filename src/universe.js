import { laptop } from "./laptop.js";
import { createSpace } from "./renderer.js";
import { drawScene } from "./worlds.js";

const tau = Math.PI * 2;
const clamp = x => Math.min(1, Math.max(0,x));
const ease = x => clamp(x)**2*(3-2*clamp(x));
const wrap = x => x-Math.floor(x);
const colors = [
  [22,18,61], [3,41,70], [65,23,37], [46,16,81],
  [63,33,29], [21,32,76], [9,43,84]
];

function surface(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const scale = Math.min(devicePixelRatio,canvas.parentNode.classList.contains("cosmos") ? 1.15 : 2);
  const layer = {ctx, width:0, height:0};
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (layer.width===w && layer.height===h)) return;
    layer.width=w;
    layer.height=h;
    canvas.width=Math.round(w*scale);
    canvas.height=Math.round(h*scale);
    ctx.setTransform(scale,0,0,scale,0,0);
  }
  layer.resize=resize;
  resize();
  return layer;
}

function sparkle(color) {
  const sprite=document.createElement("canvas");
  sprite.width=sprite.height=72;
  const c=sprite.getContext("2d");
  const halo=c.createRadialGradient(36,36,0,36,36,36);
  halo.addColorStop(0,"white");
  halo.addColorStop(.065,"#ffffffef");
  halo.addColorStop(.13,color+"9c");
  halo.addColorStop(.32,color+"35");
  halo.addColorStop(1,color+"00");
  c.fillStyle=halo;
  c.fillRect(0,0,72,72);
  c.fillStyle="#ffffff99";
  c.beginPath();
  for(let i=0;i<8;i++){
    const r=i%2?1.45:i%4?21:33;
    c.lineTo(36+Math.cos(tau*i/8)*r,36+Math.sin(tau*i/8)*r);
  }
  c.fill();
  return sprite;
}

// Projeção em perspectiva. O avanço ao rolar alonga as estrelas próximas.
function starField() {
  const sprites=["#6197ff","#91f1ff","#ffa879"].map(sparkle);
  const stars=Array.from({length:1750},(_,i)=>{
    const a=Math.random()*tau,r=Math.sqrt(Math.random())*.82;
    return {x:Math.cos(a)*r,y:Math.sin(a)*r,z:Math.random(),size:Math.random(),phase:i*91.41};
  });
  return (layer,time,travel,speed,px,py,active)=>{
    const {ctx:c,width:w,height:h}=layer;
    c.clearRect(0,0,w,h);
    c.globalCompositeOperation="lighter";
    const amount=Math.min(stars.length, Math.round(w*h/880)+490);
    c.fillStyle="#c4dfff";
    c.strokeStyle="#aecaff";
    for(let i=0;i<amount;i++){
      const s=stars[i],z=wrap(s.z-travel-.009*time);
      const depth=.36+1.36*z;
      const x=(s.x*w+px*19)/depth, y=(s.y*h+py*14)/depth;
      const sx=w*.5+x,sy=h*.5+y;
      if(sx<0||sx>w||sy<0||sy>h)continue;
      const intensity=.7+.3*Math.sin(s.phase+time*(1+s.size*1.78));
      c.globalAlpha=ease(z*6)*ease((1-z)*6)*intensity;
      const size=(.36+s.size*1.14)/depth;
      if(i%23===0){
        const d=12+size*11;
        c.drawImage(sprites[i%3],sx-d*.5,sy-d*.5,d,d);
      }else if(Math.abs(speed)>.08){
        const stretch=speed*.116/depth;
        c.lineWidth=Math.min(1.65,size);
        c.beginPath();c.moveTo(sx,sy);c.lineTo(sx-x*stretch,sy-y*stretch);c.stroke();
      }else c.fillRect(sx,sy,size,size);
    }
    c.globalAlpha=1;
    const count=active===3?10:2;
    for(let i=0;i<count;i++) {
      const p=wrap((time+(i*.89))/(i===0?5.7:4.1+i*.13)+.06);
      const t=p*(active===3?2.4:3.55);
      if(t<1){
        const x=(.97-.59*t+.24*Math.sin(17*i))*w;
        const y=(.09+t*.53+.31*Math.sin(i*153))*h;
        meteor(c,x,y,Math.min(240,w*.19)*(i%3===0?1:.55),-.45-.08*(i%4),t,i%4===2);
      }
    }
    c.globalCompositeOperation="source-over";
  };
}

export function meteor(c,x,y,size,angle,t,warm) {
  const hue=warm?"#ff9251":"#6acaff";
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.globalAlpha=ease(t*8)*ease((1-t)*4);
  const tail=c.createLinearGradient(0,0,size,0);
  tail.addColorStop(0,"#ffffff");
  tail.addColorStop(.13,hue+"d8");
  tail.addColorStop(1,hue+"00");
  c.fillStyle=tail;
  for(const spread of [1.2,4,9]) {
    c.beginPath();
    c.moveTo(-2,0);c.lineTo(size,spread);c.lineTo(size,-spread);c.fill();
    c.globalAlpha*=.4;
  }
  c.globalAlpha=ease(t*7)*ease((1-t)*4);
  for(let j=1;j<39;j++) {
    const f=wrap(j*.3819+t*.92);
    c.fillStyle=j%2?hue:"#fcf7ff";
    const s=(1-f)*1.8;
    c.fillRect(f*size*.73,Math.sin(j*311)*f*7,s,s);
  }
  const glow=c.createRadialGradient(0,0,0,0,0,16);
  glow.addColorStop(0,"white");glow.addColorStop(.12,"white");
  glow.addColorStop(.29,hue+"a3");glow.addColorStop(1,hue+"00");
  c.fillStyle=glow;c.fillRect(-16,-16,32,32);
  c.restore();
}

export function createUniverse(reduce) {
  const sky=document.querySelector(".cosmos");
  const gpu=createSpace(sky.querySelector("canvas"),refresh);
  if(!gpu){
    laptop(refresh,document.querySelector(".workstation"));
    document.documentElement.classList.add("simple-space");
    for(const selector of [".galaxy",".sunrise"]){
      const host=document.querySelector(selector);
      host.classList.add("fallback-art");
      host.append(document.createElement("canvas"));
    }
  }
  const field=gpu||surface(sky.querySelector("canvas"));
  if(!field)return;
  const dust=sky.querySelector(".nebula");
  const navigation=document.querySelector(".journey");
  const dots=Array.from(navigation.querySelectorAll("a"));
  const chapters=Array.from(document.querySelectorAll(".chapter"), el=>{
    const content=document.createElement("div");
    content.className="flight";
    content.append(...el.childNodes);
    el.append(content);
    const sunrise=content.querySelector(".sunrise");
    if(sunrise)el.prepend(sunrise);
    return {el,content,art:el.querySelector(".astro,.fallback-art"),layer:null};
  });
  const stars=!gpu&&starField();
  let phase=0;
  let last=0,clock=0,raf=0,active=0,previous=scrollY,velocity=0,scrollDirty=true;
  let x=0,y=0,targetX=0,targetY=0;

  // O deslocamento afeta o conteúdo, preservando âncoras, foco e altura de cada etapa.
  function position() {
    const vh=innerHeight;
    const boxes=chapters.map(({el})=>el.getBoundingClientRect());
    const bottom=boxes[boxes.length-1].bottom;
    let index=0;
    for(let i=1;i<boxes.length;i++)if(boxes[i].top<=vh*.47)index=i;
    active=index;
    const sy=scrollY;
    velocity=Math.max(-1,Math.min(1,velocity+.007*(sy-previous)));
    previous=sy;
    dots.forEach((a,i)=>{
      if(i===index)a.setAttribute("aria-current","location");
      else a.removeAttribute("aria-current");
    });
    let current=0;
    while(current+1<boxes.length && boxes[current+1].top<vh*.12)current++;
    const next=Math.min(current+1,boxes.length-1);
    const blend=next===current?0:ease((vh-boxes[next].top)/(.88*vh));
    phase=current+blend;
    const color=colors[current].map((n,i)=>Math.round(n+(colors[next][i]-n)*blend));
    sky.style.setProperty("--sky","rgb("+color.join(",")+")");
    navigation.style.setProperty("--tint",["#70ceff","#4efbff","#ffac74","#ec81ff","#ffc354","#8ec4ff","#73eaff"][index]);
    chapters.forEach(({el,content,art},i)=>{
      const {top,bottom:end}=boxes[i];
      const hidden=top>vh+70 || end < -70;
      el.classList.toggle("offscreen",hidden);
      const enter=i===0?0:ease((top/vh-.18)/.83);
      const exit=end===bottom?0:ease((.84-end/vh)/.81);
      const amount=enter+exit;
      const moving=!reduce.matches && amount>0 && !el.querySelector(":focus-visible");
      content.classList.toggle("in-transit",moving);
      if(!moving) {
        content.style.removeProperty("transform");
        content.style.removeProperty("opacity");
        if(art)art.style.transform="";
      } else {
        content.style.transformOrigin=enter?"50% 0":"50% 100%";
        content.style.transform="translateY("+((exit-enter)*vh*.085)+"px) scale("+(1-.19*exit+.1*enter)+")";
        content.style.opacity=String(1-ease(amount*1.08));
        if(art)art.style.transform="translateX("+(enter*(i%2?14:-14))+"%) scale("+(1-.37*enter)+")";
      }
    });
  }
  function render(now) {
    raf=0;
    if(document.hidden)return;
    if(scrollDirty){position();scrollDirty=false}
    if(reduce.matches || now-last>=(gpu?.interval||32)){
      if(!reduce.matches)clock+=Math.min((now-last)*.001,.08);
      last=now;
      x+=(targetX-x)*.065;y+=(targetY-y)*.065;
      const still=reduce.matches;
      const offset=still?0:scrollY;
      velocity*=.82;
      if(gpu){
        gpu.render(still?0:clock,offset/innerHeight,phase,x,y,still?0:velocity,still);
      } else {
      if(!still) dust.style.transform="translate3d("+(-x*1.7+Math.sin(clock*.09)*2)+"%,"+(-y*1.4-6*Math.sin(offset*.00035))+"%,0)";
      else dust.style.transform="";
      stars(field,still?0:clock,offset*.00017,still?0:velocity,x,y,active);
      chapters.forEach(chapter=>{
        const {art,el}=chapter;
        if(!art||el.classList.contains("offscreen"))return;
        if(!chapter.artVisible)return;
        const layer=chapter.layer ||= surface(art.querySelector("canvas"));
        if(layer)drawScene(layer,art.classList.contains("astro")?art.classList[1]:art.classList[0],still?0:clock,meteor);
      });
      }
    }
    if(!reduce.matches)raf=requestAnimationFrame(render);
  }
  function refresh(){
    scrollDirty=true;
    if(!raf)raf=requestAnimationFrame(render);
  }
  function resize(){
    field.resize();
    chapters.forEach(chapter=>chapter.layer?.resize());
    refresh();
  }
  addEventListener("scroll",refresh,{passive:true});
  addEventListener("resize",resize);
  document.addEventListener("visibilitychange",refresh);
  document.addEventListener("motionchange",()=>{x=y=targetX=targetY=0;resize()});
  document.addEventListener("pointermove",e=>{
    if(e.pointerType==="touch"||reduce.matches)return;
    targetX=e.clientX/innerWidth-.5;targetY=e.clientY/innerHeight-.5;
  },{passive:true});
  if("ResizeObserver" in window){
    const observe=new ResizeObserver(resize);
    chapters.forEach(({el})=>observe.observe(el));
  }
  if("IntersectionObserver" in window){
    const visible=new IntersectionObserver(entries=>{
      for(const entry of entries){
        const chapter=chapters.find(item=>item.art===entry.target);
        chapter.artVisible=entry.isIntersecting;
      }
      refresh();
    },{rootMargin:"120px"});
    chapters.forEach(({art})=>{if(art)visible.observe(art)});
  }else chapters.forEach(item=>item.artVisible=true);
  refresh();
}

