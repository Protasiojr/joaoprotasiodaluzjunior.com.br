import * as T from "three";
import {noiseGLSL} from "./atmosphere.js";

const tau=Math.PI*2;
const diskVertex=`varying vec2 v; void main(){ v=(uv-.5)*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
function material(u,vertexShader,fragmentShader,extra={}){
  return new T.ShaderMaterial({uniforms:u,transparent:true,blending:T.AdditiveBlending,
    depthWrite:false,vertexShader,fragmentShader,...extra});
}
function cloud(u,random,n,vertex,fragment){
  const attr=new Float32Array(3*n);
  for(let i=0;i<attr.length;i++)attr[i]=random();
  const geom=new T.BufferGeometry();
  geom.setAttribute("position",new T.BufferAttribute(attr,3));
  const points=new T.Points(geom,material(u,vertex,fragment||`
    varying vec4 color;
    void main(){
      float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(color.rgb,color.a*(exp(-28.*r*r)+.16*exp(-10.*r*r)));
    }`));
  points.frustumCulled=false;
  return points;
}
function halo(size,color,intensity=1){
  const mesh=new T.Mesh(new T.PlaneGeometry(size,size),material({
    tint:{value:new T.Vector3(...color)},strength:{value:intensity}
  },diskVertex,`
    varying vec2 v; uniform vec3 tint; uniform float strength;
    void main(){
      float r=length(v);
      gl_FragColor=vec4(tint,strength*pow(max(0.,1.-r),3.));
    }`));
  return mesh;
}
function disk(size,u,frag){
  return new T.Mesh(new T.PlaneGeometry(size,size),material(u,diskVertex,
    noiseGLSL+`varying vec2 v; uniform float seconds;`+frag,{side:T.DoubleSide}));
}

export function galaxy(u,random,lite){
  const root=new T.Group(), spiral=new T.Group();
  root.add(spiral);
  const dust=disk(10,u,`
    void main(){
      float r=length(v);
      if(r>1.)discard;
      float a=atan(v.y,v.x)-4.1*log(1.+r*5.8);
      vec2 p=r*vec2(cos(a),sin(a));
      float n=fbm(vec3(p*12.,seconds*.027+3.));
      float f=fbm(vec3(v*29.+n*1.24,seconds*.038));
      float streak=sin(a*2.+(n-.5)*4.+(f-.5)*1.5);
      float arms=pow(.5+.5*streak,3.)+.36*pow(.5+.5*cos(a*5.+f*5.),3.);
      float flecks=smoothstep(.18,.86,n*.59+f*.41);
      float lane=smoothstep(.09,.45,abs(streak+n-.56));
      float dens=(.14+arms)*flecks*(.2+.8*lane)*exp(-r*3.)*(1.-smoothstep(.59,1.,r));
      vec3 gas=mix(vec3(.21,.32,1.),vec3(.78,.38,1.),f)*dens*2.65;
      gas+=vec3(1.,.79,.58)*exp(-r*15.)*(1.+f)*.86;
      gl_FragColor=vec4(gas,1.);
    }`);
  spiral.add(dust);
  const arms=cloud({...u,energy:{value:lite?.84:.43}},random,lite?44000:156000,`
    uniform float energy;
    uniform float seconds,px;
    varying vec4 color;
    void main(){
      float r=pow(position.x,1.26);
      float seed=fract(position.z*819.);
      float a=3.14159265*step(.5,position.y)+1.57+4.1*log(1.+r*5.8);
      a+=.69*(fract(2.*position.y)-.5)+.31*sin(position.z*248.)+.12*sin(44.*position.x);
      if(seed<.26)a+=position.z*6.28;
      vec3 pos=vec3(4.92*r*vec2(cos(a),sin(a)),(position.z-.5)*(.19+.61*exp(-r*12.)));
      vec3 tint=mix(vec3(.48,.75,1.),vec3(1.,.52,.27),step(.85,seed));
      float size=fract(position.x*12345.);
      color=vec4(tint,energy*(.16+size*.65)*(.03+.97*smoothstep(0.,.31,r))*(1.-smoothstep(.53,1.,r))*(.8+.2*sin(seconds*2.+a*38.)));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
      gl_PointSize=max(1.,px*(1.2+size*1.46+pow(size,16.)*4.));
    }`);
  spiral.add(arms);
  const center=halo(3.7,[1,.7,.48],.41);
  root.add(center);
  return {root,animate(t,x,y){
    // One clockwise rotation for the dust and the stars in the inclined disk.
    spiral.rotation.set(1.1+y*.12+.035*Math.sin(t*.18),.03,-.07-t*.06);
    root.rotation.z=.35+x*.1;
  }};
}

// A dark sphere eclipses the far disk. The rear image bends over its pole,
// while the near side crosses the lower limb with a much flatter projection.
export function singularity(u,random,lite){
  const root=new T.Group();
  const core=new T.Mesh(new T.SphereGeometry(1,144,96),new T.ShaderMaterial({
    vertexShader:`varying vec3 N;void main(){
      N=normalMatrix*normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec3 N;void main(){
      vec3 n=normalize(N);
      float fresnel=pow(1.-max(n.z,0.),2.2);
      vec3 c=vec3(.003,.006,.018)+vec3(.058,.097,.18)*pow(max(0.,n.y),1.5);
      c+=mix(vec3(.74,.34,.13),vec3(.28,.54,1.),smoothstep(-.5,.6,n.y))*fresnel;
      gl_FragColor=vec4(c,1.);
    }`
  }));
  root.add(core);
  const shade=disk(11.6,u,`
    void main(){
      float r=length(v*vec2(1.,1.53));
      gl_FragColor=vec4(.009,.016,.045,.81*(1.-smoothstep(.33,1.,r)));
    }`);
  shade.material.blending=T.NormalBlending;
  shade.material.side=T.FrontSide;
  shade.renderOrder=-3;
  shade.position.z=-1.22;
  root.add(shade);
  const optics={...u,inclination:{value:.155}};
  const diskLight=disk(11.6,optics,`
    uniform float inclination;
    float gaussian(float x){return exp(-x*x);}
    // Coordinates on a differentially rotating annulus. Compress the radial
    // coordinate to preserve detail near the inner edge of the disk.
    float streams(float r,float a){
      float l=log(max(r,.9));
      float orbit=a+seconds*1.48/pow(max(r,1.),1.28)-l*1.4;
      vec3 p=vec3(cos(orbit),sin(orbit),l*8.);
      float turbulence=fbm(p*1.86+vec3(0.,0.,seconds*.043));
      float filament=noise3(vec3(p.xy*3.,p.z*8.+turbulence*3.));
      float bands=.5+.5*sin(l*143.+7.*turbulence+sin(orbit*3.));
      float weight=1.-smoothstep(.035,.095,fwidth(l));
      return .26+1.05*turbulence*turbulence+
             weight*(.65*filament*filament+.39*bands*bands);
    }
    void main(){
      vec2 p=v*5.8;
      float x=p.x,y=p.y,r=length(p);
      float fade=1.-smoothstep(3.45,5.64,length(p*vec2(1.,1.67)));
      if(fade<.001)discard;
      float x2=x*x;
      float arch=1.11*exp(-.45*x2-.168*x2*x2);
      float plane=y+.255+.025*sin(1.6*x+seconds*.32);
      float above=(plane-arch)/inclination;
      float below=-plane/(inclination+.025);
      float farR=length(vec2(x,above));
      float nearR=length(vec2(x,below));
      nearR+=smoothstep(3.5,8.5,nearR)*(.64*x+.15*x2);
      nearR+=.13*sin(2.3*x+seconds*.55+nearR*.9)*smoothstep(2.3,6.,nearR);
      float rear=streams(farR,atan(above,x));
      float fore=streams(nearR,atan(-below,x));
      float backMask=smoothstep(-.78,.53,above)*smoothstep(.98,1.06,r);
      float frontMask=1.-smoothstep(-.56,.72,plane/inclination);
      float back=backMask*(gaussian((farR-2.04)/.62)*1.08+
        .52*gaussian((farR-2.54)/1.43)+.12*gaussian((farR-4.3)/2.9))*rear;
      float front=frontMask*(1.56*gaussian((nearR-2.10)/.49)+
        .41*gaussian((nearR-2.48)/.97)+.125*gaussian((nearR-4.3)/3.26))*fore;
      float left=1.-.18*sin(x*1.55);
      vec3 ice=vec3(.42,.62,1.);
      vec3 hot=vec3(1.,.43,.14);
      vec3 c=back*mix(vec3(.95,1.,1.),ice,smoothstep(1.9,3.1,farR));
      vec3 nearColor=mix(vec3(1.,.99,1.),vec3(.54,.58,.95),smoothstep(2.2,3.7,nearR));
      nearColor=mix(nearColor,vec3(1.,.61,.34),smoothstep(3.35,5.8,nearR)*gaussian((x+1.)/2.62));
      c+=front*nearColor;
      c*=left;
      // Photon ring, diffuse blue halo and the secondary image under the shadow.
      float edge=abs(r-1.017);
      float warm=1.-smoothstep(-.72,.29,y);
      vec3 rim=mix(vec3(.58,.78,1.),vec3(1.,.68,.32),warm);
      c+=rim*(1.38*gaussian(edge/.043)+.62*exp(-edge*8.7));
      c+=ice*(.38*gaussian((r-1.34)/.69)+.11*gaussian((r-1.3)/1.3))*smoothstep(.97,1.18,r);
      float side=gaussian((abs(x)-1.49)/.58)*gaussian((y+.185)/.43);
      c+=mix(hot,vec3(.94,.97,1.),smoothstep(1.12,1.72,abs(x)))*side*.91*smoothstep(1.,1.16,r);
      c+=ice*.27*gaussian((r-1.05)/.25)*smoothstep(.16,1.,y);
      c+=hot*(.93*gaussian((r-1.12)/.24)+.42*gaussian((r-1.04)/.5))*warm*smoothstep(.85,1.07,r);
      float inner=gaussian((y+1.23)/.23)*gaussian((x+.63)/1.67);
      float sweep=gaussian((nearR-7.8)/1.74)*frontMask*gaussian((x+1.85)/2.8);
      c+=vec3(1.,.42,.12)*(.49*inner+.52*fore*sweep);
      c+=vec3(.68,.78,1.)*.22*gaussian((y+.62)/.085)*gaussian(x/2.4);
      gl_FragColor=vec4(1.-exp(-c*1.18),fade);
    }`);
  diskLight.position.z=1.12;
  diskLight.material.side=T.FrontSide;
  diskLight.renderOrder=2;
  root.add(diskLight);
  const motes=cloud(optics,random,lite?11500:32000,`
    uniform float seconds,px,inclination;
    varying vec4 color;
    void main(){
      float radius=1.77+pow(position.y,1.52)*4.24;
      float angle=position.x*6.283185-seconds*1.48/pow(radius,1.28);
      float x=radius*cos(angle), z=radius*sin(angle);
      float y=-.255-z*inclination;
      y+=1.11*exp(-.45*x*x-.168*x*x*x*x)*smoothstep(-.34,.39,-z);
      y+=(position.z-.5)*.18+.034*sin(4.*angle+radius*8.);
      float nearSide=smoothstep(-.12,.12,z);
      float opacity=(1.-smoothstep(2.,5.15,radius))*(.036+.13*pow(position.z,9.));
      color=vec4(mix(vec3(.49,.72,1.),vec3(1.,.59,.29),nearSide*smoothstep(2.5,4.6,radius)),opacity);
      gl_PointSize=max(1.,px*(1.12+position.z*1.62));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(x,y,z,1.);
    }`);
  motes.renderOrder=3;
  root.add(motes);
  return {root,animate(t,x,y){
    root.rotation.z=-.018+.012*Math.sin(t*.17)+x*.055;
    optics.inclination.value=.155+.007*Math.sin(t*.22)+.023*y;
  }};
}


export function pulsar(u,random,lite){
  const root=new T.Group();
  const globe=sphere(1.04,"pulsar",u);
  root.add(globe,halo(9.4,[.05,.34,.93],.84));
  const corona=disk(8,u,`
    void main(){
      float r=length(v)*4.;
      vec2 dir=normalize(v);
      float n=fbm(vec3(dir*8.+v*3.,seconds*.18));
      float bright=exp(-abs(r-1.03)*3.1);
      float strand=fbm(vec3(dir*44.,seconds*.08));
      float jet=exp(-abs(v.x)*26.)*max(0.,1.-r*.24)*2.2;
      vec3 tint=vec3(.18,.66,1.);
      gl_FragColor=vec4(tint*((n+strand)*bright*1.43+jet+.21*strand*exp(-r*.78)),1.);
    }`);
  root.add(corona);
  const jets=cloud(u,random,lite?10500:35500,`
    uniform float seconds,px; varying vec4 color;
    void main(){
      float f=fract(position.x-seconds*(-.49+position.z*.16));
      float signY=position.z>.5?1.:-1.;
      float a=position.y*6.283+f*10.-seconds*1.2;
      float r=(.04+f*.27)*(.26+fract(138.*position.z));
      vec3 p=vec3(r*cos(a),signY*(.97+f*2.83),r*sin(a));
      if(position.y<.42){
        a=position.z*6.283+seconds*.5;
        r=1.+pow(position.x,3.)*2.48;
        p=vec3(cos(a),sin(a),position.y-.21)*r;
        f=position.x;
      }
      color=vec4(.26,.75,1.,(.24+.34*position.z)*(1.-smoothstep(.4,1.,f)));
      gl_PointSize=max(1.,px*(1.45+2.*fract(position.x*300.)));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`);
  root.add(jets);
  const magnetic=new T.Group();
  for(let i=0;i<26;i++){
    const curve=new T.CubicBezierCurve3(new T.Vector3(0,1,0),new T.Vector3(2.7,2.45,0),new T.Vector3(2.7,-2.45,0),new T.Vector3(0,-1,0));
    const path=new T.Line(new T.BufferGeometry().setFromPoints(curve.getPoints(84)),
      new T.LineBasicMaterial({color:0x60ccff,opacity:.19,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
    path.rotation.y=i*tau/26;path.scale.x=.75+.27*Math.cos(3*i);magnetic.add(path);
  }
  root.add(magnetic);
  return {root,animate(t,x,y){
    root.rotation.z=-.5+.075*Math.sin(t*.43)+x*.25;
    magnetic.rotation.y=t*.44;
    globe.rotation.y=t*.52;
    corona.scale.setScalar(1+.055*Math.sin(t*3.2));
    root.rotation.x=y*.28;
  }};
}


// Surface normals are evaluated in view space. Noise follows the model,
// so continents, bands, coronal cells and cloud swirls rotate with the sphere.
const surfaces={
  pulsar:`
    float n=fbm(p*7.+.8*fbm(p*4.+seconds*.12)+seconds*.11);
    float spark=pow(max(0.,1.-abs(n-.58)*4.),4.);
    rgb=mix(vec3(.032,.21,.75),vec3(.55,.97,1.),smoothstep(.25,.77,n))+
      vec3(.33,.54,.6)*spark+vec3(.8,1.,1.)*rim;
  `,
  sun:`
    float n=fbm(p*13.+seconds*.08+fbm(p*6.-seconds*.1));
    float hot=fbm(p*45.+n*4.);
    rgb=mix(vec3(1.,.27,.04),vec3(1.,.97,.59),smoothstep(.18,.82,n*1.36-hot*.38));
    rgb+=vec3(.12,.36,.1)*rim;
  `,
  planet:`
    float b=fbm(vec3(p.x*3.,p.y*13.,p.z*3.));
    float lat=p.y+.015*sin(p.x*7.)+.023*(b-.5);
    float stripes=.074*sin(412.*lat)+.095*sin(lat*67.)+.09*cos(lat*26.)+.12*cos(lat*12.);
    vec3 surface=albedo*(.92+stripes+.18*(b-.5));
    float shadow=smoothstep(.09,.14,p.y)*(1.-smoothstep(.22,.27,p.y));
    rgb=surface*(.074+pow(max(0.,dot(N,light)),.68)*1.27)*(1.-shadow*.45*ringed);
    rgb+=rim*(.12+.5*max(0.,dot(N,light)))*vec3(.6,.82,1.);
  `,
  earth:`
    float n=fbm(p*5.55+vec3(8.,3.,15.));
    float terrain=fbm(p*47.);
    float continent=smoothstep(.49,.515,n+.055*(terrain-.5));
    vec3 ocean=mix(vec3(.014,.054,.22),vec3(.025,.29,.61),n);
    vec3 land=mix(vec3(.13,.32,.2),vec3(.53,.46,.29),smoothstep(.52,.69,n));
    vec3 cloudP=p*9.+vec3(seconds*.034,0.,0.);
    float cover=smoothstep(.44,.69,fbm(cloudP+1.26*fbm(cloudP*.7+terrain*.39)));
    float day=smoothstep(-.08,.48,dot(N,light));
    float city=pow(smoothstep(.55,.8,noise3(p*565.)),2.)*smoothstep(.55,.75,terrain);
    rgb=mix(mix(ocean,land,continent),vec3(.92,.94,1.),cover)*(.11+day*.89);
    rgb+=vec3(1.,.67,.25)*city*continent*(1.-day)*(1.-cover);
    rgb+=vec3(.07,.45,1.)*rim*1.6+vec3(.43,.72,1.)*pow(1.-N.z,12.);
  `
};
function sphere(r,type,u,color=[1,1,1],ringed=0){
  return new T.Mesh(new T.SphereGeometry(r,128,80),new T.ShaderMaterial({
    uniforms:{...u,albedo:{value:new T.Vector3(...color)},ringed:{value:ringed},light:{value:new T.Vector3(-.84,.43,.29).normalize()}},
    vertexShader:`varying vec3 localP,viewN;
      void main(){localP=normalize(position);viewN=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:noiseGLSL+`
      varying vec3 localP,viewN;
      uniform float seconds,ringed;
      uniform vec3 albedo,light;
      void main(){
        vec3 N=normalize(viewN),p=normalize(localP);
        float rim=pow(1.-clamp(N.z,0.,1.),2.8);
        vec3 rgb=vec3(0.);
        `+surfaces[type]+`
        gl_FragColor=vec4(rgb,1.);
      }`
  }));
}

