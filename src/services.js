import * as T from "three";
import {RoundedBoxGeometry} from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export function serviceObject(id){
  const root=new T.Group(),moving=new T.Group();
  root.add(moving);
  const blue=new T.MeshPhongMaterial({color:0x1159ed,specular:0x93fbff,shininess:13});
  const glass=new T.MeshPhongMaterial({color:0x03163c,specular:0x209dff,shininess:35});
  const cyan=new T.MeshBasicMaterial({color:0x86f6ff});
  const white=new T.MeshPhongMaterial({color:0xbcdeff,specular:0xffffff});
  function mesh(geometry,material,x,y,z,parent=root){
    const model=new T.Mesh(geometry,material);
    model.position.set(x,y,z);parent.add(model);return model;
  }
  function block(x,y,z,w,h,d,m=blue,r=.13,parent){
    return mesh(new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z,parent);
  }
  function bead(x,y,z,r,m=cyan,parent){
    return mesh(new T.SphereGeometry(r,24,16),m,x,y,z,parent);
  }
  if(id===0){
    block(0,0,0,7.2,5.2,.58,blue,.27);
    block(0,-.39,.28,6.5,3.7,.13,glass);
    for(let i=0;i<3;i++)bead(i*.61-2.73,2,.32,.137,cyan);
    for(let i=0;i<3;i++)block(-1.26,-i*.74+.47,.36,2.8-.53*i,.16,.14,i?blue:cyan);
    const shape=new T.Shape();
    [[0,0],[.36,-2.62],[.98,-1.98],[1.55,-3],[2.1,-2.71],[1.57,-1.66],[2.37,-1.65]].forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));
    shape.closePath();
    mesh(new T.ExtrudeGeometry(shape,{depth:.23,bevelThickness:.07,bevelSize:.06}),white,.74,.62,.67,moving);
  }
  if(id===1)for(let i=-1;i<=1;i++){
    const y=i*1.79;
    block(0,y,0,6,1.24,3.7,blue,.3);
    block(0,y,1.86,5.42,.74,.09,glass);
    for(let j=0;j<3;j++)bead(1.2+j*.56,y,1.92,.127,cyan);
    block(-1.43,y,1.92,1.72,.122,.08,cyan);
  }
  if(id===2){
    block(0,-.74,0,5.5,4.92,2.36,blue,.33);
    for(const z of [-.82,.82])mesh(new T.TorusGeometry(1.38,.165,12,42,Math.PI),white,0,1.69,z);
    for(const z of [-.82,.82])for(const x of [-1.38,1.38])block(x,1.84,z,.315,1.3,.31,white);
    block(-.39,-1.34,1.26,1.29,.29,.17,cyan).rotation.z=-.78;
    block(.68,-1,1.26,2.22,.29,.17,cyan).rotation.z=.79;
  }
  if(id===3){
    for(let j=0;j<2;j++){
      const unit=new T.Group();moving.add(unit);
      unit.position.set(j?1.55:-1.55,j?-1.16:1.16,0);
      mesh(new T.TorusGeometry(1.25,.53,12,48),j?white:blue,0,0,0,unit);
      for(let k=0;k<10;k++){
        const a=k*Math.PI*.2;
        block(1.78*Math.cos(a),1.78*Math.sin(a),0,.86,.65,.77,j?white:blue,.12,unit).rotation.z=a;
      }
    }
  }
  if(id===4){
    const edges=new T.EdgesGeometry(new T.IcosahedronGeometry(3.04));
    const lines=new T.LineSegments(edges,new T.LineBasicMaterial({color:0x84eaff}));moving.add(lines);
    const v=edges.attributes.position;
    for(let i=0;i<v.count;i+=2)bead(v.getX(i),v.getY(i),v.getZ(i),.23,cyan,moving);
    mesh(new T.IcosahedronGeometry(1.86),blue,0,0,0);
  }
  if(id===5){
    for(let i=0;i<2;i++)for(let j=0;j<2;j++){
      const lifted=i===1&&j===1;
      const x=i*3.13-1.56,y=j*3.13-1.56;
      block(x,y,lifted?1.53:0,2.81,2.81,2.81,lifted?white:blue,.26,lifted?moving:root);
      if(!lifted)block(x,y,1.4,1.79,1.79,.05,glass);
    }
  }
  return {root,animate(t,x,y){
    root.rotation.set(.28+.08*Math.cos(t+id)+y*.16,-.43+.31*Math.sin(t*.8+id)+x*.2,.04);
    if(id===0)moving.position.y=.29*Math.sin(t*2.);
    if(id===3)moving.children.forEach((gear,k)=>gear.rotation.z=k?t*.64+.33:-t*.64);
    if(id===4)moving.rotation.set(t*.42,t*.65,.33);
    if(id===5)moving.position.y=.42*Math.sin(t*1.9);
  }};
}

