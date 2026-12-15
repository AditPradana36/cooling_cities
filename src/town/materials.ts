import * as T from 'three';
import { PATTERN, type Kind } from './shared';

/**
 * Every surface family is one MeshStandardMaterial patched with the same shader. Detail is drawn,
 * not textured: brick courses, ashlar blocks, slates, pantiles, copper seams, boards, leaves and
 * paving are functions of the surface's own coordinates (metres), so they stay crisp at any zoom and
 * fade out (by pixel footprint) before they can shimmer. Contact and eave shadows are baked into the
 * vertices by bake.ts (aBake) and read here.
 */
export type SharedUniforms = {
  uDetail: { value: number }; uHeat: { value: number }; uNight: { value: number }; uClock: { value: number };
};
export const makeUniforms = (): SharedUniforms => ({ uDetail: { value: 1 }, uHeat: { value: 0 }, uNight: { value: 0 }, uClock: { value: 0 } });

const GLSL_COMMON = /* glsl */ `
uniform float uDetail; uniform float uHeat; uniform float uNight; uniform float uClock;
varying vec4 vBake; varying vec4 vWin; varying vec3 vP; varying vec3 vN;
float gWin=0.; float gCell=0.;
float h21(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return .55*vn(p)+.3*vn(p*2.13+7.1)+.15*vn(p*4.7+3.3); }
float joint(vec2 d,float w,float aa){ return 1.-smoothstep(w-aa,w+aa,min(d.x,d.y)); }

// Returns (tone, height, cell). tone ~1 on average; height 0..1 drives the bump; cell = feature size (fade).
vec3 surf(int k, vec2 p, vec3 wp, float aa){
  float tone=1., ht=.5, cell=1.;
  if(k==1){ // brick: running bond .24 x .11, lighter mortar, per-brick tone
    cell=.11; float row=floor(p.y/.11); float cx=(p.x+mod(row,2.)*.12)/.24; float col=floor(cx);
    vec2 d=min(vec2(fract(cx),fract(p.y/.11)),1.-vec2(fract(cx),fract(p.y/.11)))*vec2(.24,.11);
    float m=joint(d,.0065,.0018+aa*.5); float r=h21(vec2(col,row)); float r2=h21(vec2(col+9.,row+3.));
    tone=mix(.9+r*.17+(r2-.5)*.04,1.2,m); ht=mix(.55+.4*smoothstep(0.,.02,min(d.x,d.y)),0.,m); tone*=.93+.12*fbm(p*2.5);
  } else if(k==2){ // ashlar: .34 courses, random bond, soft weathering at the foot
    cell=.34; float row=floor(p.y/.34); float len=.5+h21(vec2(row,2.))*.28; float cx=(p.x+h21(vec2(row,7.))*3.)/len; float col=floor(cx);
    vec2 d=min(vec2(fract(cx),fract(p.y/.34)),1.-vec2(fract(cx),fract(p.y/.34)))*vec2(len,.34);
    float m=joint(d,.0075,.002+aa*.5); float r=h21(vec2(col,row)); float weather=smoothstep(1.2,0.,wp.y)*.12;
    tone=mix(.94+r*.1,.8,m)*(1.-weather*fbm(p*3.))*(.96+.08*fbm(p*1.3)); ht=mix(.5+.45*smoothstep(0.,.03,min(d.x,d.y)),0.,m);
  } else if(k==3){ cell=1.; tone=.96+.08*fbm(p*.9); ht=.5; // dressed stone
  } else if(k==4){ // slate: half-bond .26 x .15, each slate its own shade; butts catch light
    cell=.15; float row=floor(p.y/.15); float cx=(p.x+mod(row,2.)*.13)/.26; float col=floor(cx); float fy=fract(p.y/.15);
    float r=h21(vec2(col,row)); float edge=min(fract(cx),1.-fract(cx))*.26;
    float gap=1.-smoothstep(.002,.007+aa*.5,edge);
    tone=(.86+r*.2)*mix(1.07,.88,smoothstep(.55,1.,fy))*mix(1.,.8,gap); ht=mix(.35,.9,smoothstep(.0,.9,fy))*(1.-.4*gap);
  } else if(k==5){ // pantile: S-waves .32 across, courses .3, troughs shaded
    cell=.3; float w=.5+.5*sin(p.x/.32*6.2832); float row=floor(p.y/.3); float fy=fract(p.y/.3);
    float r=h21(vec2(floor(p.x/.32),row)); tone=(.83+.2*w)*mix(1.06,.86,smoothstep(.6,1.,fy))*(.95+.1*r); ht=w*.8+.1*(1.-fy);
  } else if(k==6){ // copper: standing seams every .42, verdigris streaks
    cell=.42; float f=fract(p.x/.42); float seam=1.-smoothstep(.0,.03+aa,min(f,1.-f)*.42*3.);
    float streak=fbm(vec2(p.x*9.,p.y*.5)); tone=(.92+.14*streak)*(1.+.12*seam); ht=.5+.4*seam;
  } else if(k==7){ // wood: .15 boards with gaps, grain, staggered butts
    cell=.15; float bc=floor(p.x/.15); float f=fract(p.x/.15); float gap=1.-smoothstep(.0,.04+aa*3.,min(f,1.-f));
    float grain=vn(vec2(p.x*40.,p.y*2.5+bc*9.)); float r=h21(vec2(bc,4.));
    tone=(.88+.14*r+.1*grain)*mix(1.,.72,gap); ht=mix(.55+.15*grain,0.,gap);
  } else if(k==8){ cell=.2; float g=vn(vec2(wp.x*30.+wp.z*30.,wp.y*1.6)); tone=.8+.35*g; ht=g; // bark
  } else if(k==9){ // foliage: clustered leaves
    cell=.5; vec2 q=vec2(wp.x+wp.z*.7,wp.y*1.2); float a=vn(q*3.2),b=vn(q*7.+11.),c=vn(q*15.+3.);
    tone=.78+.3*a+.14*b+.06*c; ht=a*.6+b*.3+c*.1;
  } else if(k==10||k==11){ cell=1.; tone=.97+.06*fbm(p*.7); // paint / render: faint drift
  } else if(k==12){ // lawn: mown stripes + mottling
    cell=1.; float st=smoothstep(.45,.55,fract(p.x/2.2+p.y/2.2)); tone=(.95+.1*fbm(p*.6))*(1.+(st-.5)*.05)*(.97+.06*vn(p*9.)); ht=.5+.2*vn(p*30.);
  } else if(k==13){ // paving: .6 slabs, joints, per-slab tone
    cell=.6; vec2 s=p/.6; vec2 d=min(fract(s),1.-fract(s))*.6; float m=joint(d,.006,.002+aa*.5); float r=h21(floor(s));
    tone=mix(.93+r*.12,.78,m)*(.96+.08*fbm(p*2.)); ht=mix(.55,0.,m);
  } else if(k==14){ cell=.5; tone=.94+.1*h21(floor(p*45.))*.5+.06*fbm(p*.8); ht=h21(floor(p*45.)); // asphalt
  } else if(k==15){ cell=1.; tone=.95+.08*fbm(p*3.)+.04*sin(p.x*5.+fbm(p)*6.); ht=.5; // sand ripples
  } else if(k==16){ cell=1.; tone=.97+.05*vn(p*18.); ht=.5;
  } else if(k==17){ // facade: concrete wall with a window grid, floor slabs, per-window state
    cell=1.6; vec2 g=vec2(p.x/3.1,p.y/3.1); vec2 id=floor(g); vec2 f=fract(g);
    float wx=smoothstep(.2,.2+aa*.4+.02,f.x)*(1.-smoothstep(.8-aa*.4-.02,.8,f.x));
    float wy=smoothstep(.3,.3+aa*.4+.02,f.y)*(1.-smoothstep(.82-aa*.4-.02,.82,f.y));
    gWin=wx*wy; gCell=h21(id+floor(wp.x*.3+wp.z*.3));
    float slab=smoothstep(.18,.0,f.y)*.5; tone=mix(.95+.1*fbm(p*.9)-slab*.2,.9,gWin); ht=mix(.7,.1,gWin);
  }
  float fade=(1.-smoothstep(.14,.55,aa/cell))*uDetail;
  return vec3(mix(1.,tone,fade),mix(.5,ht,fade),cell);
}
vec3 heatRamp(float t){
  vec3 c0=vec3(.10,.38,.55), c1=vec3(.45,.78,.74), c2=vec3(.95,.86,.42), c3=vec3(.93,.55,.22), c4=vec3(.70,.16,.15);
  t=clamp(t,0.,1.); if(t<.25) return mix(c0,c1,t/.25); if(t<.5) return mix(c1,c2,(t-.25)/.25); if(t<.75) return mix(c2,c3,(t-.5)/.25); return mix(c3,c4,(t-.75)/.25);
}
float heatOf(int k, vec3 n, vec3 p){
  float t=.55; if(k==9||k==8) t=.16; else if(k==12) t=.26; else if(k==13) t=.84; else if(k==14) t=.95; else if(k==15) t=.8;
  else if(k==4) t=.78; else if(k==5) t=.88; else if(k==6) t=.7; else if(k==20||k==18) t=.6; else if(k==1||k==2||k==3) t=.58; else if(k==17) t=.72;
  return clamp(t+.1*max(n.y,0.)+.04*sin(p.x*.4)*sin(p.z*.4),0.,1.);
}
`;

