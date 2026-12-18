import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeEarth, makeMoon } from './surfaces.js';
import { makeEarthTexture, makeEarthNightTexture, makeMoonTexture } from './original.js';

const el = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true});
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
const camera = new THREE.PerspectiveCamera(35,1,.01,150);
camera.position.z=4;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x02050a);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enablePan=false;
controls.enableDamping=true;
controls.minDistance=1.18;
controls.maxDistance=14;
const sun = new THREE.DirectionalLight(0xfff6e5,3.2);
scene.add(sun,new THREE.AmbientLight(0x28354e,.72));

const coords=[], colors=[];
for(let i=0;i<15500;i++){
  const p=new THREE.Vector3().randomDirection().multiplyScalar(85);
  coords.push(p.x,p.y,p.z);
  const b=.023+.58*Math.random()**8;
  colors.push(.78*b,.88*b,b);
}
const geometry=new THREE.BufferGeometry();
geometry.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
scene.add(new THREE.Points(geometry,new THREE.PointsMaterial({size:1.12,sizeAttenuation:false,vertexColors:true})));

const planet=new THREE.Group();
scene.add(planet);
const originalEarth=new THREE.Mesh(new THREE.SphereGeometry(1,64,48),
  new THREE.MeshStandardMaterial({map:makeEarthTexture(),emissiveMap:makeEarthNightTexture(),
    emissive:0xffb85c,emissiveIntensity:.45,roughness:.72,metalness:.08}));
originalEarth.add(new THREE.Mesh(new THREE.SphereGeometry(.585/.55,48,32),
  new THREE.MeshBasicMaterial({color:0x38bdf8,transparent:true,opacity:.22,side:THREE.BackSide,blending:THREE.AdditiveBlending})));
const originalMoon=new THREE.Mesh(new THREE.SphereGeometry(1,48,36),
  new THREE.MeshStandardMaterial({map:makeMoonTexture(),roughness:.92,metalness:.02}));
let body='earth', mode='new', earth, spinning=false;
const bodies={earth:{old:originalEarth},moon:{old:originalMoon}};
let radius=4;
function fit(){
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  renderer.setSize(innerWidth,innerHeight);
  const fraction=Math.min(.765,camera.aspect*.90,Math.max(.43,1-170/innerHeight));
  const prev=radius;
  radius=1/Math.sin(Math.atan(fraction*Math.tan(camera.fov*Math.PI/360)));
  camera.position.multiplyScalar(radius/prev);
}
fit();
window.addEventListener('resize',fit);
function sunlight(){
  const a=+el('sun').value*Math.PI/180;
  sun.position.set(-Math.sin(a),.215,Math.cos(a)).normalize();
  if(earth) earth.uniforms.sun.value.copy(sun.position);
}
function reset(){
  controls.reset();
  camera.position.set(0,0,radius);
  const angles = body==='earth' ? [.24,-2.79,-.17] : [0,0,0];
  planet.rotation.set(...angles,'ZXY');
  el('sun').value=body==='earth'?63:54;
  if(earth) earth.uniforms.drift.value=0;
  sunlight();
  spinning=false;
  el('spin').setAttribute('aria-pressed','false');
}
const credits={
  earth:'NASA Earth Observatory · <a href="https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/">Blue Marble</a> / <a href="https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/">VIIRS</a> / <a href="https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/">MODIS</a>',
  moon:'NASA / GSFC · <a href="https://science.nasa.gov/svs/cgi-moon-kit/">CGI Moon Kit · LROC + LOLA</a>'
};
function show(){
  for(const key of ['earth','moon','old','new']) el(key).setAttribute('aria-pressed',String(key===body||key===mode));
  planet.clear();
  const mesh=bodies[body][mode];
  if(mesh) planet.add(mesh);
  el('info').textContent=mesh?'':failures.has(body)?'Không tải được bản đồ. Hãy thử tải lại trang.':'Đang tải bản đồ NASA…';
  el('sources').innerHTML=mode==='new'?credits[body]:'Nullarium · Canvas 2D';
}
const failures=new Set();
for(const key of ['earth','moon']) el(key).onclick=()=>{body=key;reset();show()};
for(const key of ['new','old']) el(key).onclick=()=>{mode=key;show()};
el('sun').oninput=sunlight;
el('spin').onclick=()=>{spinning=!spinning;el('spin').setAttribute('aria-pressed',String(spinning))};
el('reset').onclick=reset;
reset();
show();
function failed(key,error){
  console.error(error);
  failures.add(key);
  show();
}
makeEarth(1).then(result=>{
  earth=result;
  bodies.earth.new=earth.surface;
  sunlight();show();
}).catch(error=>failed('earth',error));
makeMoon(1).then(result=>{
  bodies.moon.new=result;show();
}).catch(error=>failed('moon',error));
let last=performance.now();
renderer.setAnimationLoop(now=>{
  const dt=Math.min((now-last)*.001,.05);last=now;
  if(spinning) planet.rotation.y+=dt*.092;
  if(earth && body==='earth') earth.uniforms.drift.value-=dt*.00046;
  controls.update();
  renderer.render(scene,camera);
});
