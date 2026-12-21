import { Vector3, Color } from "three";

// No WebGL 2: project the same textured triangles once into a depth buffer.
// Repaint only the editor with a 2D transform as the cursor moves.
export function projectNeo(canvas,model){
  const w=canvas.width=1500,h=canvas.height=1000,scale=w*.0955;
  const ctx=canvas.getContext("2d"),frame=ctx.createImageData(w,h);
  const depth=new Float32Array(w*h).fill(-Infinity);
  model.updateMatrixWorld(true);
  let display;
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const {geometry,material}=mesh;
    const {position,uv}=geometry.attributes;
    const tex=material.map?.image;
    let pixels;
    if(tex){
      const surface=document.createElement("canvas");
      surface.width=tex.width;surface.height=tex.height;
      const paint=surface.getContext("2d");
      paint.drawImage(tex,0,0);
      pixels=paint.getImageData(0,0,tex.width,tex.height).data;
    }
    const tint=new Color().copy(material.color).convertLinearToSRGB();
    if(material.emissiveMap)display={tex,mesh};
    function project(x,y,z){
      const v=new Vector3(x,y,z).applyMatrix4(mesh.matrixWorld);
      v.x=w*.5+scale*v.x;v.y=h*.5-scale*v.y;
      return v;
    }
    const vertices=Array.from({length:position.count},(_,i)=>project(position.getX(i),position.getY(i),position.getZ(i)));
    const ids=geometry.index.array;
    const wrap=n=>n-Math.floor(n);
    for(let i=0;i<ids.length;i+=3){
      const ia=ids[i],ib=ids[i+1],ic=ids[i+2];
      const a=vertices[ia],b=vertices[ib],c=vertices[ic];
      const dx=b.x-a.x,dy=b.y-a.y,ex=c.x-a.x,ey=c.y-a.y;
      const area=dx*ey-dy*ex;
      if(Math.abs(area)<.0001)continue;
      const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),x1=Math.min(w-1,Math.ceil(Math.max(a.x,b.x,c.x)));
      const y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),y1=Math.min(h-1,Math.ceil(Math.max(a.y,b.y,c.y)));
      const light=material.emissiveMap?1:area>0?.58:.91;
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const k=((x-a.x)*ey-(y-a.y)*ex)/area,l=((y-a.y)*dx-(x-a.x)*dy)/area,m=1-k-l;
        if(Math.min(k,l,m)<-.00001)continue;
        const z=m*a.z+k*b.z+l*c.z,idx=y*w+x;
        if(z<=depth[idx])continue;
        depth[idx]=z;
        let r=tint.r*255,g=tint.g*255,bv=tint.b*255;
        if(pixels){
          const u=wrap(m*uv.getX(ia)+k*uv.getX(ib)+l*uv.getX(ic));
          const v=wrap(m*uv.getY(ia)+k*uv.getY(ib)+l*uv.getY(ic));
          const j=4*(Math.floor(v*tex.height)*tex.width+Math.floor(u*tex.width));
          r=pixels[j];g=pixels[j+1];bv=pixels[j+2];
        }
        const j=4*idx;
        frame.data[j]=r*light;frame.data[j+1]=g*light;frame.data[j+2]=bv*light;frame.data[j+3]=255;
      }
    }
  });
  ctx.putImageData(frame,0,0);
  const {tex,mesh}=display;
  // Active pixels occupy (42,44) to (1558,992) in the 1600 x 1024 UV layout.
  function point(x,z){
    z-=22*17.509/948; // The GLB maps the first 22 pixels to the top bezel.
    const v=new Vector3(x,10.401,z).applyMatrix4(mesh.matrixWorld);
    return [w*.5+scale*v.x,h*.5-scale*v.y];
  }
  const [x,y]=point(-13.9978,19.8877),[r,s]=point(13.9978,19.8877),[u,v]=point(-13.9978,2.3787);
  ctx.setTransform((r-x)/1516,(s-y)/1516,(u-x)/948,(v-y)/948,x,y);
  ctx.imageSmoothingQuality="high";
  ctx.beginPath();ctx.rect(120,454,1395,422);ctx.clip();
  return (row,column,blink)=>{
    const at=145+column*27.49,top=93+row*60;
    ctx.drawImage(tex,-42,-44,1600,1024);
    ctx.fillStyle="#0e182a";
    ctx.fillRect(120,top+60,1396,430);
    ctx.fillRect(at,top,1516-at,60);
    ctx.fillStyle="#438dff27";ctx.fillRect(120,top,1396,60);
    if(blink){ctx.fillStyle="#60dfff";ctx.fillRect(at+1,top+5,6,46)}
  };
}