const VERTEX_DECL = `attribute vec4 aBake; attribute vec4 aWin; varying vec4 vBake; varying vec4 vWin; varying vec3 vP; varying vec3 vN;`;

const FRAG_COLOR = /* glsl */ `
#include <color_fragment>
int look=int(vBake.w*255.+.5);
vec3 Nw=normalize(vN);
bool flat_=(look>=12&&look<=15)||abs(Nw.y)>.92;
vec3 Sw=flat_?vec3(0.,0.,1.):normalize(vec3(0.,1.,0.)-Nw*Nw.y);
vec3 Tw=flat_?vec3(1.,0.,0.):normalize(cross(Sw,Nw));
vec2 suv=vec2(dot(vP,Tw),dot(vP,Sw));
float aaPx=max(fwidth(suv.x),fwidth(suv.y));
vec3 S0=surf(look,suv,vP,aaPx);
float eps=max(.012,aaPx*.7);
float hx=surf(look,suv+vec2(eps,0.),vP,aaPx).y, hy=surf(look,suv+vec2(0.,eps),vP,aaPx).y;
vec2 grad=vec2(hx-S0.y,hy-S0.y)/eps;
float h0=vBake.x*4., eave=vBake.y*4.;
float ground=(look>=12&&look<=15)?1.:0.;
float contact=mix(.7,1.,smoothstep(0.,.9,h0)); contact=mix(contact,1.,ground);
float under=mix(.7,1.,smoothstep(0.,.55,eave)); under=mix(under,1.,ground);
diffuseColor.rgb*=S0.x*contact*under;
if(look==17) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.13,.19),gWin*.82);
float heatT=heatOf(look,Nw,vP);
if(uHeat>.001) diffuseColor.rgb=mix(diffuseColor.rgb,heatRamp(heatT)*(.75+.35*S0.x*contact*under),uHeat*.86);
`;

