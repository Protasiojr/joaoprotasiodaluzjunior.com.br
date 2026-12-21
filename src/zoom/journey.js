import { space } from "./space.js";

const root=document.documentElement;
const chapters=[...document.querySelectorAll(".chapter")];
const nav=[...document.querySelectorAll(".journey a,.desktop-nav a")];
const journey=document.querySelector(".journey");
const header=document.querySelector(".header-inner");
const colors=["#70ceff","#4efbff","#ffac74","#ec81ff","#ffc354","#8ec4ff","#73eaff"];
const links=["","Ver serviços","Conhecer os projetos","Ver as etapas"];
const slots=[];
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const reduced=()=>root.dataset.motion==="off";

function add(chapter,index,nodes){
  const host=document.createElement("div"),plane=document.createElement("div");
  host.className="zoom-slot";
  plane.className="zoom-plane";
  host.append(plane);
  plane.append(...nodes);
  chapter.append(host);
  const stage={chapter,index,host,plane,opacity:0};
  slots.push(stage);
  return stage;
}
chapters.forEach((el,index)=>{
  el.style.setProperty("--tint",colors[index]);
  const heading=el.querySelector(".section-head.split");
  if(!heading){
    add(el,index,[...el.children]);return;
  }
  const details=heading.parentElement;
  const intro=details.cloneNode(false);
  intro.append(heading);
  const action=document.createElement("button");
  action.className="zoom-action";
  action.textContent=links[index];
  action.type="button";
  heading.firstElementChild.append(action);
  const label=document.createElement("p");
  label.className="zoom-label";
  label.textContent=heading.querySelector(".eyebrow").lastChild.textContent.trim();
  details.prepend(label);
  add(el,index,[intro]);
  const stage=add(el,index,[details]);
  action.onclick=()=>go(stage.start);
});

// Keep all moving content in the same viewport coordinate system, including
// the footer. The document only supplies scroll distances and native anchors.
slots.at(-1).plane.append(document.querySelector(".site-footer"));
let height,head,distance,current,raf=0,last=0,lastPaint=0,clock=0;
let dirty=true,mustMeasure=true,previous=scrollY,camera=scrollY,speed=0;
let goal=null,lastInput=0,direction=0,touching=false,shortcut=null;
let velocity=0,x=0,y=0,mx=0,my=0,travelBias=0;
const state={time:0,travel:0,phase:0,pulse:0,x:0,y:0,velocity:0,still:false};
const sky=space(slots,refresh);
const maxScroll=()=>slots.at(-1).stop;
function locate(pos){
  let i=0;
  while(i+1<slots.length&&slots[i+1].start<=pos)i++;
  const a=slots[i],b=slots[i+1];
  return {i,a,b,p:b&&!reduced()?clamp((pos-a.stop)/distance):0};
}
function sync(pos){
  scrollTo({top:pos,behavior:"instant"});
  previous=scrollY;
}
function reset(pos){
  speed=velocity=direction=0;
  shortcut=goal=null;
  sync(pos);
  camera=previous;
  dirty=true;
}
function measure(restore=true){
  const old=restore&&distance?locate(camera):null;
  const atBottom=old&&Math.abs(camera-maxScroll())<1;
  const pan=old?Math.max(0,camera-old.a.start):0;
  head=header.offsetHeight;
  height=Math.max(1,innerHeight-head);
  root.style.setProperty("--view",height+"px");
  distance=Math.round(Math.max(510,Math.min(1050,height*1.09)));
  const heights=slots.map(s=>s.plane.offsetHeight);
  let start=0,changed=false;
  for(const [i,slot] of slots.entries()){
    const read=Math.max(0,heights[i]-height);
    if(slot.start!==start||slot.read!==read)changed=true;
    slot.start=start;
    slot.read=read;
    slot.stop=start+read;
    const span=reduced()||i===slots.length-1?heights[i]:read+distance;
    slot.host.style.height=span+"px";
    start+=span;
  }
  if(old&&changed){
    const {a,p}=old;
    const pos=atBottom?maxScroll():p?a.stop+p*distance:a.start+Math.min(a.read,pan);
    if(touching||performance.now()-lastInput<100){
      if(!direction)direction=Math.sign(scrollY-previous);
    }
    else if(goal!==null||p){
      const end=goal===null?p>.5:goal>camera;
      reset(pos);
      goal=a.stop+(end&&old.b?distance:0);
    }else reset(pos);
  }
  sky.resize();
  dirty=true;
}

