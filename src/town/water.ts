import * as T from 'three';
import { POND_Y } from './plan';

/**
 * Pond water: a shader of layered travelling ripples (no texture), the sun's glint and the sky's fresnel,
 * a lighter shallow rim, and a thermal-view tint. One shader, no reflections pass.
 */
export type WaterUniforms = { uTime: { value: number }; uNight: { value: number }; uRain: { value: number }; uSun: { value: T.Vector3 }; uSunCol: { value: T.Color }; uSky: { value: T.Color }; uHeat: { value: number } };
export function createPond(shape: T.Shape) {
  const u: WaterUniforms & Record<string, { value: unknown }> = {
    uTime: { value: 0 }, uNight: { value: 0 }, uRain: { value: 0 }, uSun: { value: new T.Vector3(0.4, 0.8, 0.4) }, uSunCol: { value: new T.Color('#fff2d4') }, uHeat: { value: 0 },
    uDeep: { value: new T.Color('#2b8499') }, uShallow: { value: new T.Color('#7fcdc2') }, uSky: { value: new T.Color('#a9d4e2') },
  };
  const mat = new T.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: true,
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime,uNight,uRain,uHeat; uniform vec3 uSun,uSunCol,uDeep,uShallow,uSky; varying vec3 vW;
      float h21(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
      float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
      vec2 wave(vec2 p){ float t=uTime; vec2 g=vec2(0.);
        g+=vec2(cos(p.x*.9+p.y*.4+t*1.1),cos(p.x*.9+p.y*.4+t*1.1)*.4)*.07;
        g+=vec2(cos(p.x*1.7-p.y*1.3-t*1.5)*1.7,-cos(p.x*1.7-p.y*1.3-t*1.5)*1.3)*.03;
        g+=(vec2(vn(p*2.3+t*.35),vn(p*2.3+19.-t*.3))-.5)*.13; g+=(vec2(vn(p*7.-t*.6),vn(p*7.+5.+t*.5))-.5)*.06*(1.+uRain*2.5);
        return g; }
      void main(){
        vec2 p=vW.xz; vec2 g=wave(p); vec3 n=normalize(vec3(-g.x,1.,-g.y)); vec3 V=normalize(cameraPosition-vW);
        float fres=pow(1.-max(dot(n,V),0.),3.); vec3 L=normalize(uSun); vec3 R=reflect(-L,n);
        float glint=pow(max(dot(R,V),0.),90.)*(1.-uNight*.5); float sheen=pow(max(dot(R,V),0.),12.)*.16;
        float shade=.5+.5*vn(p*.45+3.); vec3 base=mix(uDeep,uShallow,.35+.4*shade);
        vec3 col=base*mix(1.,.3,uNight); col+=uSky*fres*.45*mix(1.,.3,uNight); col+=uSunCol*(glint*1.3+sheen)*smoothstep(-.05,.2,L.y);
        float lily=smoothstep(.62,.7,vn(p*1.3+8.))*smoothstep(.5,.62,vn(p*.5)); col=mix(col,vec3(.36,.55,.24)*mix(1.,.35,uNight),lily*.8);
        if(uHeat>.001){ col=mix(col,mix(vec3(.08,.30,.52),vec3(.2,.55,.65),shade)*(.7+.4*glint),uHeat*.85); }
        gl_FragColor=vec4(col,.94);
      }`,
  });
  const geo = new T.ShapeGeometry(shape, 48);
  const mesh = new T.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = POND_Y; mesh.renderOrder = 2;
  return { mesh, uniforms: u, material: mat };
}