const FRAG_NORMAL = /* glsl */ `
#include <normal_fragment_maps>
{ float bump=(look==2||look==1)?.9:(look==4||look==5)?.7:(look==9)?.5:.35;
  vec3 wb=(Tw*grad.x+Sw*grad.y)*bump*.018*uDetail/max(S0.z,.08);
  normal=normalize(normal-(viewMatrix*vec4(wb,0.)).xyz*3.); }
`;

const FRAG_EMISSIVE = /* glsl */ `
#include <emissivemap_fragment>
if(look==17){ float on=step(gCell,.28)*gWin*uNight; totalEmissiveRadiance+=mix(vec3(1.,.74,.42),vec3(.8,.9,1.),step(.82,gCell))*on*1.3; }
if(look==20||look==18){ float lit=vWin.x*step(uClock,vWin.z)*uNight; vec3 warm=vec3(1.,.72,.38), cool=vec3(.78,.88,1.);
  totalEmissiveRadiance+=mix(warm,cool,vWin.y)*lit*1.9*(.8+.2*smoothstep(0.,4.,vP.y)); diffuseColor.rgb*=mix(1.,.55,uNight); }
`;

type Finish = { roughness: number; metalness?: number; envMapIntensity?: number };
const FINISH: Record<Kind, Finish> = {
  brick: { roughness: 0.92 }, ashlar: { roughness: 0.92 }, stone: { roughness: 0.88 }, slate: { roughness: 0.62 }, pantile: { roughness: 0.55 },
  copper: { roughness: 0.5, metalness: 0.15 }, wood: { roughness: 0.85 }, bark: { roughness: 0.95 }, foliage: { roughness: 0.9 },
  paint: { roughness: 0.7 }, render: { roughness: 0.9 }, grass: { roughness: 1 }, paving: { roughness: 0.85 }, asphalt: { roughness: 0.95 },
  sand: { roughness: 1 }, facade: { roughness: 0.85 }, metal: { roughness: 0.4, metalness: 0.5 }, glazing: { roughness: 0.05, envMapIntensity: 1.8 }, glass: { roughness: 0.1, metalness: 0.0, envMapIntensity: 1.6 },
};

export function createMaterials(u: SharedUniforms) {
  const cache = new Map<Kind, T.MeshStandardMaterial>();
  const get = (kind: Kind) => {
    let m = cache.get(kind);
    if (m) return m;
    const f = FINISH[kind];
    m = new T.MeshStandardMaterial({ vertexColors: true, roughness: f.roughness, metalness: f.metalness ?? 0, envMapIntensity: f.envMapIntensity ?? 1 });
    m.userData.kind = kind;
    if (kind === 'glazing') { m.transparent = true; m.opacity = 0.36; m.depthWrite = false; }
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${VERTEX_DECL}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvBake=aBake; vWin=aWin; vP=position; vN=normal;`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${GLSL_COMMON}`)
        .replace('#include <color_fragment>', FRAG_COLOR)
        .replace('#include <normal_fragment_maps>', FRAG_NORMAL)
        .replace('#include <emissivemap_fragment>', FRAG_EMISSIVE);
    };
    m.customProgramCacheKey = () => 'cc-bake-v1';
    cache.set(kind, m);
    return m;
  };
  return { get, all: () => [...cache.values()], dispose: () => cache.forEach((m) => m.dispose()) };
}
export type Materials = ReturnType<typeof createMaterials>;
export { PATTERN };
