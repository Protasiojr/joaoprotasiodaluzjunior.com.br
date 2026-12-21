import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { projectNeo } from "./neo-canvas.js";
import neo from "./macbook-neo.glb";

// Keep the original glyphs, bezel and camera from the GLB. Reveal the function
// one line at a time on the existing display UVs, without uploading a canvas per frame.
function liveDisplay(map) {
  const row={value:12},column={value:11},blink={value:0};
  map.anisotropy=8;
  const material=new T.ShaderMaterial({
    uniforms:{editor:{value:map},row,column,blink},
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D editor;
      uniform float row,column,blink;
      varying vec2 coord;
      void main(){
        vec3 color=texture2D(editor,coord).rgb;
        vec2 p=coord*vec2(1600.,1024.)-vec2(42.,44.);
        float line=floor((p.y-93.)/60.);
        float x=145.+column*27.49;
        if(p.y>=93. && p.y<873. && p.x>122. && p.x<1515.){
          vec3 bg=mix(vec3(.005,.012,.031),vec3(.002,.004,.01),clamp(p.x/1516.,0.,1.));
          if(line>row || (line==row && p.x>x) || (line==12. && p.x>448.))color=bg;
          if(line==row){
            color+=vec3(.006,.016,.038);
            if(abs(p.x-x-4.)<2.6 && abs(p.y-121.-60.*row)<23.)color+=blink*vec3(.18,.76,1.);
          }
        }
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  return {material,update(r,c,b){row.value=r;column.value=c;blink.value=b}};
}

function typing(t,still){
  const lengths=[24,37,33,33,1,0,11];
  const step=still?7:(t%9.6)*1.12;
  const i=Math.min(6,Math.floor(step));
  return [6+i,Math.floor(lengths[i]*Math.min(1,(step-i)*1.12)),still?0:Number(step<7||t%1<.56)];
}

export function laptop(refresh,canvas){
  const root=new T.Group(),pivot=new T.Group();
  root.add(pivot);
  let screen;
  // Bundling the GLB also lets the portable HTML work offline over file://.
  new GLTFLoader().parseAsync(neo.buffer,"").then(({scene})=>{
    scene.position.y=-9.9;
    pivot.scale.setScalar(.237);
    pivot.add(scene);
    if(canvas){
      pivot.rotation.set(.33,-.4,.025,"ZXY");
      const draw=projectNeo(canvas,root);
      let frame=0,previous="";
      function tick(now){
        const still=document.documentElement.dataset.motion==="off";
        if(!still&&canvas.getBoundingClientRect().bottom<0)return;
        const state=typing(now*.001,still);
        if(previous!==state.join()){draw(...state);previous=state.join()}
        if(!still)frame=requestAnimationFrame(tick);
      }
      function restart(){cancelAnimationFrame(frame);frame=requestAnimationFrame(tick)}
      document.addEventListener("motionchange",restart);
      if(window.IntersectionObserver)new IntersectionObserver(([entry])=>{
        if(entry.isIntersecting)restart();
        else cancelAnimationFrame(frame);
      }).observe(canvas);
      restart();
      document.documentElement.classList.add("neo-ready");
      return;
    }
    scene.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const m=mesh.material;
      if(m.emissiveMap){
        screen=liveDisplay(m.emissiveMap);
        mesh.material=screen.material;
      }else{
        // A neutral fill keeps the anodized metal distinct from the blue rim light.
        m.emissive.copy(m.color).multiply(new T.Color(.36,.28,.2));
        if(m.map){m.map.anisotropy=8;m.emissiveMap=m.map}
      }
      mesh.frustumCulled=false;
    });
    if(!screen)throw new Error("MacBook Neo sem tela");
    document.documentElement.classList.add("neo-ready");
    refresh();
  }).catch(error=>{
    document.documentElement.classList.add("neo-fallback");
    console.error("Falha ao abrir o MacBook Neo",error);
  });
  return {root,animate(t,x,y){
    screen?.update(...typing(t,document.documentElement.dataset.motion==="off"));
    pivot.rotation.set(.32+.08*y+.019*Math.cos(t*1.26),-.4+.18*x,.025+.018*Math.sin(t*.9),"ZXY");
    pivot.position.y=.094*Math.sin(t*1.39);
  }};
}