function place(slot,alpha,zoom,pan,front){
  const {host,plane}=slot;
  if(alpha<.001)alpha=0;
  if(slot.shown!==(alpha>0)){
    slot.shown=alpha>0;
    host.classList.toggle("offscreen",!slot.shown);
  }
  slot.opacity=alpha;
  if(!alpha)return;
  slot.zoom=zoom;slot.pan=pan;
  const moving=Math.abs(zoom-1)>.0001;
  plane.classList.toggle("moving",moving);
  plane.style.zIndex=front?"3":"1";
  plane.style.pointerEvents=alpha>.9?"":"none";
  plane.style.opacity=alpha;
  // Scale about the center of the visible portion of a tall plane. A 2D
  // projection avoids the clipping near the camera of a CSS perspective.
  const offset=height*.5*(1-zoom)-pan*zoom;
  plane.style.transform=reduced()?"none":"translate3d(0,"+offset+"px,0) scale("+zoom+")";
}
function layout(){
  const {i,a,b,p}=shortcut||locate(camera);
  const owner=p>.46?b:a;
  if(current!==owner){
    current=owner;
    journey.style.setProperty("--tint",colors[owner.index]);
    for(const link of nav){
      if(link.hash==="#"+owner.chapter.id)link.setAttribute("aria-current","location");
      else link.removeAttribute("aria-current");
    }
  }
  state.phase=a.index+((b?.index??a.index)-a.index)*ease(p);
  state.travel=shortcut?shortcut.travel+1.65*ease(p):
    travelBias+camera/innerHeight*.24+(i+ease(p))*1.65;
  state.pulse=Math.sin(Math.PI*p)**2;
  for(const s of slots){
    if(reduced()){
      place(s,1,1,0,false);
    }else if(s===a){
      const amount=ease(p/.64);
      const zoom=1/(1-.79*amount);
      const pan=shortcut?shortcut.fromPan:Math.max(0,Math.min(a.read,camera-a.start));
      place(s,1-ease((p-.13)/.42),zoom,pan,true);
    }else if(s===b&&p>.23){
      const zoom=.12+.88*ease((p-.23)/.77);
      place(s,ease((p-.23)/.33),zoom,shortcut?.toPan||0,false);
    }else place(s,0,1,0,false);
  }
}

