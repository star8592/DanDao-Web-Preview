import * as THREE from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
const vertexShader=`precision highp float;
uniform mat4 modelMatrix,modelViewMatrix,projectionMatrix;
uniform mat3 normalMatrix;
uniform mat4 viewMatrix;
attribute vec3 position,normal;
varying vec3 vWorld,vNormal;
void main(){vWorld=(modelMatrix*vec4(position,1.)).xyz;vec3 nv=normalMatrix*normal;mat3 vm=mat3(viewMatrix);vNormal=normalize(vec3(dot(vm[0],nv),dot(vm[1],nv),dot(vm[2],nv)));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const fragmentShader=`precision highp float;
uniform vec3 eye,base;
uniform float metal,roughness;
varying vec3 vWorld,vNormal;
void main(){
 float pi=3.14159265;vec3 n=normalize(vNormal),l=normalize(vec3(.6,1.,.8)),v=normalize(eye-vWorld),h=normalize(v+l);
 float nl=max(dot(n,l),0.),nv=max(dot(n,v),.001),nh=max(dot(n,h),0.),vh=max(dot(v,h),0.);
 float m=clamp(metal,0.,1.),r=clamp(roughness,.045,1.),a=r*r,a2=a*a;
 float d=a2/(pi*pow(nh*nh*(a2-1.)+1.,2.)),k=(r+1.)*(r+1.)/8.;
 float g=(nl/(nl*(1.-k)+k))*(nv/(nv*(1.-k)+k));
 vec3 f0=mix(vec3(.04),base,m),f=f0+(vec3(1.)-f0)*pow(1.-vh,5.);
 vec3 diffuse=(vec3(1.)-f)*(1.-m)*base/pi,spec=d*g*f/max(4.*nl*nv,.001);
 gl_FragColor=vec4(clamp((diffuse+spec)*nl*2.+base*.16,0.,1.),1.);
}`;

export async function createReference(canvas,bytes){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
 renderer.setSize(960,640,false);renderer.setPixelRatio(1);
 renderer.setClearColor(new THREE.Color().setRGB(.025,.035,.05,THREE.SRGBColorSpace),1);
 const gl=renderer.getContext(),dbg=gl.getExtension('WEBGL_debug_renderer_info');
 const adapter=dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):'unknown';
 const scene=new THREE.Scene();
 const {scene:model}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 model.updateMatrixWorld(true);scene.add(model);
 const bbox=new THREE.Box3().setFromObject(model,true),center=bbox.getCenter(new THREE.Vector3()),radius=bbox.getSize(new THREE.Vector3()).length()/2;
 const camera=new THREE.PerspectiveCamera(45,1.5,radius*.01,radius*20);
 let triangles=0;
 model.traverse(o=>{if(!o.isMesh)return;const m=o.material;if(Array.isArray(m))throw Error('multi-material not supported');triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;o.material=new THREE.RawShaderMaterial({vertexShader,fragmentShader,uniforms:{eye:{value:camera.position},base:{value:m.color.clone()},metal:{value:m.metalness},roughness:{value:m.roughness}},side:THREE.DoubleSide});});
 return {triangles,adapter,frame(angle){camera.position.copy(center).add(new THREE.Vector3(Math.sin(angle)*2.5,1.35,Math.cos(angle)*2.5).multiplyScalar(radius));camera.lookAt(center);renderer.render(scene,camera);},dispose(){renderer.dispose();}};
}
