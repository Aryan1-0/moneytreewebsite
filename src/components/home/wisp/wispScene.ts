// @ts-nocheck — ported verbatim from the Wisp project (intractive objects/web/wisp.js)
/**
 * Wisp, the flame-spirit mascot, rendered into a container on the page (top-left of About Us).
 *
 * The shaders, rig, moods, springs and the eyes that glide over the real face surface are the
 * Wisp project's own code, unchanged. What differs for embedding: it sizes to its container,
 * the background is transparent so it floats over the page, there are no orbit controls or mood buttons, the eyes follow
 * the cursor anywhere on the page, clicking pokes it, and it pauses while off-screen.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * container: the box Wisp should fill (flame tip to tail tip, with a little air).
 * canvas: the transparent canvas's size in px, centred on that box and larger than it, so the glow fades
 *   out on the page instead of being cut off by a canvas edge (the canvas ignores the pointer).
 *   Without it the canvas reaches 60% of the box's size past every side.
 */
type WispOptions = { glb?: string; canvas?: [number, number]; onReady?: () => void }
export function createWisp(container: HTMLElement, opts: WispOptions = {}) {
const { glb = '/wisp/wisp.glb', canvas: canvasSize, onReady } = opts;
let bleedX = 0.6, bleedY = 0.6;   // how far the canvas reaches past the box, as a fraction of its size
let disposed = false, running = false, raf = 0;

/* ================================================================== renderer */
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
renderer.setClearColor(0x000000, 0);   // transparent: Wisp floats over the page
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
// the canvas is larger than the container and centred on it (sized in resize), and lets clicks through to the page
if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
Object.assign(renderer.domElement.style, { position: 'absolute', display: 'block', pointerEvents: 'none', background: 'transparent' });
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
scene.background = null;
const LOOK = new THREE.Vector3(0, 0.9, 0);
camera.position.set(0, 1.1, 11); camera.lookAt(LOOK);
scene.add(new THREE.HemisphereLight(0xcfd8ff, 0x2a2140, 0.8));
const key = new THREE.DirectionalLight(0xfff4ff, 2); key.position.set(-2.5, 3.5, 3); scene.add(key);
const rim = new THREE.DirectionalLight(0x7fe0ff, 2.6); rim.position.set(1.5, 2.5, -3.5); scene.add(rim);   // cyan rim from behind
const side = new THREE.DirectionalLight(0x9a6bff, 1.4); side.position.set(3.5, 0.5, 1); scene.add(side); // violet side light

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, format: THREE.RGBAFormat }));
composer.addPass(new RenderPass(scene, camera));
/* safety net: a pixel that comes out NaN or infinite (a rounding slip on some GPUs) would be smeared by the bloom
   into a bright box around Wisp, so such pixels are dropped, and brightness is capped before the bloom so no
   spike (stacked sparkles, a stray value) can flood the glow into a box either */
composer.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main(){
      vec4 c=texture2D(tDiffuse,vUv);
      if(any(isnan(c))||any(isinf(c))) c=vec4(0.);
      gl_FragColor=clamp(c,0.,3.);   // Wisp's brightest parts (halo, sparkles) stay under 3
    }`,
}));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.6, 0.3, 1.0);   // only HDR things (sparkles) bloom
composer.addPass(bloom);
/* transparent canvas: glow adds light but must not make the background opaque, so every additive
   blend (the bloom composite and Wisp's own glowing materials) leaves the alpha channel alone */
const keepAlpha = (m) => {
  if (!m || m.blending !== THREE.AdditiveBlending) return;
  m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation;
  m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneFactor;
  m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor;
  m.needsUpdate = true;
};
keepAlpha(bloom.blendMaterial);
composer.addPass(new OutputPass());
/* last step: hand the page a frame in the standard premultiplied form (no colour brighter than its opacity).
   Wisp's pixels keep their own alpha; light that bloom spread onto empty space gets an alpha equal to its
   brightness, so it is a soft, see-through glow; and the outer part of the canvas fades to nothing, so no edge
   can show. Colour is never divided by alpha: a faint glow stays faint however the browser composites the
   canvas (a straight-alpha frame read as premultiplied is what drew a milky box around Wisp in Chrome) */
const alphaPass = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uFade: { value: new THREE.Vector2(0.2, 0.2) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uFade; varying vec2 vUv;
    void main(){
      vec4 c=texture2D(tDiffuse,vUv);
      if(any(isnan(c))||any(isinf(c))) c=vec4(0.);
      c=clamp(c,0.,1.);
      float a=max(c.a,max(max(c.r,c.g),c.b));
      vec2 e=smoothstep(vec2(0.),uFade,vUv)*smoothstep(vec2(0.),uFade,1.-vUv);
      float f=e.x*e.y;
      gl_FragColor=vec4(c.rgb*f,a*f);
    }`,
});
composer.addPass(alphaPass);


/* frame the camera so the whole character (flame tip to tail tip, plus air for its float and flicker)
   fills the container, whatever its aspect; the bleed around it is extra canvas for the glow */