function rings(r,u,random,n){
  const ring=new T.Group();
  const disk=new T.Mesh(new T.RingGeometry(1.22*r,2.39*r,360),new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{radius:{value:r}},
    vertexShader:`varying vec2 p; uniform float radius;
      void main(){p=position.xy/radius;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p; void main(){
      float r=length(p);
      float bands=.72+.1*sin(r*94.)+.08*sin(r*333.)+.1*sin(176.*r);
      float cassini=smoothstep(.018,.046,abs(r-1.94))*smoothstep(.005,.016,abs(r-2.29));
      float a=bands*cassini*smoothstep(1.22,1.48,r)*(1.-smoothstep(2.12,2.39,r));
      float shadow=smoothstep(.7,1.05,abs(p.y+.18*p.x));
      gl_FragColor=vec4(mix(vec3(.64,.58,.52),vec3(1.,.9,.71),bands)*mix(1.,shadow*.77+.23,step(0.,p.x)),a);
    }`
  }));
  disk.rotation.x=Math.PI/2;ring.add(disk);
  const debris=cloud({...u,radius:{value:r}},random,n,`
    uniform float seconds,px,radius; varying vec4 color;
    void main(){
      float r=1.3+position.y*1.05;
      float a=position.x*6.283+seconds*.31/pow(r,1.5);
      vec3 p=vec3(cos(a)*r,(position.z-.5)*.026,sin(a)*r)*radius;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      gl_PointSize=max(1.,px*(.7+1.86*position.z));
      color=vec4(1.,.86,.63,.5*smoothstep(.02,.055,abs(r-1.94)));
    }`);
  ring.add(debris);
  return ring;
}
export function saturn(u,random,lite){
  const root=new T.Group(),main=sphere(1.49,"planet",u,[.98,.79,.59],1);
  root.add(main,rings(1.49,u,random,lite?11000:37000),halo(9,[.19,.25,.5],.46));
  const moons=[.12,.059,.095,.18].map((r,i)=>{
    const m=sphere(r,"planet",u,[.71,.79,.92]);root.add(m);return m;
  });
  return {root,animate(t,x,y){
    root.rotation.set(.32+.07*Math.cos(t*.23)+y*.12,.06,.39+x*.14,"ZXY");
    main.rotation.y=.095*t;
    moons.forEach((m,i)=>{
      const a=t*(.13+.022*i)+i*1.72;
      m.position.set(4.28*Math.cos(a),.4*Math.sin(3*a),4.23*Math.sin(a));
    });
  }};
}

