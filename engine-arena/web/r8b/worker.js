const wasm=fetch('./zoria_world.wasm').then(async r=>{if(!r.ok)throw Error('world WASM unavailable');return (await WebAssembly.instantiate(await r.arrayBuffer(),{})).instance.exports;});
self.onmessage=async({data:{x,z,ticket}})=>{try{
 const w=await wasm,n=w.zoria_terrain_generate(x,z);if(n!==1089)throw Error('bad height count');
 const heights=new Float32Array(w.memory.buffer,w.zoria_terrain_ptr(),n).slice();
 self.postMessage({x,z,ticket,heights},[heights.buffer]);
}catch(e){self.postMessage({x,z,ticket,error:String(e)});}};
