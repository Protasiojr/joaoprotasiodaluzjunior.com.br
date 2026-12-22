import * as T from "three";
import { clouds, noiseVolume, skyParticles } from "../atmosphere.js";
import { galaxy, singularity, pulsar, solar, saturn, earth, meteors } from "../celestial.js";
import { laptop } from "../laptop.js";
import { serviceObject } from "../services.js";
import { drawScene } from "../worlds.js";
import { meteor } from "../universe.js";

function trails(u,random){
  const points=[];
  for(let i=0;i<950;i++){
    const a=random()*Math.PI*2, depth=random(),hue=random();
    points.push(a,depth,hue,a,depth,hue);
  }
  const mesh=new T.BufferGeometry();
  mesh.setAttribute("position",new T.Float32BufferAttribute(points,3));
  const material=new T.ShaderMaterial({
    uniforms:u,blending:T.AdditiveBlending,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`
      uniform float travel,aspect,pulse,horizon;
      varying vec4 tint;
      void main(){
        float tip=mod(float(gl_VertexID),2.);
        float d=fract(position.y+travel*.38);
        float r=.045+1.8*d*d;
        float fade=smoothstep(.05,.32,d)*(1.-smoothstep(.76,1.,d));
        float span=(.09+.33*position.z)*pulse*tip;
        vec2 pos=vec2(cos(position.x)/aspect,sin(position.x))*r*(1.-span);
        tint=vec4(mix(vec3(.19,.45,1.),vec3(.94,.76,1.),position.z),
          (1.-tip)*fade*pulse*(.09+.66*pow(position.z,4.)));
        gl_Position=vec4(pos.x,pos.y-horizon,0.,1.);
      }`,
    fragmentShader:`varying vec4 tint;void main(){gl_FragColor=tint;}`
  });
  const lines=new T.LineSegments(mesh,material);
  lines.frustumCulled=false;lines.renderOrder=-80;
  return lines;
}