// The wheel, trackpad, keyboard and touchscreen keep their native scrolling.
// A critically damped camera follows that single target, also while settling.
function updateCamera(now,dt){
  const raw=Math.min(maxScroll(),Math.max(0,scrollY));
  if(reduced()){
    camera=previous=raw;return;
  }
  if(Math.abs(raw-previous)>.01){
    const diff=raw-previous;
    const to=locate(raw);
    goal=null;
    shortcut=null;
    direction=Math.sign(diff);
    previous=raw;
    lastInput=now;
    // Long anchor jumps have a single crossing instead of flashing every
    // intermediate chapter in a fraction of a second.
    if(Math.abs(raw-camera)>distance*1.25&&current&&current!==to.a&&!to.p){
      shortcut={i:slots.indexOf(current),a:current,b:to.a,p:0,travel:state.travel,
        fromPan:Math.min(current.read,Math.max(0,camera-current.start)),toPan:raw-to.a.start};
      travelBias=state.travel+1.65-raw/innerHeight*.24-to.i*1.65;
      camera=raw;
      speed=0;
      velocity=0;
    }
  }
  if(shortcut){
    shortcut.p=clamp(shortcut.p+dt/720);
    if(shortcut.p===1){camera=raw;shortcut=null}
    dirty=true;
    return;
  }
  const {a,p}=locate(raw);
  if(!touching&&goal===null&&direction&&now-lastInput>95){
    if(p>0&&p<1){
      const forward=direction>0?p*distance>22:(1-p)*distance<22;
      goal=forward?a.stop+distance:(a===slots[0]&&a.read<height*.12?0:a.stop);
    }
    direction=0;
  }
  const target=goal??raw;
  if(target===camera&&!speed&&goal===null)return;
  const before=camera;
  const inFlight=goal!==null||p>0||locate(camera).p>0;
  const rate=inFlight?12:23;
  const seconds=dt*.001,decay=Math.exp(-rate*seconds);
  const offset=camera-target,term=(speed+rate*offset)*seconds;
  camera=target+(offset+term)*decay;
  speed=(speed-rate*term)*decay;
  // Cap a single crossing, but allow a long swipe to cover more distance.
  const limit=distance*1.42+Math.max(0,Math.abs(offset)-distance)*5;
  if(inFlight&&Math.abs(camera-before)>limit*seconds){
    speed=Math.sign(camera-before)*limit;
    camera=before+speed*seconds;
  }
  if((target-before)*(target-camera)<=0||Math.abs(target-camera)<(goal!==null?1.5:.4)){
    camera=target;speed=0;
  }
  if(goal!==null){
    // Never push the native scrollbar back to catch up with a lagging frame.
    if(camera===goal){sync(goal);goal=null}
    else if((goal-previous)*(camera-previous)>=0)sync(camera);
  }
  velocity=Math.max(-1,Math.min(1,speed/distance*.38));
  dirty=true;
}

function draw(now){
  raf=0;
  if(document.hidden)return;
  const dt=Math.min(52,Math.max(1,now-last));
  last=now;
  if(mustMeasure){measure();mustMeasure=false}
  updateCamera(now,dt);
  const still=reduced(),force=dirty;
  if(dirty){layout();dirty=false}
  if(force||now-lastPaint>=sky.interval){
    const delta=Math.min(90,now-lastPaint);
    if(!still)clock+=delta*.001;
    lastPaint=now;
    const follow=1-Math.exp(-delta/150);
    x+=(mx-x)*follow;y+=(my-y)*follow;
    Object.assign(state,{still,time:still?0:clock,x:still?0:x,y:still?0:y,velocity:still?0:velocity});
    sky.paint(state);
  }
  if(!still)raf=requestAnimationFrame(draw);
}
function refresh(){
  dirty=true;
  if(!raf)raf=requestAnimationFrame(draw);
}
function resize(){mustMeasure=true;refresh()}
function go(top){
  scrollTo({top,behavior:"instant"});
  refresh();
}
addEventListener("touchstart",()=>{
  touching=true;
  if(goal!==null){direction=Math.sign(goal-camera);goal=null}
},{passive:true});
function release(){touching=false;lastInput=performance.now()}
addEventListener("touchend",release,{passive:true});
addEventListener("touchcancel",release,{passive:true});
addEventListener("scroll",refresh,{passive:true});
addEventListener("resize",resize);
addEventListener("pointermove",e=>{
  if(e.pointerType!=="touch"){mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5}
},{passive:true});
document.addEventListener("visibilitychange",refresh);
document.addEventListener("keydown",e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||document.querySelector("dialog[open]"))return;
  if(!reduced()&&["ArrowRight","ArrowLeft"].includes(e.key)){
    const n=slots.indexOf(current)+(e.key==="ArrowRight"?1:-1);
    if(slots[n]){e.preventDefault();go(slots[n].start)}
  }
});
document.addEventListener("motionchange",()=>{
  const anchor=current||slots[0],offset=Math.min(anchor.read||0,Math.max(0,camera-anchor.start));
  measure(false);reset(anchor.start+offset);refresh();
});
const watch=new ResizeObserver(resize);
for(const s of slots)watch.observe(s.plane);
measure(false);mustMeasure=false;layout();refresh();
document.fonts.ready.then(()=>{
  measure();
  const chapter=chapters.find(c=>"#"+c.id===location.hash);
  if(chapter&&scrollY<2)reset(slots.find(s=>s.chapter===chapter).start);
  refresh();
});