export function solar(u,random,lite){
  const root=new T.Group(),sun=sphere(.64,"sun",u);
  const bloom=halo(4.7,[1,.37,.045],1.64);
  root.add(sun,bloom);
  const colors=[[.82,.73,.6],[1,.79,.5],[.08,.34,1.],[1,.34,.17],[1,.68,.49],[.96,.8,.65],[.33,.89,.94],[.19,.32,1.]];
  const system=colors.map((c,i)=>{
    const r=[.057,.096,.135,.088,.32,.23,.14,.14][i];
    const body=sphere(r,i===2?"earth":"planet",u,c,i===5?1:0);
    const group=new T.Group();
    group.add(body);root.add(group);
    if(i===5)group.add(rings(r,u,random,1800));
    const orbit=[1,1.34,1.75,2.16,2.85,3.5,4.15,4.67][i];
    const arc=new T.EllipseCurve(0,0,orbit,orbit);
    const line=new T.LineLoop(new T.BufferGeometry().setFromPoints(arc.getPoints(280)),new T.LineBasicMaterial({color:0xa4cdff,opacity:.32,transparent:true,depthWrite:false}));
    line.rotation.x=Math.PI/2;root.add(line);
    return {body,group,orbit};
  });
  const belt=cloud(u,random,lite?2200:5200,`
    uniform float seconds,px; varying vec4 color;
    void main(){
      float a=position.x*6.283+seconds*.108;
      float r=2.45+(position.y-.5)*.23;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(cos(a)*r,position.z*.045,r*sin(a),1.);
      gl_PointSize=max(1.,px*(.4+2.46*position.z));
      color=vec4(.95,.74,.52,.65);
    }`);
  root.add(belt);
  return {root,animate(t,x,y){
    root.rotation.set(.52+y*.1,0,.21+x*.15,"ZXY");
    sun.rotation.y=t*.2;
    bloom.scale.setScalar(1+.055*Math.sin(t*3.));
    system.forEach(({body,group,orbit},i)=>{
      const a=t*.54/(orbit**1.5)+[.57,3.14,4.8,2.16,3.56,.15,1.83,5.83][i];
      group.position.set(orbit*Math.cos(a),0,orbit*Math.sin(a));
      group.rotation.z=i===5?.48:.18;
      body.rotation.y=t*(.16+.08*i);
      body.material.uniforms.light.value.copy(group.position).normalize().negate().applyQuaternion(root.quaternion);
    });
  }};
}

