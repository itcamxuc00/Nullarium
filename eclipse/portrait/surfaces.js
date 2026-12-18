import * as THREE from 'three';

const vertexShader = /* glsl */ `
  varying vec2 tex;
  varying vec3 pos, norm, sight, eastDir;
  void main() {
    tex = uv;
    vec4 world = modelMatrix * vec4(position, 1.);
    pos = world.xyz - modelMatrix[3].xyz;
    norm = normalize(mat3(modelMatrix) * normal);
    eastDir = mat3(modelMatrix) * vec3(sin(uv.x*6.2831853),0.,cos(uv.x*6.2831853));
    sight = cameraPosition - world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;
const header = /* glsl */ `
  varying vec2 tex;
  varying vec3 pos, norm, sight, eastDir;
  uniform vec3 sun;
  uniform vec4 eclipseSpot;
  uniform sampler2D land, lights, vapor;
  uniform float drift;
  uniform float cloudAmount;
  float clouds(vec2 p) {
    return cloudAmount * smoothstep(.065, .99, texture2D(vapor, p).r);
  }
  vec3 atmosphere(float h, float mu) {
    float light = smoothstep(-.27, .56, mu);
    return (vec3(.012, .175, .68) + vec3(.34, .48, .45)*pow(h, 7.))
      * (.024 + light) * h;
  }`;
const output = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`;
const ground = header + /* glsl */ `
  void main() {
    vec3 n = normalize(norm), v = normalize(sight);
    float mu = dot(n,sun);
    float edge = 1. - clamp(dot(n,v),0.,1.);
    float day = smoothstep(-.085,.12,mu);
    float power = pow(max(mu,0.),.69);
    vec3 rock = texture2D(land,tex).rgb;
    // This Blue Marble map uses deep navy for the ocean floor.
    float water = smoothstep(.002,.0075,rock.b-max(rock.r,rock.g))
                  * (1.-smoothstep(.012,.055,rock.g));
    vec3 ocean = vec3(.002, .036, .135) + rock * vec3(.3, .95, 1.7);
    vec3 surface = mix(rock * vec3(1.17,1.23,1.10),ocean,water);
    float reflection = max(0., dot(reflect(-sun,n),v));
    float glint = .84*pow(reflection,145.) + .105*pow(reflection,13.);
    surface += water*glint*vec3(1.,.92,.76);
    vec2 wind = tex + vec2(drift,0.);
    float cover = clouds(wind);
    // Cast clouds onto the surface in the local longitude / latitude frame.
    vec3 east = normalize(eastDir);
    vec3 north = cross(n,east);
    vec2 offset = vec2(dot(sun,east)/max(.22,sin(tex.y*3.14159)),2.*dot(sun,north));
    float shadow = clouds(wind + .0009*offset/max(.3,mu));
    surface *= 1. - .55*shadow;
    surface = mix(surface, vec3(.93,.96,1.02), .96*cover);
    vec3 light = mix(vec3(1.,.53,.25),vec3(1.,.99,1.),smoothstep(.005,.24,mu));
    vec3 c = surface * light * (power*1.1 + .025*day);
    c += vec3(.003,.019,.055) * (power+.23*day);
    float night = 1. - smoothstep(-.18,.025,mu);
    float lit = texture2D(lights,tex).r;
    c += night * ((.002+.005*cover)*vec3(.33,.64,1.3) + surface*.006);
    c += night * vec3(1.,.47,.145) * 1.68 * pow(lit,1.45) * (1.-.74*cover);
    c += atmosphere(pow(edge, 3.45),mu) + vec3(.096,.031,.012) * exp(-abs(mu)*19.) * (.15+cover);
    if (eclipseSpot.w > 0.001) {
      float ecAng = acos(clamp(dot(n, eclipseSpot.xyz), -1., 1.));
      float pen = 1. - smoothstep(0.06, 0.30, ecAng);
      float umb = 1. - smoothstep(0.02, 0.11, ecAng);
      float shadowMask = clamp(eclipseSpot.w * (0.48 * pen + 0.50 * umb), 0., 0.94);
      c *= (1. - shadowMask);
      c += (umb * eclipseSpot.w * 0.45) * vec3(1., .47, .145) * pow(lit, 1.45) * (1. - .74 * cover);
    }
    gl_FragColor = vec4(c,1.);
  ` + output;
const halo = header + /* glsl */ `
  void main() {
    vec3 v = normalize(sight);
    vec3 tangent = pos - v * dot(v,pos);
    float altitude = max(0.,length(tangent)/length(pos)*1.095 - 1.);
    float h = exp(-altitude*72.) * (1.-smoothstep(.055,.094,altitude));
    float mu = dot(normalize(tangent), sun);
    if (eclipseSpot.w > 0.001) {
      float ecAng = acos(clamp(dot(normalize(tangent), eclipseSpot.xyz), -1., 1.));
      float umbHalo = 1. - smoothstep(0.04, 0.25, ecAng);
      mu = mix(mu, -0.3, eclipseSpot.w * 0.8 * umbHalo);
    }
    gl_FragColor = vec4(atmosphere(h,mu),1.);
  ` + output;

async function load(file, color = false) {
  const t = await new THREE.TextureLoader().loadAsync(new URL(file, import.meta.url).href);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// sun points from Earth to Sun, in world space. The halo follows the parent scale.
export async function makeEarth(radius = .55) {
  const [map,night,cloud] = await Promise.all([load('day.webp',true),load('night.jpg'),load('cloud.jpg')]);
  const uniforms = {
    land:{value:map}, lights:{value:night}, vapor:{value:cloud},
    sun:{value:new THREE.Vector3(1,0,0)},
    eclipseSpot:{value:new THREE.Vector4(0,1,0,0)},
    drift:{value:0}, cloudAmount:{value:1}
  };
  const surface = new THREE.Mesh(new THREE.SphereGeometry(radius,192,128),
    new THREE.ShaderMaterial({uniforms, vertexShader, fragmentShader:ground}));
  const air = new THREE.Mesh(new THREE.SphereGeometry(radius*1.095,192,128),
    new THREE.ShaderMaterial({uniforms, vertexShader, fragmentShader:halo,
      side:THREE.BackSide, transparent:true, blending:THREE.AdditiveBlending,depthWrite:false}));
  surface.add(air);
  return {surface, uniforms};
}

export async function makeMoon(radius = .175) {
  const [map,bumpMap] = await Promise.all([load('moon.webp',true), load('height.webp')]);
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius,160,112),
    new THREE.MeshStandardMaterial({map,bumpMap,bumpScale:5.5,color:0xe8f2ff,roughness:1,metalness:0}));
  // Centre longitude zero on +Z so lookAt(Earth) shows the near side.
  mesh.geometry.rotateY(-Math.PI/2);
  return mesh;
}
