import * as T from "three";
import { clouds, noiseVolume, skyParticles } from "./atmosphere.js";
import { galaxy, singularity, pulsar, solar, saturn, earth, meteors } from "./celestial.js";
import { laptop } from "./laptop.js";
import { serviceObject } from "./services.js";

export function createSpace(canvas,refresh){
  const ultra=document.documentElement.dataset.quality==="8k" ||
    new URLSearchParams(location.search).get("quality")==="8k";
  const context=canvas.getContext("webgl2",{alpha:false,antialias:!ultra&&devicePixelRatio<1.6&&innerWidth<3000,powerPreference:"high-performance"});
  if(!context)return null;
  const gpu=new T.WebGLRenderer({canvas,context,alpha:false});
  const ext=context.getExtension("WEBGL_debug_renderer_info");
  const software=ext&&/swiftshader|llvmpipe|software/i.test(context.getParameter(ext.UNMASKED_RENDERER_WEBGL));
  const lite=!ultra&&(software||matchMedia("(pointer:coarse)").matches);
  let seed=194007;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const u={
    seconds:{value:0},pointer:{value:new T.Vector2()},travel:{value:0},warp:{value:0},
    field:{value:noiseVolume(random)},phase:{value:0},aspect:{value:1},dpr:{value:1}
  };
  const background=new T.Scene(),scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,20000);
  cam.position.z=10000;
  const fog=clouds(gpu,u,lite,ultra);
  background.add(fog.backdrop,...skyParticles(u,random,lite?3900:ultra?34000:11200));
  const moonlight=new T.DirectionalLight(0xe1f2ff,2.5);
  moonlight.position.set(-5,8,3);
  const edge=new T.DirectionalLight(0x3399ff,4.8);edge.position.set(3,4,-6);
  scene.add(moonlight,edge,new T.HemisphereLight(0xbadfff,0x337cff,1.24));
  const items=[];
  function add(selector,make,factor=1){
    const el=document.querySelector(selector);
    const local={...u,px:{value:1}};
    const body=make(local,random,lite);
    scene.add(body.root);
    items.push({...body,el,local,factor});
  }
  add(".galaxy",galaxy);
  add(".hero-visual",()=>laptop(refresh),.955);
  for(let i=0;i<6;i++)add(".service-card:nth-child("+(i+1)+") .service-art span",()=>serviceObject(i));
  add(".pulsar",pulsar);
  add(".singularity",singularity);
  add(".shower",(a,b,c)=>earth(a,b,c,true));
  add(".shower",(a,b,c)=>meteors(a,b,c,true));
  add(".solar",solar);
  add(".saturn",saturn,1.08);
  add(".sunrise",earth);
  const shooting=meteors({...u,px:u.dpr},random,lite,false);
  background.add(shooting.root);
  shooting.root.traverse(o=>{if(o.material)o.renderOrder=-60});
  let w,h,scale;
  const limit=Math.min(context.getParameter(context.MAX_RENDERBUFFER_SIZE),...context.getParameter(context.MAX_VIEWPORT_DIMS));
  function resize(){
    w=canvas.clientWidth; h=canvas.clientHeight;
    if(!w||!h)return;
    const target=ultra?Math.min(7680/Math.max(w,h),4320/Math.min(w,h)):Math.max(devicePixelRatio,software?1:1.25);
    const budget=ultra||w*devicePixelRatio>=7000?7680*4320:lite?2600000:11520000;
    scale=Math.min(target,Math.sqrt(budget/(w*h)),limit/Math.max(w,h));
    gpu.setSize(Math.round(w*scale),Math.round(h*scale),false);
    u.aspect.value=w/h;u.dpr.value=scale;
    Object.assign(cam,{left:-w/2,right:w/2,top:h/2,bottom:-h/2});
    cam.updateProjectionMatrix();
    fog.resize(canvas.width,canvas.height);
    shooting.root.scale.setScalar(w*.1);
  }
  resize();
  document.documentElement.classList.add("webgl");
  gpu.autoClear=false;
  function render(t,travel,phase,x,y,speed,force){
    u.seconds.value=t; u.travel.value=travel;u.phase.value=phase;
    u.pointer.value.set(x,y);u.warp.value=speed;
    for(const body of items){
      const {el,root}=body;
      const bb=el.getBoundingClientRect();
      const visible=bb.bottom> -55&&bb.top<h+55&&bb.width>0;
      root.visible=visible;
      if(!visible)continue;
      const size=bb.width*body.factor;
      body.local.px.value=Math.max(.54,size/800)*scale;
      root.position.set(bb.left+bb.width*.5-w*.5,h*.5-bb.top-bb.height*.5,0);
      root.scale.setScalar(size*.1);
      if(el.classList.contains("hero-visual"))root.position.z=4600;
      body.animate(t,x,y);
    }
    shooting.animate(t,x,y);
    fog.update(t,force);
    gpu.clear();
    gpu.render(background,cam);
    gpu.clearDepth();
    gpu.render(scene,cam);
  }
  return {resize,render,interval:ultra?34:software?52:lite?32:15};
}