// Render a single plane at a time during a crossing. Each plane keeps its own
// depth test, so the laptop and black hole can occlude their own particles.
export function space(slots,refresh){
  const canvas=document.querySelector(".cosmos canvas");
  const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,powerPreference:"high-performance"});
  if(!gl)return simple(canvas,slots,refresh);
  const gpu=new T.WebGLRenderer({canvas,context:gl,alpha:false});
  gpu.autoClear=false;
  const ext=gl.getExtension("WEBGL_debug_renderer_info");
  const software=ext&&/swiftshader|llvmpipe|software/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
  const lite=matchMedia("(pointer:coarse)").matches||software;
  let seed=194007;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const u={seconds:{value:0},pointer:{value:new T.Vector2()},travel:{value:0},warp:{value:0},
    field:{value:noiseVolume(random)},phase:{value:0},aspect:{value:1},dpr:{value:1},pulse:{value:0},horizon:{value:0}};
  const sky=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,30000);
  cam.position.z=15000;
  const gas={...u,phase:{value:0},travel:{value:0}};
  const fog=clouds(gpu,gas,lite,false);
  sky.add(fog.backdrop,...skyParticles(u,random,lite?3900:12800));
  const flight=trails(u,random);
  const shooting=meteors({...u,px:u.dpr},random,lite,false);
  sky.add(flight,shooting.root);
  shooting.root.traverse(o=>{if(o.material)o.renderOrder=-60});
  function add(el,make,factor=1){
    const slot=slots.find(s=>s.plane.contains(el));
    if(!slot.scene){
      slot.scene=new T.Scene();
      const key=new T.DirectionalLight(0xe1f2ff,2.5),edge=new T.DirectionalLight(0x3399ff,4.8);
      key.position.set(-5,8,3);edge.position.set(3,4,-6);
      slot.scene.add(key,edge,new T.HemisphereLight(0xbadfff,0x337cff,1.24));
      slot.objects=[];
    }
    const px={value:1},body=make({...u,px},random,lite);
    slot.scene.add(body.root);
    slot.objects.push({...body,el,px,factor});
  }
  const find=s=>document.querySelector(s);
  add(find(".galaxy"),galaxy);
  add(find(".hero-visual"),()=>laptop(refresh),.955);
  document.querySelectorAll(".service-art span").forEach((el,i)=>add(el,()=>serviceObject(i)));
  add(find(".pulsar"),pulsar);
  add(find(".singularity"),singularity);
  add(find(".shower"),(a,b,c)=>earth(a,b,c,true));
  add(find(".shower"),(a,b,c)=>meteors(a,b,c,true));
  add(find(".solar"),solar);
  add(find(".saturn"),saturn,1.08);
  add(find(".sunrise"),earth);
  // Draw the outgoing scene at its normal size and zoom the live texture.
  // This bounds the work of the volume shaders even close to the camera.
  const full=new T.WebGLRenderTarget(1,1),small=new T.WebGLRenderTarget(1,1);
  const tex={value:null},opacity={value:1},scale={value:1},center={value:new T.Vector2()};
  const prepared=new WeakSet();
  function prepare({material:m}){
    if(!m||prepared.has(m))return;
    prepared.add(m);
    // Light adds color without masking the stars underneath. Opaque meshes
    // retain their alpha, and the intermediate buffer holds display colors.
    if(m.blending===T.AdditiveBlending){
      m.blending=T.CustomBlending;m.blendSrc=T.SrcAlphaFactor;m.blendDst=T.OneFactor;
      m.blendSrcAlpha=T.ZeroFactor;m.blendDstAlpha=T.OneFactor;
    }
    m.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace("#include <colorspace_fragment>",
        "gl_FragColor=sRGBTransferOETF(gl_FragColor);");
    };
  }
  const composite=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{tex,opacity,scale,center},transparent:true,depthTest:false,depthWrite:false,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v;uniform sampler2D tex;uniform float opacity;
      uniform float scale;uniform vec2 center;
      void main(){gl_FragColor=opacity*texture2D(tex,center+(v-center)/scale);}`
  }));
  composite.frustumCulled=false;
  // Upload geometry and initialize new programs while the user is reading.
  // A tiny first render also warms drivers that defer compilation until draw.
  const warmup=new T.WebGLRenderTarget(2,2);
  const pending=slots.slice(1).filter(s=>s.scene);
  let w,h,dpr,ratio,cached,lastGas=0,activeUntil=0;
  function prepareNext(){
    if(!document.hidden&&performance.now()>activeUntil){
      const next=pending.shift();
      next.scene.traverse(prepare);
      gpu.setRenderTarget(warmup);
      gpu.clear();gpu.render(next.scene,cam);gpu.setRenderTarget(null);
    }
    if(pending.length)schedule();
    else warmup.dispose();
  }
  function schedule(){
    setTimeout(()=>{
      if(window.requestIdleCallback)requestIdleCallback(prepareNext,{timeout:600});
      else prepareNext();
    },380);
  }
  schedule();
  function resize(){
    u.horizon.value=document.querySelector(".header-inner").offsetHeight/canvas.clientHeight;
    if(w===canvas.clientWidth&&h===canvas.clientHeight&&ratio===devicePixelRatio)return;
    ratio=devicePixelRatio;
    w=canvas.clientWidth;h=canvas.clientHeight;
    const budget=software?620000:lite?1500000:4400000;
    dpr=Math.min(Math.max(devicePixelRatio,lite?1:1.25),Math.sqrt(budget/(w*h)),gl.getParameter(gl.MAX_TEXTURE_SIZE)/Math.max(w,h));
    gpu.setSize(Math.round(w*dpr),Math.round(h*dpr),false);
    u.aspect.value=w/h;u.dpr.value=dpr;
    Object.assign(cam,{left:-w/2,right:w/2,top:h/2,bottom:-h/2});
    cam.updateProjectionMatrix();
    fog.resize(canvas.width*(software?.24:.68),canvas.height*(software?.24:.68));
    full.setSize(canvas.width,canvas.height);
    const factor=software?.55:lite?.7:.82;
    small.setSize(Math.round(canvas.width*factor),Math.round(canvas.height*factor));
    center.value.set(.5,.5-u.horizon.value*.5);
    cached=null;
    shooting.root.scale.setScalar(w*.1);
  }
  document.documentElement.classList.add("webgl");
  return {resize,interval:lite?32:15,paint({time,travel,phase,x,y,velocity,pulse,still}){
    u.seconds.value=time;u.pointer.value.set(x,y);u.travel.value=travel;
    u.phase.value=phase;u.warp.value=velocity;u.pulse.value=pulse;
    flight.visible=pulse>.01;
    if(pulse>.001||Math.abs(velocity)>.01)activeUntil=performance.now()+260;
    const lag=still?1:1-Math.exp(-Math.max(0,time-lastGas)*1.7);
    gas.travel.value+=(travel*.48-gas.travel.value)*lag;
    gas.phase.value+=(phase-gas.phase.value)*lag;
    lastGas=time;
    shooting.animate(time,x,y);fog.update(time,still);
    gpu.setClearColor(0x02030c,1);gpu.clear();gpu.render(sky,cam);
    for(let i=slots.length-1;i>=0;i--){
      const slot=slots[i];
      if(!slot.scene||slot.opacity<.002)continue;
      const zoom=Math.max(1,slot.zoom);
      const buffer=slot.zoom<.94?small:full;
      const reuse=zoom>1&&cached===slot&&slot.pan===slot.lastPan&&time-slot.stamp<(software?.35:.035);
      if(!reuse){
        let visible=false;
        for(const {el,root,animate,factor,px} of slot.objects){
          const bb=el.getBoundingClientRect();
          root.visible=bb.bottom>-100&&bb.top<h+100&&bb.width>0;
          if(!root.visible)continue;
          visible=true;
          const size=bb.width*factor/zoom;
          px.value=Math.min(4.5,Math.max(.42,size/800))*buffer.width/w;
          const cy=-h*u.horizon.value*.5;
          root.position.set((bb.left+(bb.width-w)/2)/zoom,cy+((h-bb.height)/2-bb.top-cy)/zoom,el.classList.contains("hero-visual")?4600:0);
          root.scale.setScalar(size*.1);
          animate(time,x,y);
        }
        if(!visible)continue;
        slot.scene.traverse(prepare);
        gpu.setRenderTarget(buffer);gpu.setClearColor(0,0);gpu.clear();
        gpu.render(slot.scene,cam);gpu.setRenderTarget(null);
        if(buffer===full){cached=slot;slot.stamp=time;slot.lastPan=slot.pan}
      }
      scale.value=zoom;tex.value=buffer.texture;opacity.value=slot.opacity;
      gpu.render(composite,cam);
    }
  }};
}

function simple(canvas,slots,refresh){
  document.documentElement.classList.add("simple-space");
  const ctx=canvas.getContext("2d");
  laptop(refresh,document.querySelector(".workstation"));
  const stars=Array.from({length:1450},()=>[Math.random()-.5,Math.random()-.5,Math.random()]);
  const art=slots.flatMap(slot=>Array.from(slot.plane.querySelectorAll(".astro,.galaxy,.sunrise"),el=>{
    const c=el.querySelector("canvas")||el.appendChild(document.createElement("canvas"));
    return {slot,el,canvas:c,ctx:c.getContext("2d"),type:el.classList.contains("astro")?el.classList[1]:el.classList[0]};
  }));
  return {interval:30,resize(){
    canvas.width=canvas.clientWidth;canvas.height=canvas.clientHeight;
    for(const a of art){
      a.width=a.el.clientWidth;a.height=a.el.clientHeight;
      a.canvas.width=a.width*1.5;a.canvas.height=a.height*1.5;
      a.ctx.scale(1.5,1.5);
    }
  },paint({travel,time,pulse}){
    const w=canvas.width,h=canvas.height;
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle=ctx.strokeStyle="#a4ceff";
    for(const [x,y,z] of stars){
      const t=(z+travel*.092+time*.008)%1;
      const X=x*w/(1.38-1.14*t),Y=y*h/(1.38-1.14*t);
      ctx.globalAlpha=Math.sin(t*Math.PI)*.8;
      if(pulse>.05){
        ctx.beginPath();ctx.moveTo(w/2+X,h/2+Y);ctx.lineTo(w/2+X*(1-.21*pulse),h/2+Y*(1-.21*pulse));ctx.stroke();
      }else ctx.fillRect(w/2+X,h/2+Y,1.45,1.45);
    }
    for(const a of art)if(a.slot.opacity>.001&&a.width)drawScene(a,a.type,time,meteor);
  }};
}