export function earth(u,random,lite,shower=false){
  const root=new T.Group();
  const radius=shower?6.25:7.85;
  const world=sphere(radius,"earth",u);
  world.material.uniforms.light.value.set(.13,.38,-.96).normalize();
  const surface=new T.Group();
  surface.position.y=-radius-(shower?1.13:0);
  surface.add(world);
  const atmosphere=disk(radius*2.44,u,`
    void main(){
      float r=length(v)*1.22;
      float h=max(0.,r-1.);
      float air=exp(-h*68.)*.69+exp(-h*15.)*.22;
      vec3 c=mix(vec3(.12,.44,1.),vec3(.79,.94,1.),exp(-h*215.));
      gl_FragColor=vec4(c,air);
    }`);
  surface.add(atmosphere);
  const flare=halo(3.8,[.98,.71,.46],1.9);
  flare.position.set(.32,radius,.82);surface.add(flare);
  const flareCore=halo(1.19,[1,.91,.76],2.4);
  flareCore.position.copy(flare.position);surface.add(flareCore);
  const ray=halo(6.1,[.58,.75,1.],.98);
  ray.scale.y=.024;ray.position.copy(flare.position);surface.add(ray);
  root.add(surface);
  const sparks=cloud(u,random,lite?2900:8600,`
    uniform float seconds,px;varying vec4 color;
    void main(){
      float a=position.x*6.28;
      float life=fract(position.y+seconds*.11);
      vec3 p=vec3(cos(a),sin(a),.38)*(.2+2.4*life);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p+vec3(.32,0.,0.),1.);
      gl_PointSize=px*(1.+position.z*2.4);
      color=vec4(1.,.65,.41,.66*(1.-life)*position.z);
    }`);
  sparks.position.y=shower?-1.13:0;
  root.add(sparks);
  return {root,animate(t,x,y){
    root.rotation.z=(shower?.32:0)+.025*x;
    world.rotation.y=t*.024+x*.24;
    world.rotation.x=.52+.03*Math.sin(t*.21);
    flare.scale.setScalar(.94+.11*Math.sin(t*1.4));
    flareCore.scale.setScalar(.9+.14*Math.cos(t*1.8));
  }};
}


