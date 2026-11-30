import init,{WebRenderer} from '../r1/pkg-r4/zoria_renderer.js';
const $=id=>document.getElementById(id),status=$('status');
try{
 await init();const r=await WebRenderer.create_terrain($('scene'));
 let x=0,z=0,moving=false,full=false,frames=0,last=performance.now(),samples=[],p95=0,accepted=0,cancelled=0,peak=0,failed=0;
 const active=new Map();
 function plan(){
  const ops=r.terrain_plan(x,z);
  for(let i=0;i<ops.length;i+=4){
   const [kind,cx,cz,ticket]=ops.slice(i,i+4);
   if(kind===1){const worker=active.get(ticket);if(worker){worker.terminate();active.delete(ticket);cancelled++;}continue;}
   if(active.size>=4)throw Error('actual worker budget exceeded');
   const worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});active.set(ticket,worker);peak=Math.max(peak,active.size);
   const finish=(data)=>{if(active.get(ticket)!==worker)return;worker.terminate();active.delete(ticket);if(data.error)failed++;if(r.terrain_accept(cx,cz,ticket,data.heights||new Float32Array()))accepted++;};
   worker.onmessage=e=>finish(e.data);worker.onerror=e=>finish({error:e.message});worker.postMessage({x:cx,z:cz,ticket});
  }
 }
 $('walk').onclick=()=>moving=true;$('stop').onclick=()=>moving=false;
 $('teleport').onclick=()=>{moving=false;x=x>=0?-320:320;z=64;plan();};
 $('home').onclick=()=>{moving=false;x=z=0;plan();};
 $('full').onclick=()=>{full=!full;r.terrain_full(full);$('full').textContent=full?'切回动态 LOD':'全精度对照';};
 function tick(t){try{
  let dt=Math.min(t-last,100)/1000;if(moving)x+=dt*24;plan();r.terrain_frame(x,z);frames++;
  samples.push(t-last);last=t;if(samples.length===120){samples.sort((a,b)=>a-b);p95=samples[113];samples=[];}
  window.__terrain={x,z,frames,full,resident:r.terrain_count(),tracked:r.terrain_tracked(),triangles:r.terrain_count()?r.triangles():0,inflight:active.size,peak,accepted,cancelled,failed,p95};
  status.textContent='位置 '+x.toFixed(1)+', '+z.toFixed(1)+' · 区块 '+window.__terrain.resident+' · 三角形 '+window.__terrain.triangles.toLocaleString()+' · Worker '+active.size+'/4 · P95 '+p95.toFixed(2)+' ms';
  requestAnimationFrame(tick);
 }catch(e){status.textContent='error: '+e;console.error(e);for(const w of active.values())w.terminate();}};
 requestAnimationFrame(tick);
}catch(e){status.textContent='error: '+e;console.error(e);}
