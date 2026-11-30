const $=id=>document.getElementById(id);
const status=$('status'),angle=$('angle'),live=$('live'),evidence=$('evidence'),bench=$('bench'),rotate=$('rotate');
let z,t,loading=false,mode='evidence',running=false,spinning=false,raf=0,epoch=0;
let gpuInfo={available:Boolean(navigator.gpu),secure:isSecureContext,adapter:'未检测',fallback:null};
const historical={z:[16.8,16.8,.2],t:[16.8,17.7,.1]};
const quant=(a,q)=>[...a].sort((x,y)=>x-y)[Math.floor((a.length-1)*q)];
function metrics(prefix,values){for(const [key,v] of Object.entries({p95:values[0],p99:values[1],cpu:values[2]}))$(prefix+'-'+key).textContent=v.toFixed(2)+' ms';}
function setMode(next){
 mode=next;epoch++;cancelAnimationFrame(raf);running=false;spinning=false;rotate.textContent='旋转';
 for(const p of ['z','t']){$(p+'-image').hidden=next==='live';$(p+'-canvas').hidden=next!=='live';}
 evidence.classList.toggle('active',next==='evidence');live.classList.toggle('active',next==='live');
 $('mode-label').textContent=next==='evidence'?'历史实测证据':'实时双引擎';
 angle.disabled=bench.disabled=rotate.disabled=next!=='live';
}
function drawBoth(){const a=Number(angle.value);z.frame(a,0);t.frame(a);}
function loop(){if(mode!=='live'||running)return;try{if(spinning){angle.value=(Number(angle.value)+.012)%6.283;}drawBoth();raf=requestAnimationFrame(loop);}catch(e){setMode('evidence');status.textContent='实时绘制中断：'+e.message+'。已返回实测画面。';}}
evidence.onclick=()=>{setMode('evidence');metrics('z',historical.z);metrics('t',historical.t);status.textContent='历史实测：Z890 RTX 5070 Ti，同资产 GPU 回读；不是当前设备实时 FPS。';};
live.onclick=async()=>{if(loading||running)return;loading=true;live.disabled=true;try{
 if(!z||!t){
  const gpu=await navigator.gpu?.requestAdapter();
  if(!gpu)throw Error('未找到 WebGPU 适配器');
  gpuInfo={available:true,secure:isSecureContext,adapter:(gpu.info.vendor||'未披露')+' / '+(gpu.info.architecture||'未披露'),fallback:gpu.info.isFallbackAdapter};
  refreshDiagnostic();
  if(gpu.info.isFallbackAdapter)throw Error('检测到软件回退，不计入硬件测评');
  status.textContent='正在加载本地 GLB、Rust WASM 和 Three.js…';
  if(!navigator.gpu)throw Error('浏览器未提供 WebGPU；请使用支持 WebGPU 的 Chrome/Edge，或查看实测画面');
  const [w,ref,response]=await Promise.all([import('../r1/pkg-r4/zoria_renderer.js'),import('./reference.js'),fetch('../r1/model.glb')]);
  if(!response.ok)throw Error('资产加载失败');
  await w.default();const bytes=new Uint8Array(await response.arrayBuffer());
  z=await w.WebRenderer.create($('z-canvas'),bytes);t=await ref.createReference($('t-canvas'),bytes);
  $('hardware').textContent='当前设备 WebGPU：'+(gpu?.info.vendor||'未披露')+' / '+(gpu?.info.architecture||'未披露')+'；回退适配器：'+String(gpu?.info.isFallbackAdapter)+'。WebGL：'+t.adapter;
  if(gpu?.info.isFallbackAdapter)throw Error('检测到软件回退，不计入硬件测评');
  if(z.triangles()!==t.triangles)throw Error('模型三角形不一致');
 }
 setMode('live');for(const p of ['z','t'])for(const k of ['p95','p99','cpu'])$(p+'-'+k).textContent='待测';
 status.textContent='实时对照已启动。两侧同步视角；点击顺序性能测试获得当前设备指标。';loop();
}catch(e){z?.free?.();t?.dispose?.();z=t=undefined;setMode('evidence');status.textContent='实时渲染不可用：'+e.message+'。仍可查看真实历史 GPU 回读。';console.warn(e);}finally{loading=false;live.disabled=false;}};
angle.oninput=()=>{if(mode==='live'&&!running)drawBoth();};rotate.onclick=()=>{spinning=!spinning;rotate.textContent=spinning?'停止旋转':'旋转';};
function runOne(frame,label,token){return new Promise((resolve,reject)=>{
 let n=0,last=0,intervals=[],submit=[];
 function step(ts){if(token!==epoch){reject(Error('测试已取消'));return;}
 try{const start=performance.now();frame();const cpu=performance.now()-start;
 if(n>=120){intervals.push(ts-last);submit.push(cpu);}last=ts;n++;
 if(n%30===0)status.textContent=label+' · '+n+'/360 帧';
 if(n===360){resolve([quant(intervals,.95),quant(intervals,.99),quant(submit,.5)]);return;}requestAnimationFrame(step);
 }catch(e){reject(e);}}
 requestAnimationFrame(step);
 });}
bench.onclick=async()=>{if(mode!=='live'||running)return;running=true;spinning=false;rotate.textContent='旋转';cancelAnimationFrame(raf);angle.disabled=rotate.disabled=bench.disabled=live.disabled=true;const token=epoch,a=Number(angle.value);
 try{const rz=await runOne(()=>z.frame(a,0),'ZoriaEngine',token);metrics('z',rz);
 const rt=await runOne(()=>t.frame(a),'Three.js',token);metrics('t',rt);
 if(token!==epoch)return;
 window.__arenaResult={z:rz,t:rt,triangles:z.triangles(),angle:a,samples:240};
 status.textContent='顺序测试完成：每侧120帧预热、240帧采样。结果仅代表本设备及本场景。';
 }catch(e){if(token===epoch)status.textContent=e.message;}
 finally{if(token===epoch){running=false;angle.disabled=rotate.disabled=bench.disabled=live.disabled=false;loop();}else live.disabled=false;}};
function diagnostic(){return {release:'Arena R4',url:location.href,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,userAgent:navigator.userAgent,webgpu:gpuInfo,mode};}
function refreshDiagnostic(){const d=diagnostic();$('device-info').textContent='Arena R4 · '+d.viewport.join(' × ')+' · DPR '+d.dpr+' · 安全上下文 '+(d.webgpu.secure?'是':'否')+' · WebGPU '+(d.webgpu.available?'可用':'不可用')+' · '+d.webgpu.adapter+(d.webgpu.fallback===null?'':d.webgpu.fallback?' · 软件回退':' · 非软件回退');}
refreshDiagnostic();addEventListener('resize',refreshDiagnostic);
if(navigator.gpu)navigator.gpu.requestAdapter().then(a=>{gpuInfo.adapter=a?(a.info.vendor||'未披露')+' / '+(a.info.architecture||'未披露'):'未找到适配器';gpuInfo.fallback=a?.info.isFallbackAdapter??null;refreshDiagnostic();}).catch(()=>{gpuInfo.adapter='检测失败';refreshDiagnostic();});
$('copy-diagnostic').onclick=async()=>{const data=JSON.stringify(diagnostic(),null,2);try{await navigator.clipboard.writeText(data);$('copy-diagnostic').textContent='已复制';}catch{window.prompt('复制设备诊断',data);}};
window.__arenaReady=()=>({mode,loading,running,triangles:z?.triangles()??0});