let box = null, boxW = 0, boxH = 0;
const _fc = new THREE.Vector3(), _fs = new THREE.Vector3();
function fit() {
  if (!boxW || !boxH) return;
  const air = 1.08;
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / (1 + 2 * bleedY);   // half-height of the container, per unit depth
  if (box) { box.getCenter(_fc); box.getSize(_fs); } else { _fc.set(0, 0.9, 0); _fs.set(2.4, 5, 1.2); }
  const dV = (_fs.y / 2) * air / tanV;
  const dH = (_fs.x / 2) * air / (tanV * (boxW / boxH));
  const d = Math.max(dV, dH) + _fs.z / 2;
  LOOK.copy(_fc);
  camera.position.set(_fc.x, _fc.y + d * 0.015, _fc.z + d); camera.lookAt(LOOK);
  camera.updateProjectionMatrix();
}
function resize() {
  const r = container.getBoundingClientRect();
  boxW = r.width; boxH = r.height;
  if (!boxW || !boxH) return;
  const w = Math.round(canvasSize ? Math.max(canvasSize[0], boxW) : boxW * 2.2);
  const h = Math.round(canvasSize ? Math.max(canvasSize[1], boxH) : boxH * 2.2);
  bleedX = (w / boxW - 1) / 2; bleedY = (h / boxH - 1) / 2;
  Object.assign(renderer.domElement.style, { left: `${(boxW - w) / 2}px`, top: `${(boxH - h) / 2}px`, width: `${w}px`, height: `${h}px` });
  // fade only within the extra canvas, never over Wisp
  alphaPass.uniforms.uFade.value.set(Math.max(0.02, bleedX / (1 + 2 * bleedX) * 0.85), Math.max(0.02, bleedY / (1 + 2 * bleedY) * 0.85));
  renderer.setSize(w, h, false); composer.setSize(w, h);   // sizes the bloom too, at full device resolution
  camera.aspect = w / h;
  fit();
}
const ro = new ResizeObserver(resize); ro.observe(container); resize();

