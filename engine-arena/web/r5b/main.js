import init,{WebRenderer} from '../r1/pkg-r4/zoria_renderer.js';
const s=document.querySelector('#status'),button=document.querySelector('#toggle');
try{
 await init();
 const response=await fetch('../r1/model.glb');if(!response.ok)throw Error('GLB unavailable');
 const r=await WebRenderer.create(document.querySelector('#scene'),new Uint8Array(await response.arrayBuffer()));
 const captures=[];
 for(const phase of [false,true]){
  r.set_shadows(phase);
  captures.push(await r.capture(.65));
 }
 window.__r5captures=captures;
 let enabled=true,frames=0,last=performance.now(),samples=[],start=last;
 button.addEventListener('click',()=>{enabled=!enabled;button.textContent=enabled?'Disable shadows':'Enable shadows';});
 function tick(t){
  try{
   const phase=(t-start)*.001;
   r.set_shadows(enabled);
   r.frame(.65,0);
   samples.push(t-last);last=t;frames++;
   if(samples.length===120){samples.sort((a,b)=>a-b);s.textContent='p95 '+samples[113].toFixed(2)+' ms';samples=[];}
   window.__r5={frames,enabled,triangles:r.triangles(),phase};
   requestAnimationFrame(tick);
  }catch(e){s.textContent='error: '+e;console.error(e);}
 }
 requestAnimationFrame(tick);
}catch(e){s.textContent='error: '+e;console.error(e);}
