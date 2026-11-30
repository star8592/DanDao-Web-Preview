import init,{WebRenderer} from '../r1/pkg-r4/zoria_renderer.js';
const status=document.querySelector('#status'),exposure=document.querySelector('#exposure');
try{
 await init();const response=await fetch('../r1/model.glb');if(!response.ok)throw Error('asset unavailable');
 const r=await WebRenderer.create_hdr(document.querySelector('#scene'),new Uint8Array(await response.arrayBuffer()));
 r.set_point_lights(new Float32Array([.22,.24,.22,1.5,1,.35,.08,8]));
 const captures=[];for(const e of [.25,1,4]){r.set_exposure(e);captures.push(await r.capture(.65));}
 window.__hdrCaptures=captures;
 let frames=0,last=performance.now(),samples=[];
 function tick(t){try{
  const v=2**Number(exposure.value);r.set_exposure(v);r.frame(.65,0);
  document.querySelector('#value').textContent=v.toFixed(2);
  samples.push(t-last);last=t;frames++;
  if(samples.length===120){samples.sort((a,b)=>a-b);status.textContent='P95 '+samples[113].toFixed(2)+' ms';samples=[];}
  window.__hdr={frames,exposure:v,triangles:r.triangles()};requestAnimationFrame(tick);
 }catch(e){status.textContent='error: '+e;console.error(e);}}
 requestAnimationFrame(tick);
}catch(e){status.textContent='error: '+e;console.error(e);}