/* ================================================================== shader chunks */
const NOISE = /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.); const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.; vec4 s1=floor(b1)*2.+1.; vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.); m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float hash13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
`;
/* flame palette taken from the sheet's swatches: pale cyan -> sky -> blue -> violet -> lilac */
const RAMP = /* glsl */`
uniform vec3 uC0,uC1,uC2,uC3,uC4;
vec3 ramp(float h){
  if(h<.22) return mix(uC0,uC1,h/.22);
  if(h<.5)  return mix(uC1,uC2,(h-.22)/.28);
  if(h<.78) return mix(uC2,uC3,(h-.5)/.28);
  return mix(uC3,uC4,(h-.78)/.22);
}
/* painted look: soft colour bands instead of a smooth gradient */
float bands(float h, float n){ float b=h*4.+n*.25; return mix(h,(floor(b)+smoothstep(.2,.8,fract(b)))/4.,.6); }
`;
const C = (hex) => new THREE.Color(hex);              // linear colour
const rampU = (stops) => Object.fromEntries(stops.map((c, i) => [`uC${i}`, { value: C(c) }]));
const FLAME = ['#a8ecff', '#56c2ff', '#3f7cff', '#6244ee', '#9d74ff'];
const TAIL = ['#4a6cff', '#4f9cff', '#62c8ff', '#9fe6ff', '#d6f6ff'];

const shared = {
  uTime: { value: 0 }, uIntensity: { value: 1 }, uFlicker: { value: 1 },
  uTint: { value: C('#ff5a7a') }, uTintAmt: { value: 0 },
};

/* ---------------------------------------------------------------- flame body */
const FLAME_VS = NOISE + /* glsl */`
  uniform float uTime,uMin,uMax,uFlicker,uPush;
  varying vec3 vObj,vN,vV; varying float vH;
  void main(){
    vec3 p=position; float h=clamp((p.y-uMin)/(uMax-uMin),0.,1.);
    float n=snoise(p*2.2+vec3(0.,-uTime*1.4,0.));
    // flames lick upward: stronger toward the tips
    p+=normal*(n*.03*uFlicker*(.2+h)+uPush*(.6+.8*h)*(.75+.5*n));
    p.y+=uPush*h*(.6+.6*n)*1.6;
    p.x+=sin(uTime*2.1+p.y*4.)*.045*h*h*uFlicker;
    p.z+=cos(uTime*1.7+p.y*3.)*.03*h*h*uFlicker;
    vObj=position; vH=h;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    vN=normalize(normalMatrix*normal); vV=-mv.xyz;
    gl_Position=projectionMatrix*mv;
  }`;

function flameMaterial(yMin, yMax) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...shared, ...rampU(FLAME), uMin: { value: yMin }, uMax: { value: yMax }, uPush: { value: 0 } },
    vertexShader: FLAME_VS,
    fragmentShader: NOISE + RAMP + /* glsl */`
      uniform float uTime,uIntensity,uTintAmt; uniform vec3 uTint;
      varying vec3 vObj,vN,vV; varying float vH;
      void main(){
        vec3 q=vObj+vec3(0.,-uTime*.55,0.);
        float n=snoise(q*vec3(2.6,1.6,2.6))*.5+.5;
        float h=clamp(vH+(n-.5)*.3,0.,1.);
        vec3 col=ramp(bands(h,n-.5));
        float s=snoise(vObj*vec3(5.,2.2,5.)+vec3(0.,-uTime*.9,0.));
        // bright core hugging the face
        float core=smoothstep(.35,0.,h)*smoothstep(-.1,.35,vObj.z);
        col=mix(col,uC0,core*.3);
        float fres=pow(max(1.-abs(dot(normalize(vN),normalize(vV))),0.),2.4);
        col+=fres*vec3(.55,.8,1.)*.45;
        col=mix(col,uTint*(.55+.6*h),uTintAmt);
        // translucent energy: see-through body, denser glowing rim
        float a=.62+.36*fres+.12*(1.-vH);
        gl_FragColor=vec4(min(col*uIntensity,vec3(.97)),clamp(a,0.,.97));
      }`,
  });
}

/* see-through outer flame layer: wispy licks around the silhouette (the Heatblast look) */
function auraMaterial(yMin, yMax) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...shared, ...rampU(FLAME), uMin: { value: yMin }, uMax: { value: yMax }, uPush: { value: 0.045 } },
    vertexShader: FLAME_VS,
    fragmentShader: NOISE + RAMP + /* glsl */`
      uniform float uTime,uIntensity,uTintAmt; uniform vec3 uTint;
      varying vec3 vObj,vN,vV; varying float vH;
      void main(){
        float fres=pow(max(1.-abs(dot(normalize(vN),normalize(vV))),0.),1.6);
        float n=snoise(vObj*vec3(4.,1.6,4.)+vec3(0.,-uTime*1.8,0.))*.5+.5;   // tongues racing upward
        float a=fres*smoothstep(.35,.85,n)*(.45+.55*vH);
        vec3 col=ramp(clamp(vH*1.1+.1,0.,1.))*1.1;
        col=mix(col,uTint,uTintAmt);
        gl_FragColor=vec4(col*a*.8*uIntensity,1.);
      }`,
  });
}

/* ---------------------------------------------------------------- spirit tail */
const TAIL_VS = NOISE + /* glsl */`
  uniform float uTime,uFlicker,uPush;
  varying vec3 vObj,vN,vV; varying float vT;
  void main(){
    float t=uv.x; vec3 p=position;
    float w=t*t;                                   // root stays put, tip sways
    p.x+=sin(uTime*1.6-t*3.)*.07*w*uFlicker;
    p.z+=cos(uTime*1.2-t*2.5)*.04*w*uFlicker;
    p+=normal*uPush;
    vObj=position; vT=t;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    vN=normalize(normalMatrix*normal); vV=-mv.xyz;
    gl_Position=projectionMatrix*mv;
  }`;
function tailMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { ...shared, ...rampU(TAIL), uPush: { value: 0 } },
    vertexShader: TAIL_VS,
    fragmentShader: NOISE + RAMP + /* glsl */`
      uniform float uTime,uIntensity,uTintAmt; uniform vec3 uTint;
      varying vec3 vObj,vN,vV; varying float vT;
      void main(){
        float n=snoise(vObj*vec3(1.6,1.,1.6)+vec3(0.,uTime*.5,0.))*.5+.5;   // soft, slow glow drift
        vec3 col=ramp(clamp(vT+(n-.5)*.08,0.,1.));
        float fres=pow(max(1.-abs(dot(normalize(vN),normalize(vV))),0.),2.);
        col+=fres*vec3(.5,.8,1.)*.4;
        col=mix(col,uTint,uTintAmt*.8);
        float a=(.78+.18*fres)*(1.-smoothstep(.8,1.,vT)*.6);
        gl_FragColor=vec4(min(col*uIntensity,vec3(.97)),a);
      }`,
  });
}
function tailAuraMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...shared, ...rampU(TAIL), uPush: { value: 0.03 } },
    vertexShader: TAIL_VS,
    fragmentShader: NOISE + RAMP + /* glsl */`
      uniform float uTime,uIntensity; varying vec3 vObj,vN,vV; varying float vT;
      void main(){
        float fres=pow(max(1.-abs(dot(normalize(vN),normalize(vV))),0.),1.5);
        float n=snoise(vObj*vec3(5.,2.,5.)+vec3(0.,uTime*1.6,0.))*.5+.5;
        float a=fres*smoothstep(.3,.8,n)*(1.-vT*.5);
        gl_FragColor=vec4(ramp(vT)*a*.7*uIntensity,1.);
      }`,
  });
}

/* ---------------------------------------------------------------- painted cloth */
/* cloak fabric: velvet (default) or satin. One shared uniform, so a toggle updates every cloth piece at once.
   ?fabric=satin|velvet in the URL wins; otherwise the last choice is remembered. */
const velvetU = { value: 1 };   // velvet cloak (Wisp's default)
function clothMaterial({ hem = 0, stars = 1, sway = 1, blot = 1, pal = ['#100634', '#261070', '#4424a8', '#6e4ad8'] } = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      ...shared, uHem: { value: hem }, uStars: { value: stars }, uSway: { value: sway },
      uShadow: { value: C(pal[0]) }, uMid: { value: C(pal[1]) }, uLight: { value: C(pal[2]) }, uHi: { value: C(pal[3]) }, uBlot: { value: blot }, uVelvet: velvetU,
      uBlotch: { value: C('#120838') }, uInside: { value: C('#0d062c') },
      uCyan: { value: C('#5cc8ff') }, uCyanHi: { value: C('#c8f4ff') },
      uKey: { value: new THREE.Vector3(-0.55, 0.6, 0.6).normalize() },
    },
    vertexShader: /* glsl */`
      uniform float uTime,uSway;
      varying vec3 vObj,vN,vV; varying float vT;
      void main(){
        float t=uv.y; vec3 p=position; float w=t*t*uSway;
        p.x+=sin(uTime*1.3+p.y*2.5+p.z*3.)*.025*w;
        p.z+=cos(uTime*1.1+p.x*3.)*.02*w;
        p.y+=sin(uTime*1.8+atan(p.z,p.x)*6.)*.015*w*w;
        vObj=position; vT=t;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        vN=normalize(normalMatrix*normal); vV=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: NOISE + /* glsl */`
      uniform float uTime,uHem,uStars,uIntensity,uBlot,uVelvet;
      uniform vec3 uShadow,uMid,uLight,uHi,uBlotch,uInside,uCyan,uCyanHi,uKey;
      varying vec3 vObj,vN,vV; varying float vT;
      void main(){
        vec3 N=normalize(vN), V=normalize(vV);
        bool inside=!gl_FrontFacing; if(inside) N=-N;
        // cel shading in three painted tones
        float l=dot(N,uKey)*.5+.5;
        vec3 col=mix(uShadow,uMid,smoothstep(.28,.5,l));
        col=mix(col,uLight,smoothstep(.6,.78,l));
        col=mix(col,uHi,smoothstep(.85,.95,l)*.6);
        // velvet (opt-in preview): soft wrapped light, dark where it faces you, bright fuzzy sheen at grazing angles
        if(uVelvet>.5){
          float wrap=clamp((dot(N,uKey)+.6)/1.6,0.,1.);
          float facing=max(dot(N,V),0.);
          col=mix(uShadow,uMid,wrap);
          col=mix(col,uShadow*.7,pow(facing,3.)*.35);
          float sheen=pow(max(1.-facing,0.),2.2);
          col+=uHi*sheen*(.35+.65*wrap)*.75;
          col*=1.+(hash13(floor(vObj*260.))-.5)*.06;    // fine pile grain
        }
        if(inside) col=mix(uInside,uMid*.6,smoothstep(.4,.9,l)*.5);
        // galaxy: faint nebula + twinkling stars on the inner lining
        float dark=inside?1.:0.;
        float neb=snoise(vObj*1.7+11.)*.5+.5;
        col+=vec3(.05,.08,.2)*neb*dark*uStars;
        vec3 g=vObj*30.; vec3 c=floor(g); float r=hash13(c);
        float d=length(fract(g)-.5);
        float star=step(.965,r)*smoothstep(.22,0.,d)*(.5+.5*sin(uTime*2.5+r*70.));
        col+=star*vec3(.85,.9,1.)*(.25+dark)*uStars*.9;
        // violet rim
        float rim=pow(max(1.-max(dot(N,V),0.),0.),3.);
        col+=rim*vec3(.4,.3,.95)*.35*(1.-uVelvet);
        // hem dissolves into cyan flame
        float fl=snoise(vObj*vec3(6.,3.,6.)+vec3(0.,-uTime*1.3,0.));
        float e=vT+fl*.09;
        float hem=smoothstep(.86,1.0,e)*uHem;
        col=mix(col,uCyan,hem*.85);
        col=mix(col,uCyanHi,smoothstep(.96,1.03,e)*uHem*.7);
        gl_FragColor=vec4(min(col*(.8+.2*uIntensity),vec3(.97)),1.);
      }`,
  });
}

