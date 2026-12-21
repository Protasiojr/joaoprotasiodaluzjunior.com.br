import * as T from "three";

// Lattice of independent samples. Linear texture filtering interpolates in all three axes.
export function noiseVolume(random){
  const n=64, voxels=new Uint8Array(n*n*n);
  for(let i=0;i<voxels.length;i++)voxels[i]=random()*256;
  const texture=new T.Data3DTexture(voxels,n,n,n);
  texture.format=T.RedFormat;
  texture.wrapS=texture.wrapT=texture.wrapR=T.RepeatWrapping;
  texture.minFilter=texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

export const noiseGLSL=`
  uniform highp sampler3D field;
  float noise3(vec3 v){return texture(field,v/64.).r;}
  float fbm(vec3 p){
    float f=0.;
    float weight=.53;
    mat3 rot=mat3(.8,0.,.6,.36,.8,-.48,-.48,.6,.64);
    for(int i=0;i<5;i++){
      f+=weight*noise3(p);
      p=rot*p*2.08+vec3(6.2,11.1,8.7);
      weight*=.51;
    }
    return f;
  }
`;

const fullscreen=`varying vec2 v;
void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}`;

// Integrate extinction and in-scattering along each ray, compositing front to back.
// The volume is slower than the stars and can be sampled at a separate cadence.
export function clouds(renderer,u,lite,ultra){
  const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const tileScale={value:new T.Vector2(1,1)},tileOffset={value:new T.Vector2()};
  const tile={tileScale,tileOffset};
  const layer=new T.Scene(), quad=new T.PlaneGeometry(2,2);
  const cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const pass=new T.ShaderMaterial({
    depthWrite:false,depthTest:false,uniforms:{...u,...tile},vertexShader:fullscreen,
    fragmentShader:noiseGLSL+`
    varying vec2 v;
    uniform vec2 tileScale,tileOffset;
    uniform float seconds,aspect,travel,phase;
    uniform vec2 pointer;
    float density(vec3 p) {
      vec3 a=p;
      a.xy+=.45*vec2(sin(p.y*1.9+p.z),cos(p.x*1.75+p.z));
      float warp=fbm(a*1.57+vec3(0.,0.,seconds*.021));
      a+=vec3(.76,-1.,.63)*(warp-.5)*1.86;
      float n=fbm(a*3.+4.);
      float f=warp*.63+n*.37;
      float folds=exp(-24.*abs(f-.535));
      return smoothstep(.43,.69,f)*(.44+2.2*abs(n-.51))+folds*.31;
    }
    void main(){
      vec2 coord=v*tileScale+tileOffset;
      if(tileScale.x<.999)coord=.945*coord+.0275+.013*pointer+vec2(sin(seconds*.089)*.007,0.);
      vec2 q=(coord-.5)*vec2(aspect,1.);
      vec3 ro=vec3(pointer*.24+vec2(.33*sin(phase),travel*.28),seconds*.021+phase*.5);
      vec3 ray=normalize(vec3(q*1.16,1.));
      vec3 sum=vec3(0.);
      float trans=1.;
      float hash=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      float d=.72+(.45+hash*.15)/float(STEPS);
      vec3 lamp=vec3(.67*cos(phase*1.8),.3*sin(phase*2.1),1.5);
      for(int i=0;i<STEPS;i++){
        vec3 local=ray*d;
        vec3 p=ro+local+vec3(4.75,9.1,3.);
        float dens=density(p);
        vec3 delta=lamp-local;
        float scatter=1./(.32+dot(delta,delta)*3.);
        float shadow=noise3(p*2.8+normalize(delta)*.55);
        float a=1.-exp(-dens*4.1/float(STEPS));
        vec3 gas=mix(vec3(.43,.18,.65),vec3(.06,.46,.85),smoothstep(.27,.8,shadow));
        gas+=vec3(.24,.55,.8)*scatter*pow(dens,1.55);
        float rim=pow(max(0.,dens-shadow*.9),2.);
        sum+=trans*a*(gas*(.23+scatter*.36)+rim*vec3(.2,.35,.5));
        trans*=1.-a;
        d+=1.42/float(STEPS);
      }
      vec3 tint=.6+.4*cos(phase+vec3(0.,1.,3.));
      vec3 sky=vec3(.007,.012,.042)+sum*(.84+tint*.32);
      sky*=.6+.4*smoothstep(.05,.75,coord.x);
      gl_FragColor=vec4(sky,1.);
    }`,defines:{STEPS:ultra?24:lite?11:16}
  });
  layer.add(new T.Mesh(quad,pass));
  const backdrop=new T.Mesh(quad,new T.ShaderMaterial({
    depthWrite:false,depthTest:false,uniforms:{...u,...tile,clouds:{value:target.texture}},
    vertexShader:fullscreen,
    fragmentShader:`varying vec2 v; uniform sampler2D clouds; uniform vec2 pointer,tileScale,tileOffset; uniform float seconds;
      void main(){
        vec2 coord=v*tileScale+tileOffset;
        vec2 st=.945*coord+.0275+.013*pointer+vec2(sin(seconds*.089)*.007,0.);
        vec3 c=texture2D(clouds,tileScale.x<.999?v:st).rgb;
        float d=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        gl_FragColor=vec4(c+(d-.5)/255.,1.);
      }`
  }));
  backdrop.frustumCulled=false;
  backdrop.renderOrder=-500;
  let last=-1;
  return {backdrop,setTile(x=0,y=0,sx=1,sy=1){
    tileOffset.value.set(x,y);tileScale.value.set(sx,sy);last=-1;
  },resize(w,h,exact=false){
    const ratio=exact?1:Math.min(1,(ultra?2304:lite?368:800)/Math.max(w,h));
    target.setSize(Math.max(2,Math.floor(w*ratio)),Math.max(2,Math.floor(h*ratio)));
    last=-1;
  },update(time,force){
    if(!force && last>=0 && time-last<(lite?.125:.06))return;
    renderer.setRenderTarget(target);
    renderer.render(layer,cam);
    renderer.setRenderTarget(null);
    last=time;
  }};
}

export function skyParticles(u,random,count){
  const stars=new Float32Array(count*3);
  for(let i=0;i<stars.length;i++)stars[i]=random();
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.BufferAttribute(stars,3));
  const mat=new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,
    vertexShader:`
    uniform float seconds,travel,dpr,warp;
    uniform vec2 pointer;
    varying vec3 color;
    varying float spark;
    void main(){
      float z=fract(position.z-travel*.085-seconds*.008);
      float seed=fract(284.13*position.x);
      vec2 p=(position.xy-.5)*2.5/(.57+z*1.23);
      p+=pointer*(.025+z*.025);
      float bright=pow(seed,11.);
      spark=step(.978,seed);
      color=mix(vec3(.46,.62,1.),vec3(1.,.8,.64),step(.78,position.y+position.z*.08));
      color*=smoothstep(0.,.14,z)*(1.-smoothstep(.85,1.,z))*(.54+.46*sin(1253.*seed+seconds*(.67+seed)))*(.48+bright);
      gl_PointSize=dpr*(.82+1.47*seed+bright*2.+spark*16.)/(.76+z*.68);
      gl_Position=vec4(p,.9999,1.);
    }`,
    fragmentShader:`
    varying vec3 color;
    varying float spark;
    void main(){
      vec2 q=gl_PointCoord-.5;
      float r=length(q);
      float flare=exp(-1400.*r*r)*1.9+exp(-10.*r)*.65;
      flare+=.45*exp(-min(abs(q.x),abs(q.y))*137.)*exp(-r*7.);
      gl_FragColor=vec4(color,mix(1.-smoothstep(.08,.5,r),flare,spark));
    }`
  });
  const points=new T.Points(geo,mat);
  points.frustumCulled=false;points.renderOrder=-101;
  const lines=new Float32Array(6*Math.floor(count/10));
  for(let i=0;i<lines.length/6;i++){
    lines.set(stars.subarray(i*3,i*3+3),i*6);lines.set(stars.subarray(i*3,i*3+3),i*6+3);
  }
  const streaks=new T.BufferGeometry();
  streaks.setAttribute("position",new T.BufferAttribute(lines,3));
  const trails=new T.LineSegments(streaks,new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float seconds,travel,warp; uniform vec2 pointer; varying float alpha;
    void main(){
      float z=fract(position.z-travel*.085-seconds*.008);
      vec2 p=(position.xy-.5)*2.5/(.57+z*1.23)+pointer*(.025+z*.025);
      float tail=mod(float(gl_VertexID),2.);
      alpha=abs(warp)*(.64-.43*z)*(1.-tail)*smoothstep(0.,.15,z)*(1.-smoothstep(.84,1.,z));
      gl_Position=vec4(p*(1.-tail*warp*.22),.9999,1.);
    }`,
    fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(.55,.75,1.,alpha);}`
  }));
  trails.frustumCulled=false;trails.renderOrder=-99;
  return [points,trails];
}

