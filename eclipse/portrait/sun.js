import * as THREE from 'three';

// NASA STEREO / SDO 304 Å intensity mosaic. The palette and prominences
// illustrate solar activity, not conditions at the simulation timestamp.
const vertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 eye, radial;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.);
    radial = world.xyz - modelMatrix[3].xyz;
    eye = cameraPosition - world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

const disc = /* glsl */ `
  varying vec2 vUv;
  varying vec3 eye, radial;
  uniform sampler2D intensity;
  uniform float phase;
  void main() {
    float mu = clamp(dot(normalize(radial),normalize(eye)),0.,1.);
    vec2 p = vUv;
    float activity = texture2D(intensity,p).r;
    float detail = texture2D(intensity,vec2(4.,2.)*p + vec2(.002*sin(phase),.23)).r;
    float heat = clamp((activity-.295)*3.22 + .48*(detail-.42),0.,1.);
    float core = smoothstep(.67,.98,heat);
    vec3 c = mix(vec3(.30,.016,.001),vec3(1.8,.34,.015),heat);
    c += vec3(1.42,.78,.24)*core;
    c *= .42 + .58*sqrt(mu);
    c += vec3(.85,.20,.014)*pow(1.-mu,5.)*(.7+heat);
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// One transparent shell. Radial distance to the camera ray is independent
// of the zoom level. The disc hides the back of the shell in the depth pass.
const halo = /* glsl */ `
  varying vec3 eye, radial;
  uniform sampler2D intensity;
  uniform float phase;
  void main() {
    vec3 v = normalize(eye);
    vec3 limb = radial - v * dot(v, radial);
    float h = max(0.,length(limb)*1.62/length(radial)-1.);
    // At the solar horizon, shorten the apparent glow so distant bodies stay clear.
    float cameraRadius = length(eye + radial)*1.62/length(radial);
    h *= mix(11.,1.,smoothstep(1.16,1.7,cameraRadius));
    vec3 d = normalize(limb);
    vec2 uv = vec2(atan(d.y,d.x)*.159155+.5, .34 + .32*h + .04*d.z);
    float stream = texture2D(intensity, uv + vec2(.004*sin(phase+18.*h),0.)).r;
    float fine = texture2D(intensity, uv*vec2(3.,1.3)).r;
    float ray = clamp((stream+.48*fine-.47)*5.,0.,2.);
    vec3 c = vec3(1.1,.22,.022)*exp(-h*60.)*(ray+.25)
           + vec3(.58,.061,.003)*exp(-h*15.)*(.18+ray*ray)
           + vec3(.15,.023,.005)*exp(-h*5.)*(.38+.5*ray);
    gl_FragColor = vec4(c*(1.-smoothstep(.39,.615,h)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// Bundle the fine strands of all loop families into one geometry. Each
// strand has a soft edge and two footpoints anchored below the photosphere.
function prominences(phase) {
  const positions=[], coords=[], indices=[];
  const Y=new THREE.Vector3(0,1,0);
  for(const [lon,lat,width,height,tilt] of [
    [-1.36,.36,.125,.20,-1.25], [1.27,-.48,.071,.105,1.27],
    [1.41,.56,.05,.085,-1.2], [-1.32,-.28,.041,.063,1.34],
    [.43,.22,.075,.11,.8], [-.85,-.32,.081,.097,.3],
    [-2.5,.28,.097,.092,-.45], [2.63,-.25,.073,.15,.22]
  ]) {
    const n=new THREE.Vector3().setFromSphericalCoords(1,Math.PI/2-lat,lon);
    const tangent=Y.clone().cross(n).normalize().applyAxisAngle(n,tilt);
    const binormal=n.clone().cross(tangent);
    for(let k=0;k<13;k++) {
      const f=k/12, start=positions.length/3;
      const span=width*(.64+.43*f), peak=height*(.55+.5*f+.047*Math.sin(5*k));
      for(let i=0;i<=36;i++) {
        const t=i/36, a=t*Math.PI;
        const arc=n.clone().multiplyScalar(.982+peak*Math.sin(a))
          .addScaledVector(tangent,span*Math.cos(a)+.014*Math.sin(a*3+f))
          .addScaledVector(binormal,(f-.5)*.067+.02*Math.sin(a*2));
        const across=n.clone().multiplyScalar(Math.sin(a)).addScaledVector(tangent,Math.cos(a));
        for(const side of [-1,1]){
          positions.push(...arc.clone().addScaledVector(across,side*(k%3===0?.012:.0045)).toArray());
          coords.push(side,t,k+lon);
        }
        const j=start+i*2;
        if(i) indices.push(j-2,j-1,j,j,j-1,j+1);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('strand',new THREE.Float32BufferAttribute(coords,3));
  geo.setIndex(indices);
  const material=new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide,
    uniforms:{phase},
    vertexShader:`attribute vec3 strand; varying vec3 line;
      void main(){line=strand;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float phase; varying vec3 line;
      void main(){
        float light=pow(max(0.,1.-abs(line.x)),2.)*(.64+.36*cos(phase*3.+line.z+line.y*19.));
        gl_FragColor=vec4(vec3(1.45,.197,.013)*light,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  material.forceSinglePass=true;
  return new THREE.Mesh(geo,material);
}

export async function loadSun() {
  const map=await new THREE.TextureLoader().loadAsync(new URL('sun.webp', import.meta.url).href);
  map.wrapS=THREE.RepeatWrapping;
  map.wrapT=THREE.MirroredRepeatWrapping;
  const phase={value:0};
  const uniforms={intensity:{value:map},phase};
  const material=new THREE.ShaderMaterial({vertexShader,fragmentShader:disc,uniforms});
  const shell=new THREE.Mesh(new THREE.SphereGeometry(1.62,64,40),
    new THREE.ShaderMaterial({vertexShader,fragmentShader:halo,uniforms,
      transparent:true,depthWrite:false,side:THREE.BackSide,blending:THREE.AdditiveBlending}));
  const loops=prominences(phase);
  const detail=new THREE.Group();
  detail.add(shell,loops);
  detail.visible=false;
  return {material,detail,phase,geometry:new THREE.SphereGeometry(1,128,80)};
}