export function meteors(u,random,lite,shower){
  const root=new T.Group(),count=shower?19:3;
  const heads=[];
  for(let i=0;i<count;i++){
    const red=i%3===0;
    const color=red?[1,.43,.16]:[.19,.61,1.];
    const host=new T.Group();
    const size=(i===0?1.25:.39+random()*.6)*(shower?1:.64);
    const core=new T.Mesh(new T.IcosahedronGeometry(.036,1),new T.MeshBasicMaterial({color:0xfff4ee}));
    const tail=new T.Mesh(new T.PlaneGeometry(2.86,.27),material({tint:{value:new T.Vector3(...color)}},diskVertex,`
      uniform vec3 tint;varying vec2 v;
      void main(){
        float d=(v.x+1.)*.5;
        float a=abs(v.y)/(.067+d*.23);
        gl_FragColor=vec4(mix(vec3(1.),tint,smoothstep(.02,.28,d)),(exp(-a*2.)*2.+.23*exp(-a*.51))*pow(1.-d,2.));
      }`));
    tail.position.x=1.43;
    const pieces=cloud(u,random,lite?58:150,`
      uniform float seconds,px;varying vec4 color;
      void main(){
        float f=fract(position.x+seconds*(.75+position.y*.2));
        vec3 p=vec3(1.84*f,(position.y-.5)*(.016+.22*f),(position.z-.5)*.1*f);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=max(1.,px*(1.+position.z*2.5));
        color=vec4(1.,.74,.52,(1.-f)*.83);
      }`);
    host.add(core,tail,pieces,halo(.66,color,1.18));
    const angle=(shower?.65:.32)+.15*random();
    host.rotation.z=angle;
    root.add(host);
    heads.push({host,size,angle,offset:random(),start:random(),rate:.19+random()*.19});
  }
  return {root,animate(t,x,y){
    heads.forEach(({host,size,angle,offset,start,rate},i)=>{
      const life=(offset+t*rate*(shower?1:.66))%1;
      const f=life*(shower?1:1.96);
      const s=size*Math.max(0,Math.min(1,f*6,(1-f)*6));
      host.visible=s>.001;
      host.scale.setScalar(s);
      const a=shower ? (start-.5)*6.9 : 0;
      host.position.set(a+(shower?2.7:5.8)*(1.-2*f), (shower?.72:(start-.5)*4)+(shower?2.7:5.8)*(1.-2*f)*Math.tan(angle),1+start);
    });
  }};
}