/* ================================================================== rig */
const root = new THREE.Group(); scene.add(root);            // floats & bobs
const body = new THREE.Group(); root.add(body);             // sways, squashes, spins
const headPivot = new THREE.Group(); headPivot.position.set(0, 1.3, 0);
const tailPivot = new THREE.Group(); tailPivot.position.set(0, 0.9, 0);
body.add(headPivot, tailPivot);

const floatStars = [];
let eyes = [], faceMesh, halo, gemMat, headMesh, auraMesh, pickables = [], gemStar;

const glowPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: C('#7fb0ff') }, uStrength: { value: 0.5 } },
    vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform vec3 uColor; uniform float uStrength; varying vec2 vUv;
      void main(){ float r=length(vUv-.5)*2.; float a=smoothstep(1.,0.,r); a*=a; gl_FragColor=vec4(uColor*a*uStrength,1.); }`,
  }));
glowPlane.rotation.x = -Math.PI / 2; glowPlane.position.y = -1.45; glowPlane.scale.set(1.0, 0.5, 1);
// the floor glow (the blue oval "shadow" under the tail) is left out on the website: Wisp floats with no shadow
// scene.add(glowPlane);

function starTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff'); g.addColorStop(0.15, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 6 : 32; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
  x.fill();
  return new THREE.CanvasTexture(c);
}

new GLTFLoader().load(glb, (gltf) => {
  if (disposed) return;
  const g = gltf.scene; scene.add(g); g.updateMatrixWorld(true);
  const nodes = {}; g.traverse((o) => { if (o.isMesh) nodes[o.name] = o; });
  const get = (n) => nodes[n] || Object.values(nodes).find((m) => m.name.startsWith(n));

  const head = get('SpiritHead'); headMesh = head;
  head.geometry.computeBoundingBox();
  const bb = head.geometry.boundingBox, y0 = bb.min.y + 0.15, y1 = bb.max.y;
  head.material = flameMaterial(y0, y1); head.renderOrder = 2;

  get('Cape').material = clothMaterial({ hem: 1, stars: 1 });
  const bowM = clothMaterial({ hem: 0, stars: 0, sway: 0, blot: 0, pal: ['#1d0d5e', '#3f20a8', '#6a40dc', '#9878f4'] });
  ['Collar', 'BowL', 'BowR', 'BowKnot', 'BowTailL', 'BowTailR'].forEach((n) => get(n) && (get(n).material = bowM));
  get('GemRing').material = new THREE.MeshStandardMaterial({ color: '#b9bcd6', metalness: 1, roughness: 0.4, envMapIntensity: 0.6 });
  gemMat = new THREE.MeshStandardMaterial({ color: '#8f6cff', emissive: '#6a4cff', emissiveIntensity: 0.15, roughness: 0.05, flatShading: true });
  get('Gem').material = gemMat;
  gemStar = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), color: new THREE.Color(0.9, 0.9, 1.0), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  get('Gem').getWorldPosition(gemStar.position); gemStar.position.z += 0.03; gemStar.scale.setScalar(0.07);

  get('Face').material = new THREE.ShaderMaterial({   // ink-black face: faint violet rim + one soft highlight
    vertexShader: `varying vec3 vN,vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=-mv.xyz; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vN,vV; void main(){ vec3 N=normalize(vN), V=normalize(vV);
      float rim=pow(max(1.-max(dot(N,V),0.),0.),3.);
      float spec=pow(max(dot(reflect(-normalize(vec3(-.5,.7,.6)),N),V),0.),60.);
      vec3 col=vec3(.008,.006,.02)+rim*vec3(.07,.05,.18)+spec*vec3(.35,.35,.45);
      gl_FragColor=vec4(col,1.); }`,
  });
  const eyeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 0.97, 0.98) });
  eyes = [get('EyeL'), get('EyeR')]; eyes.forEach((e) => (e.material = eyeM)); faceMesh = get('Face');
  halo = get('Halo');
  // website: the ring is kept just under the bloom threshold (luminance < 1), so it shows with no glow around it
  halo.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.82, 0.99, 1.16), transparent: true });

  const tm = tailMaterial(), ta = tailAuraMaterial();
  const tails = ['Tail'].map(get);
  tails.forEach((t) => { t.material = tm; });

  // regroup into the rig (attach keeps world transforms). The loop is already animating the rig, so put it
  // back to neutral first, or the current head turn gets baked into the face and eyes as a permanent offset.
  for (const o of [body, headPivot, tailPivot]) { o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); }
  // also take out the float height: the face and eyes must land at the same head-local spot on every load,
  // or FACE_C (the point the eyes orbit) is off-centre and the eyes sink into the face as they move
  root.position.set(0, 0.12, 0); root.rotation.set(0, 0, 0); root.scale.set(1, 1, 1);   // the float's rest height
  root.updateMatrixWorld(true); body.updateMatrixWorld(true);
  ['SpiritHead', 'Face', 'EyeL', 'EyeR', 'Halo'].forEach((n) => headPivot.attach(get(n)));
  tails.forEach((t) => tailPivot.attach(t));
  ['Cape', 'Collar', 'BowL', 'BowR', 'BowKnot', 'BowTailL', 'BowTailR', 'GemRing', 'Gem'].forEach((n) => get(n) && body.attach(get(n)));
  body.add(gemStar);
  g.traverse((o) => { if (o.isMesh) o.visible = false; });     // strays left in the file
  body.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; pickables.push(o); } });
  halo.userData.y0 = halo.position.y;

  // floating celestial stars around the character (reference sheet)
  const starTex = starTexture();
  [[-1.25, 2.6, .16], [1.3, 2.9, .2], [-1.45, 1.5, .12], [1.5, 1.2, .14], [-1.05, -0.3, .11], [1.2, -0.6, .13],
   [-0.9, 3.25, .09], [0.8, 0.4, .08], [-1.6, 0.6, .08], [1.7, 2.1, .09], [-0.5, -1.0, .07], [0.95, -1.05, .1]]
    .forEach(([x, y, sz], i) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, color: new THREE.Color(i % 3 ? '#dfe9ff' : '#cbb5ff'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      sp.position.set(x, y, -0.2 + (i % 4) * 0.15); sp.scale.setScalar(sz * 1.6); sp.userData = { sz: sz * 1.6, ph: i * 1.7 };
      root.add(sp); floatStars.push(sp);
    });
  scene.traverse((o) => keepAlpha(o.material));
  // the character's extent, for framing: its meshes, plus room for the bob, hops and flickering flame tips
  body.updateMatrixWorld(true);
  box = new THREE.Box3();
  body.traverse((o) => { if (o.isMesh) box.expandByObject(o); });
  box.min.y -= 0.12; box.max.y += 0.3; box.min.x -= 0.1; box.max.x += 0.1;
  fit();
  onReady?.();
  setMood('idle');
});

/* ================================================================== particles */
const SPARKS = 48;
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
sparkGeo.setAttribute('seed', new THREE.BufferAttribute(Float32Array.from({ length: SPARKS }, Math.random), 1));
const sparkMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 }, uAmount: { value: 1 }, uColor: { value: C('#cfe6ff') }, uPx: { value: renderer.getPixelRatio() } },
  vertexShader: /* glsl */`
    attribute float seed; uniform float uTime,uAmount,uPx; varying float vA;
    void main(){
      float life=fract(uTime*(.1+seed*.08)+seed*7.);
      float ang=seed*40.+uTime*(.15+seed*.2);
      float rad=.6+seed*.75;
      vec3 p=vec3(cos(ang)*rad,-.1+life*2.8,sin(ang)*rad*.6);
      vA=sin(life*3.14159)*step(seed,uAmount*.2+.12)*(.5+.5*sin(uTime*4.+seed*50.));
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_PointSize=(14.+seed*22.)*uPx*(6./-mv.z);
      gl_Position=projectionMatrix*mv;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uColor; varying float vA;
    void main(){
      vec2 c=gl_PointCoord-.5;
      float s=max(0.,1.-abs(c.x)*abs(c.y)*90.-length(c)*2.)+smoothstep(.12,0.,length(c));
      gl_FragColor=vec4(uColor*s*vA*1.6,1.);
    }`,
});
const sparks = new THREE.Points(sparkGeo, sparkMat); sparks.frustumCulled = false; root.add(sparks);

/* mood glyphs drawn on canvas */
function glyphTexture(kind, color) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.shadowColor = color; x.shadowBlur = 18; x.fillStyle = '#fff'; x.strokeStyle = '#fff';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  if (kind === 'spiral') {
    // outer loop ends at r = 38: line (3) + glow (~20) still lands inside the 64 px half-canvas, so nothing is clipped
    x.lineWidth = 5.5; x.lineCap = 'round'; x.lineJoin = 'round'; x.shadowBlur = 12; x.beginPath();
    const turns = Math.PI * 5;
    for (let a = 0; a <= turns; a += 0.05) { const r = 3 + a * (35 / turns); x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
    x.stroke();
  } else { x.font = `bold ${kind === 'Z' ? 78 : 92}px system-ui, sans-serif`; x.fillText(kind, 64, 68); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glyphCache = {}, live = [];
function spawnGlyph(kind, color = '#bfe0ff') {
  const k = kind + color; glyphCache[k] ??= glyphTexture(kind, color);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyphCache[k], transparent: true, depthWrite: false, color: new THREE.Color(color).multiplyScalar(1.6) }));
  const side = Math.random() < 0.5 ? -1 : 1;
  s.position.set(side * (0.85 + Math.random() * 0.2), 2.45 + Math.random() * 0.15, 0.2);
  const size = kind === 'spiral' ? 1.7 : 1;   // spiral is drawn with a wide margin, so show it larger
  s.scale.setScalar(0.3 * size); s.userData = { born: clock, side, kind, size };
  root.add(s); live.push(s);
}

/* ================================================================== moods */
/* pop: size of the squash-and-stretch kick when the mood starts; track: how much Wisp follows the cursor;
   gx/gy: where the eyes look on their own (blended in by gaze) */
const MOODS = {
  idle:        { eyes: {},                       pop: .5, glow: '#7fb0ff', gem: '#8f6cff' },
  happy:       { eyes: { Happy: 1 },             pop: 1.3, bob: .11, speed: 2.1, flame: 1.12, flicker: 1.3, sparkle: 3, glyph: '!', every: .55, glow: '#b9a2ff', gem: '#d49bff' },
  thinking:    { eyes: { Flat: .45 },            pop: .4, tilt: .24, nod: -.12, speed: .7, haloTilt: .2, track: .25, gaze: .85, gx: .8, gy: .9, glyph: '?', every: 1.4, glow: '#8fd3ff', gem: '#8fd3ff' },
  confused:    { eyes: { Flat: 1 },              pop: .6, tilt: -.24, haloTilt: -.26, wobble: 1, track: .5, glyph: 'spiral', every: 1.8, glow: '#a08cff', gem: '#b39bff' },
  listening:   { eyes: { Wide: .3 },             pop: .5, tilt: -.17, nod: .06, lean: .07, track: 1.2, glow: '#7fffd0', gem: '#7fffd0' },
  speaking:    { eyes: {},                       pop: .6, talk: 1, speed: 1.4, glow: '#8fe0ff', gem: '#8fe0ff' },
  surprised:   { eyes: { Wide: 1 },              pop: 2, nod: -.14, flame: 1.18, flicker: 1.6, jump: 1, squash: 1.04, track: .6, glyph: '!', every: .9, glow: '#ffffff', gem: '#ffffff' },
  celebrating: { eyes: { Happy: 1 },             pop: 1.6, bob: .08, speed: 1.8, hop: 1, spin: 1, flame: 1.15, flicker: 1.4, sparkle: 5, glyph: '✦', every: .3, glyphColor: '#ffe39a', glow: '#ffd27f', gem: '#ffd27f' },
  sad:         { eyes: { Closed: .4 },           pop: .3, nod: .32, tilt: .08, bob: .03, speed: .5, flame: .7, flicker: .5, halo: .45, squash: .96, track: .3, gaze: .8, gx: -.2, gy: -.9, tint: '#3d63ff', tintAmt: .3, drop: -.12, glyph: '…', every: 2.2, glow: '#4f62c9', gem: '#5b6cff' },
  sleeping:    { eyes: { Closed: 1 },            pop: .2, nod: .36, tilt: .12, bob: .025, speed: .4, flame: .55, flicker: .35, halo: 0, squash: .93, drop: -.14, sparkle: .3, track: 0, glyph: 'Z', every: 1.3, glow: '#4b5cff', gem: '#4b5cff' },
  error:       { eyes: { Wide: .35, Flat: .35 }, pop: 1.2, shake: 1, dart: 1, flicker: 1.5, tint: '#ff4f74', tintAmt: .4, track: .3, glyph: '!', every: .7, glyphColor: '#ff6a8a', glow: '#ff5a7a', gem: '#ff5a7a' },
};
const DEF = { bob: .06, speed: 1, flame: 1, flicker: 1, halo: 1, haloTilt: 0, tilt: 0, nod: 0, lean: 0, squash: 1, drop: 0, sparkle: 1, tintAmt: 0, talk: 0, jump: 0, hop: 0, spin: 0, shake: 0, wobble: 0, dart: 0, track: 1, gaze: 0, gx: 0, gy: 0 };
const EYE_KEYS = ['Happy', 'Closed', 'Wide', 'Flat'];
const POSE_KEYS = ['tilt', 'nod', 'lean', 'drop', 'squash'];   // these spring (slight overshoot), the rest ease
const cur = { ...DEF, Happy: 0, Closed: 0, Wide: 0, Flat: 0 };
let mood = 'idle', target = { ...cur }, glyphTimer = 0, pokeUntil = 0, chosen = 'idle';
const glowCol = new THREE.Color('#7fb0ff'), gemCol = new THREE.Color('#8f6cff');

function setMood(name) {
  mood = name; const m = MOODS[name];
  target = { ...DEF, ...m, Happy: 0, Closed: 0, Wide: 0, Flat: 0, ...m.eyes };
  if (m.tint) shared.uTint.value.set(m.tint);
  glyphTimer = 0.25;
  sm.popv += 9 * (m.pop ?? .5);                       // squash-and-stretch kick so the change reads instantly
}

/* pointer: the eyes follow the cursor anywhere on the page; clicking Wisp makes it happy */
const pointer = new THREE.Vector2(), look = new THREE.Vector2();
const onMove = (e) => { pointer.set(e.clientX, e.clientY); hasPointer = true; movedAt = clock; };
const onLeave = () => { hasPointer = false; };
addEventListener('pointermove', onMove, { passive: true });
const ray = new THREE.Raycaster();
function hits(e) {
  if (!pickables.length) return false;
  const r = renderer.domElement.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return false;
  ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
  return ray.intersectObjects(pickables, false).length > 0;
}
const onClick = (e) => { if (!disposed && hits(e)) api.poke(); };
addEventListener('click', onClick);
document.documentElement.addEventListener('pointerleave', onLeave);

/* ================================================================== loop */
let clock = 0, last = performance.now(), blinkAt = 2, blink = 0, spinA = 0;
let phase = 0, hopPh = 0, jumpPh = 0, talkPh = 0, shakePh = 0;   // integrated phases: no jumps when speed changes
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const sm = { y: 0.12, rx: 0, ry: 0, rz: 0, bry: 0, brz: 0, brx: 0, pop: 0, popv: 0 };   // smoothed transforms
/* second-order spring: quick, with a small natural overshoot; w = speed, z = damping (1 = no overshoot) */
const vel = {};
const spring = (key, x, target, w, z, dt) => { const v = (vel[key] || 0) + (w * w * (target - x) - 2 * z * w * (vel[key] || 0)) * dt; vel[key] = v; return x + v * dt; };
let hasPointer = false, movedAt = -10, glanceAt = 0;
const FACE_C = new THREE.Vector3(0, 0.33, 0.27), eyeE = new THREE.Euler(), eyeQ = new THREE.Quaternion(), eyeOut = new THREE.Vector3();
/* distance from FACE_C to the face's outer skin along `dir` (head-local), found by a ray fired inward from outside */
const faceRay = new THREE.Raycaster(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _c = new THREE.Vector3();
function surfaceAt(dir) {
  if (!faceMesh) return null;
  headPivot.updateMatrixWorld(true);
  _c.copy(FACE_C); headPivot.localToWorld(_c);
  _d.copy(dir).transformDirection(headPivot.matrixWorld);
  _o.copy(_c).addScaledVector(_d, 3);
  faceRay.set(_o, _d.negate()); faceRay.far = 3;
  const hit = faceRay.intersectObject(faceMesh, false)[0];
  if (!hit) return null;
  return headPivot.worldToLocal(hit.point).distanceTo(FACE_C);
}
const _rest = new THREE.Vector3();
const glance = new THREE.Vector2(), eyeLook = new THREE.Vector2(), headLook = new THREE.Vector2(), headNdc = new THREE.Vector3();

function frame(now) {
  if (!boxW || !boxH) { raf = running ? requestAnimationFrame(frame) : 0; return; }   // not laid out yet
  const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt;
  if (pokeUntil && clock > pokeUntil) { pokeUntil = 0; setMood(chosen); }

  for (const k in target) {
    if (typeof target[k] !== 'number') continue;
    if (EYE_KEYS.includes(k)) cur[k] = damp(cur[k], target[k], 14, dt);              // eyes change shape fast
    else if (POSE_KEYS.includes(k)) cur[k] = spring('m' + k, cur[k], target[k], 8, .55, dt);
    else cur[k] = damp(cur[k], target[k], 6, dt);
  }
  sm.popv += (-170 * sm.pop - 11 * sm.popv) * dt; sm.pop += sm.popv * dt;          // springy pop, settles in ~0.6 s
  shared.uTime.value = clock; sparkMat.uniforms.uTime.value = clock;
  shared.uIntensity.value = cur.flame; shared.uFlicker.value = cur.flicker; shared.uTintAmt.value = cur.tintAmt;
  sparkMat.uniforms.uAmount.value = cur.sparkle;

  phase += dt * 1.6 * cur.speed; hopPh += dt * 5; jumpPh += dt * 3; talkPh += dt * 9; shakePh += dt * 14;
  // where to look: the cursor relative to the head on screen; after 2.5 s without movement, small idle glances
  // embedded: the cursor is anywhere on the page, so measure it against the head's spot on screen, in half-viewports
  headPivot.getWorldPosition(headNdc).project(camera);
  let tx = 0, ty = 0;
  if (hasPointer && clock - movedAt < 2.5) {
    const r = renderer.domElement.getBoundingClientRect();
    const hx = r.left + (headNdc.x + 1) / 2 * r.width, hy = r.top + (1 - headNdc.y) / 2 * r.height;
    tx = THREE.MathUtils.clamp((pointer.x - hx) / (innerWidth / 2) * 1.6, -1, 1);
    ty = THREE.MathUtils.clamp(-(pointer.y - hy) / (innerHeight / 2) * 1.8, -1, 1);
  } else {
    if (clock > glanceAt) { glance.set((Math.random() - .5) * 1.1, (Math.random() - .5) * .6); if (Math.random() < .35) glance.set(0, 0); glanceAt = clock + 1.4 + Math.random() * 2.2; }
    tx = glance.x; ty = glance.y;
  }
  if (cur.dart > .05 && clock > glanceAt - 1.2) { glance.set((Math.random() - .5) * 1.6, (Math.random() - .5) * .6); glanceAt = clock + 1.2 + .25 + Math.random() * .3; }
  tx = tx * cur.track; ty = ty * cur.track;
  tx += (cur.gx - tx) * cur.gaze; ty += (cur.gy - ty) * cur.gaze;
  // eyes lead (fast), head follows with a spring, body trails behind
  eyeLook.x = damp(eyeLook.x, tx, 20, dt); eyeLook.y = damp(eyeLook.y, ty, 20, dt);
  headLook.x = spring('hx', headLook.x, tx, 11, .72, dt); headLook.y = spring('hy', headLook.y, ty, 11, .72, dt);
  look.x = damp(look.x, tx, 4, dt); look.y = damp(look.y, ty, 4, dt);

  // float, bob, hop, jump: smooth curves only (no abs() cusps)
  let y = 0.12 + cur.drop + Math.sin(phase) * cur.bob;
  y += (0.5 - 0.5 * Math.cos(hopPh)) * 0.16 * cur.hop;
  y += (0.5 - 0.5 * Math.cos(jumpPh)) * 0.1 * cur.jump;
  y += (0.5 - 0.5 * Math.cos(talkPh)) * 0.018 * cur.talk;
  sm.y = damp(sm.y, y, 10, dt); root.position.y = sm.y;

  // body
  const sq = (cur.squash + Math.sin(talkPh) * 0.012 * cur.talk) * (1 + sm.pop * 0.07);
  body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
  spinA += dt * 4 * cur.spin;
  if (cur.spin < 0.05) spinA = damp(spinA, Math.round(spinA / (Math.PI * 2)) * Math.PI * 2, 2.5, dt);
  sm.bry = damp(sm.bry, Math.sin(clock * 0.6) * 0.05 + look.x * 0.1 * (1 - cur.spin), 5, dt);
  body.rotation.y = spinA + sm.bry;
  sm.brz = damp(sm.brz, Math.sin(clock * 0.8) * 0.02 - look.x * 0.04 + Math.sin(shakePh) * 0.045 * cur.shake + Math.sin(clock * 3.1) * 0.05 * cur.wobble, 12, dt);
  body.rotation.z = sm.brz;
  sm.brx = damp(sm.brx, cur.lean - look.y * 0.03, 6, dt);
  body.rotation.x = sm.brx;

  // head
  sm.ry = headLook.x * 0.34;
  sm.rx = -headLook.y * (headLook.y > 0 ? 0.24 : 0.14) + cur.nod + Math.sin(phase * 0.5) * 0.015;
  sm.rz = cur.tilt - headLook.x * 0.06 + Math.sin(clock * 0.7) * 0.015 + Math.sin(clock * 2.3) * 0.07 * cur.wobble + sm.pop * 0.05;
  headPivot.rotation.set(sm.rx, sm.ry, sm.rz);
  if (headMesh) { const f = 1 + (cur.flame - 1) * 0.06; headMesh.scale.setScalar(f); }

  if (halo) {
    halo.material.opacity = cur.halo; halo.visible = cur.halo > 0.02;
    halo.rotation.z = cur.haloTilt + Math.sin(clock * 0.6) * 0.04;
    halo.position.y = halo.userData.y0 + Math.sin(clock * 1.2) * 0.02;
  }
  if (gemStar) { const tw = 0.6 + 0.4 * Math.sin(clock * 2.3); gemStar.material.opacity = tw; gemStar.material.rotation = clock * 0.3; }

  for (const sp of floatStars) { const tw = 0.55 + 0.45 * Math.sin(clock * 1.6 + sp.userData.ph); sp.material.opacity = tw; sp.scale.setScalar(sp.userData.sz * (0.8 + 0.25 * tw)); sp.position.y += Math.sin(clock * 0.8 + sp.userData.ph) * 0.0008; }
  // eyes
  if (clock > blinkAt) { blink = 1; blinkAt = clock + 2.5 + Math.random() * 3.5; }
  blink = Math.max(0, blink - dt * 9);
  const blinkW = Math.sin(blink * Math.PI) * (1 - cur.Closed) * (1 - cur.Happy);
  for (const e of eyes) {
    // glide over the curved face: orbit the eye around the face's centre instead of sliding it flat
    // (a flat slide sinks the eye behind the surface and it vanishes)
    if (!e.userData.p0) { e.userData.p0 = e.position.clone(); e.userData.q0 = e.quaternion.clone(); }
    const open = 1 - cur.Closed * .8;
    eyeE.set(-eyeLook.y * (eyeLook.y > 0 ? 0.13 : 0.05) * open, eyeLook.x * 0.13 * open, 0); eyeQ.setFromEuler(eyeE);
    const dir = eyeOut.copy(e.userData.p0).sub(FACE_C).normalize().applyQuaternion(eyeQ);
    const r = surfaceAt(dir);                                         // where the face's real skin is in that direction
    if (e.userData.lift === undefined) {
      // the eye's rest height above the skin: measured along its REST direction (not wherever it is glancing
      // on its first frame) and only from a real hit, so both eyes sit on the face exactly as modelled
      const rest = _rest.copy(e.userData.p0).sub(FACE_C).normalize();
      const r0 = surfaceAt(rest);
      if (r0 != null) e.userData.lift = e.userData.p0.distanceTo(FACE_C) - r0;
    }
    e.position.copy(FACE_C).addScaledVector(dir, r != null && e.userData.lift !== undefined ? r + e.userData.lift : e.userData.p0.distanceTo(FACE_C));
    e.quaternion.copy(eyeQ).multiply(e.userData.q0);
    const d = e.morphTargetDictionary, inf = e.morphTargetInfluences; if (!d) continue;
    inf[d.Happy] = cur.Happy; inf[d.Wide] = cur.Wide; inf[d.Flat] = cur.Flat;
    inf[d.Closed] = Math.min(1, cur.Closed + blinkW);
  }

  // mood colours
  glowCol.lerp(new THREE.Color(MOODS[mood].glow), 1 - Math.exp(-3 * dt));
  glowPlane.material.uniforms.uColor.value.copy(glowCol);
  glowPlane.material.uniforms.uStrength.value = 0.5 * (0.7 + 0.3 * cur.flame) * (1 - (sm.y - 0.12) * 1.2);
  if (gemMat) { gemCol.lerp(new THREE.Color(MOODS[mood].gem), 1 - Math.exp(-3 * dt)); gemMat.emissive.copy(gemCol); gemMat.color.copy(gemCol); }

  // glyphs
  const m = MOODS[mood];
  if (m.glyph) { glyphTimer -= dt; if (glyphTimer <= 0) { spawnGlyph(m.glyph, m.glyphColor || '#cfe6ff'); glyphTimer = m.every; } }
  for (let i = live.length - 1; i >= 0; i--) {
    const s = live[i], age = clock - s.userData.born, life = s.userData.kind === 'Z' ? 2.4 : 1.4;
    s.position.y += dt * (s.userData.kind === 'Z' ? 0.25 : 0.32);
    s.position.x += dt * 0.07 * s.userData.side;
    s.material.opacity = Math.sin(Math.min(1, age / life) * Math.PI);
    s.material.rotation = s.userData.kind === 'spiral' ? -age * 3 : Math.sin(age * 3) * 0.15;
    s.scale.setScalar((0.25 + age * 0.07) * s.userData.size);
    if (age > life) { root.remove(s); s.material.dispose(); live.splice(i, 1); }
  }

  composer.render();
  raf = running ? requestAnimationFrame(frame) : 0;
}

function start() { if (disposed || running) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
function stop() { running = false; cancelAnimationFrame(raf); raf = 0; }

const api = {
  moods: Object.keys(MOODS),
  setMood: (name) => {
    if (!MOODS[name]) throw new Error(`Unknown mood "${name}". Use one of: ${Object.keys(MOODS).join(', ')}`);
    chosen = name; pokeUntil = 0; setMood(name);
  },
  poke: () => { setMood('happy'); pokeUntil = clock + 1.8; for (let i = 0; i < 3; i++) setTimeout(() => !disposed && spawnGlyph('✦', '#d9ccff'), i * 120); },
  start,
  stop,
  _debug: { scene, camera, renderer, composer, get eyes() { return eyes; }, get face() { return faceMesh; }, headPivot },
  dispose: () => {
    disposed = true; stop(); ro.disconnect();
    removeEventListener('pointermove', onMove);
    removeEventListener('click', onClick);
    document.documentElement.removeEventListener('pointerleave', onLeave);
    scene.traverse((o) => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => { x.map?.dispose?.(); x.dispose?.(); }); });
    scene.environment?.dispose?.(); scene.background?.dispose?.(); pmrem.dispose();
    composer.dispose?.(); renderer.dispose(); renderer.forceContextLoss();
    renderer.domElement.remove();
  },
};
return api;
}
