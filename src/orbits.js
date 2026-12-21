// Trilhas em dois planos para o laptop ocultar a metade distante de cada órbita.
// Também funcionam nos navegadores em que o WebGL está desativado.
export function createOrbits(stage) {
  const layers = Array.from(stage.querySelectorAll(".trails"), c => c.getContext("2d"));
  if (layers.some(ctx => !ctx)) return () => {};
  let width = 0, height = 0, time = 0;
  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    const dpr = Math.min(3, Math.max(1.25, window.devicePixelRatio));
    for (const ctx of layers) {
      ctx.canvas.width = Math.round(width * 1.5 * dpr);
      ctx.canvas.height = Math.round(height * 1.5 * dpr);
      ctx.setTransform(dpr,0,0,dpr,width*.25*dpr,height*.25*dpr);
    }
  }
  resize();
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(stage);
  else window.addEventListener("resize",resize);

  const tau = 2 * Math.PI;
  const motes = Array.from({length:100},(_,i) => ({
    angle: Math.random()*tau, size: .6+Math.random()*1.1, offset: Math.random()-.5, speed: .24+.08*(i%5)
  }));
  function point(angle, lane) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const tilt = -.125 + .06 * Math.sin(time*1.15) + .012 * lane;
    const offset = .032 * Math.sin(3*angle + time*1.5 + lane*.38);
    return [
      width*(.589 + (.501 + lane*.006 + offset*.31)*dx),
      height*(.53 + (.375 + lane*.012 + offset)*dy + dx*tilt)
    ];
  }
  function glow(ctx, x, y, radius, color) {
    const fill = ctx.createRadialGradient(x,y,0,x,y,radius);
    fill.addColorStop(0,"#ecffff");
    fill.addColorStop(.09,color);
    fill.addColorStop(.32,"#157cff66");
    fill.addColorStop(1,"#0845ff00");
    ctx.fillStyle=fill;
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
  }
  const plane = a => layers[Math.sin(a)>0 ? 1 : 0];
  return (dt) => {
    time += dt;
    for (let side=0;side<2;side++) {
      const ctx = layers[side];
      ctx.clearRect(-width*.25,-height*.25,width*1.5,height*1.5);
      ctx.globalCompositeOperation="lighter";
      ctx.lineCap="round";
      const gradient = ctx.createLinearGradient(0,0,width,0);
      gradient.addColorStop(0,"#187eff00");
      gradient.addColorStop(.19,"#00eaff");
      gradient.addColorStop(.52,"#235aff");
      gradient.addColorStop(.78,"#845eff");
      gradient.addColorStop(1,"#00dfff");
      for (let lane=-3;lane<=3;lane++) {
        const path = new Path2D();
        for (let j=0;j<=110;j++) {
          const a = Math.PI * (1-side+j/110);
          const [x,y]=point(a,lane);
          if(j===0) path.moveTo(x,y);
          else path.lineTo(x,y);
        }
        ctx.strokeStyle=gradient;
        ctx.globalAlpha = lane===0 ? .69 : .2 - Math.abs(lane)*.032;
        ctx.lineWidth = lane===0 ? 1.3 : .85;
        ctx.stroke(path);
        if(lane===0) {
          for (const thickness of [7,18,36]) {
            ctx.globalAlpha=.19/Math.sqrt(thickness);
            ctx.lineWidth=thickness;
            ctx.stroke(path);
          }
        }
      }
      ctx.globalAlpha=1;
    }
    for (const p of motes) {
      const a=p.angle+time*p.speed;
      const [x,y]=point(a,p.offset*10);
      const ctx=plane(a);
      ctx.fillStyle="#5bcfff";
      ctx.globalAlpha=.5+.4*Math.sin(a*5+time);
      ctx.beginPath();ctx.arc(x,y,p.size,0,tau);ctx.fill();
      ctx.globalAlpha=1;
    }
    for (let i=0;i<3;i++) {
      const a=time*1.27 + i*tau/3 + .35;
      const color=["#58faff","#409fff","#b08aff"][i];
      const lane=[0,-1,1][i];
      for (let s=35;s>0;s--) {
        const t=a-s*.022;
        const ctx=plane(t);
        const [x,y]=point(t,lane);
        const [x1,y1]=point(t+.023,lane);
        ctx.lineWidth=.5+2*(1-s/36);
        ctx.globalAlpha=(1-s/36)**2;
        ctx.strokeStyle=color;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x1,y1);ctx.stroke();
        ctx.globalAlpha=1;
      }
      const [x,y]=point(a,lane);
      const ctx=plane(a);
      glow(ctx,x,y,Math.max(14,width*.036),color);
      ctx.fillStyle="#eaffff";
      ctx.beginPath();ctx.arc(x,y,2.6,0,tau);ctx.fill();
    }
  };
}
