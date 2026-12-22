// Heavy Water: a big-wave surfing game in plain WebGL 2 (OpenGL ES 3.0 shaders).
// The picture is drawn in the frame of the wave: x runs along the crest (riding direction),
// y is up, z points to shore, and x = 0 is where the lip is throwing.
'use strict';
{
/* ---------- small maths ---------- */
const $ = id => document.getElementById(id);
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const mix = (a, b, f) => a + (b - a) * f;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]);
const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp3 = (a, b, f) => [mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)];
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
function mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}

/* ---------- levels ---------- */
const LEVELS = {
  jaws: {
    H: 13, wide: 1, tube: 2.3, peel: 10.2, bend: .014, mirror: true, time: 60, elTop: .42, skyRep: 2,
    sky: 'img/sky-jaws.jpg', land: 'img/land-jaws.webp', landAz: 1.5, landEl: .115,
    sun: norm([.45, .62, .5]), sunC: [1.25, 1.2, 1.1], skyGain: .74,
    deep: [.012, .062, .085], scat: [.06, .36, .39], haze: [.43, .52, .61], zen: [.25, .38, .60], exp: 1.0, lace: .62
  },
  teahupoo: {
    H: 7.5, wide: 1.16, tube: 3.7, peel: 9.2, bend: .02, mirror: false, time: 50, elTop: .46, skyRep: 2,
    sky: 'img/sky-teahupoo.jpg', land: 'img/land-teahupoo.webp', landAz: 1.25, landEl: .30,
    sun: norm([.72, .30, .42]), sunC: [1.45, 1.12, .78], skyGain: .74,
    deep: [.006, .060, .092], scat: [.02, .43, .46], haze: [.70, .62, .56], zen: [.42, .46, .52], exp: 1.0, lace: .34
  }
};
let L = LEVELS.teahupoo, levelId = 'teahupoo';

/* ---------- the shape of the wave ----------
   Six cross-sections, back of the wave to the flat in front, in units of wave height.
   Every point carries: z, y, foam, how thin the water is (light passes), openness to the sky. */
const row = (z, y, foam, thin, ao) => z.map((_, i) => [z[i], y[i], foam[i], thin[i], ao[i]]);
const O = n => Array(n).fill(0), I1 = Array(18).fill(1);
const KEYS = [
  row([-15, -9, -5.5, -2.6, -1.1, -.5, -.1, .2, .45, .7, 1, 1.4, 1.9, 2.6, 3.5, 5, 8, 16],
      [0, .06, .2, .37, .44, .45, .445, .43, .41, .385, .345, .28, .19, .1, .035, 0, 0, 0],
      O(18), [0, 0, 0, 0, .05, .08, .1, .1, .08, .05, .02, 0, 0, 0, 0, 0, 0, 0], I1),
  row([-15, -8, -4.2, -1.8, -.62, -.2, .02, .14, .22, .3, .4, .54, .78, 1.2, 1.95, 3.6, 7.5, 16],
      [0, .08, .36, .78, .97, 1, .99, .965, .925, .86, .75, .57, .34, .14, .03, 0, 0, 0],
      [0, 0, 0, .02, .1, .24, .22, .14, .06, .02, 0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, .05, .3, .5, .6, .6, .55, .5, .4, .25, .1, 0, 0, 0, 0, 0], I1),
  row([-15, -8, -4.2, -1.8, -.55, .02, .48, .8, .66, .46, .28, .26, .48, .95, 1.75, 3.5, 7.5, 16],
      [0, .08, .36, .78, .98, 1.04, .99, .8, .84, .86, .76, .52, .26, .09, 0, 0, 0, 0],
      [0, 0, 0, .05, .2, .42, .7, .97, .4, .1, .02, .02, .03, .04, .05, .03, 0, 0],
      [0, 0, 0, .05, .4, .7, .95, 1, 1, .95, .75, .45, .18, .03, 0, 0, 0, 0],
      [1, 1, 1, 1, 1, 1, 1, .95, .8, .72, .68, .72, .85, .95, 1, 1, 1, 1]),
  row([-15, -8, -4.2, -1.8, -.5, .25, 1, 1.55, 1.38, 1.02, .5, .12, .2, .62, 1.15, 3.4, 7.5, 16],
      [0, .08, .36, .78, .99, 1.07, .86, 0, .36, .74, .9, .6, .26, .05, 0, 0, 0, 0],
      [.02, .06, .18, .3, .45, .58, .8, 1, .6, .16, .04, .06, .12, .24, .5, .4, .12, 0],
      [0, 0, 0, .05, .4, .75, .95, 1, 1, 1, .85, .5, .2, .05, 0, 0, 0, 0],
      [1, 1, 1, 1, 1, 1, 1, .9, .6, .46, .4, .38, .42, .52, .68, 1, 1, 1]),
  row([-15, -8, -4.2, -1.8, -.6, .2, 1.1, 1.95, 1.6, 1.15, .6, .3, .4, .8, 1.4, 3.4, 7.5, 16],
      [0, .08, .34, .7, .86, .9, .74, .06, .3, .5, .58, .42, .2, .05, 0, 0, 0, 0],
      [.02, .2, .4, .6, .8, .95, 1, 1, .95, .8, .7, .6, .6, .7, .9, .6, .2, 0],
      [0, 0, 0, .04, .3, .5, .7, .8, .7, .5, .3, .2, .1, 0, 0, 0, 0, 0],
      [1, 1, 1, 1, 1, 1, 1, .9, .42, .3, .25, .22, .25, .32, .55, 1, 1, 1]),
  row([-15, -8, -4.2, -2, -.9, 0, .9, 1.8, 2.2, 2.42, 2.55, 2.62, 2.7, 2.8, 3, 4, 7.5, 16],
      [0, .07, .22, .42, .54, .6, .56, .4, .24, .13, .08, .05, .03, .015, 0, 0, 0, 0],
      [.1, .4, .6, .85, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, .95, .6, .22, 0],
      O(18), I1)
];
const NP = 18;
function phase(s) {
  const T = L.tube;
  if (s >= 10) return 0;
  if (s > 2.2) return 1 - ss(2.2, 10, s);
  if (s > .7) return 2 - ss(.7, 2.2, s);
  if (s > -.8) return 3 - ss(-.8, .7, s);
  if (s > -T) return 3;
  if (s > -T - 1.6) return 4 - ss(-T - 1.6, -T, s);
  if (s > -T - 5) return 5 - ss(-T - 5, -T - 1.6, s);
  return 5;
}
const W = [0, 0, 0, 0];
function curve(p, t) {               // Catmull-Rom along the blended section
  const k = Math.min(4, Math.floor(p)), f = p - k, A = KEYS[k], B = KEYS[k + 1];
  t = clamp(t, 0, NP - 1.001);
  const i = Math.floor(t), x = t - i, x2 = x * x, x3 = x2 * x, out = [0, 0, 0, 0, 0];
  W[0] = (-x3 + 2 * x2 - x) / 2; W[1] = (3 * x3 - 5 * x2 + 2) / 2;
  W[2] = (-3 * x3 + 4 * x2 + x) / 2; W[3] = (x3 - x2) / 2;
  for (let n = 0; n < 4; n++) {
    const j = clamp(i - 1 + n, 0, NP - 1), a = A[j], b = B[j];
    for (let c = 0; c < 5; c++) out[c] += W[n] * (a[c] + (b[c] - a[c]) * f);
  }
  return out;
}
function point(s, t) {               // in wave heights: [x, y, z, foam, thin, ao]
  const c = curve(phase(s), t);
  const taper = (1 - ss(11, 22, s)) * (1 - ss(14, 23, -s));
  const wide = c[0] > .2 ? mix(1, L.wide, ss(.2, 1, c[0])) : 1;
  const b = s > 0 ? L.bend * Math.min(s, 12) ** 2 : 0;
  return [s, c[1] * taper, c[0] * wide + b, clamp(c[2], 0, 1), clamp(c[3], 0, 1), clamp(c[4], 0, 1)];
}
const pos = (s, t) => { const p = point(s, t), h = L.H; return [p[0] * h, p[1] * h, p[2] * h]; };
function surf(s, t) {                // place, along-crest axis, up-the-face axis, normal, metres per t
  const P = pos(s, t), a = pos(s, t - .08), b = pos(s, t + .08), c = pos(s + .03, t), d = pos(s - .03, t);
  const u = sub(a, b), k = len(u) / .16, U = norm(u), X0 = norm(sub(c, d));
  const N = norm(cross(X0, U)), X = norm(cross(U, N));
  return { P, X, U, N, k };
}

/* ---------- WebGL ---------- */
const canvas = $('gl');
const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
const small = Math.min(screen.width, screen.height) < 600;
const COMMON = `#version 300 es
precision highp float; precision highp sampler2D;
uniform float uT,uH,uXb,uVp,uFlow,uMir,uExp,uElTop,uSkyRep,uSkyGain;
uniform vec3 uCam,uSun,uSunC,uDeep,uScat,uHaze,uZen; uniform vec4 uLand;
uniform sampler2D uNoise,uFoam,uSky,uLandT;
vec3 lin(vec3 c){return c*c*(c*.305+.682)+c*.0125;}
vec3 sky(vec3 d,float lod){
  float az=atan(d.x,d.z)/3.14159265, el=asin(clamp(d.y,-1.,1.));
  float v=clamp(el/uElTop,0.,1.);
  vec3 c=lin(textureLod(uSky,vec2(az*uSkyRep*.5+.37,1.-v*.985),lod).rgb)*uSkyGain; c=max(mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.28),0.);
  c=mix(c,uZen,smoothstep(.72,1.5,el/uElTop));
  float g=max(dot(d,uSun),0.);
  return c+uSunC*(pow(g,60.)*.35+pow(g,8.)*.10);
}
vec3 tone(vec3 c){c*=uExp;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(.4545));}
`;
const VS_FULL = `#version 300 es
out vec2 q; void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(q,.9999,1.);}`;
const FS_SKY = COMMON + `
in vec2 q; uniform vec3 uF,uR,uU; uniform vec2 uTan; out vec4 o;
void main(){
  vec3 d=normalize(uF+uR*q.x*uTan.x*uMir+uU*q.y*uTan.y);
  vec3 c=sky(d,0.);
  float az=atan(d.x,d.z), el=asin(clamp(d.y,-1.,1.));
  vec2 l=vec2((az-uLand.x)/uLand.y*.5+.5,el/uLand.z);
  if(l.x>0.&&l.x<1.&&l.y<1.){
    vec4 m=texture(uLandT,vec2(l.x,1.-max(l.y,.004)));
    vec3 mc=mix(lin(m.rgb),uHaze*.9,uLand.w);
    c=mix(c,mc,m.a*smoothstep(0.,.03,l.x)*smoothstep(1.,.97,l.x));
  }
  c=mix(c,uHaze,smoothstep(.02,-.01,el)*.9);
  o=vec4(tone(c),1.);
}`;
const VS_WATER = COMMON + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aD;
uniform mat4 uVP; out vec3 vW,vN; out vec4 vD; out vec2 vU;
void main(){
  vec3 p=aP*uH; float xw=p.x+uXb, a=aD.x*uH+uFlow*uT, f=aD.y;
  vec2 uv=vec2(xw,a);
  float n1=textureLod(uNoise,uv*.0115,2.).b*2.-1., n2=textureLod(uNoise,uv*.041+.31,1.).b*2.-1., n3=textureLod(uNoise,uv*.13+.7,0.).b*2.-1.;
  float whit=smoothstep(.5,1.,f);
  float d=(n1*.55+n2*.28)*mix(.5,2.3,whit)+n3*whit*1.1;
  d*=mix(1.,.16,smoothstep(.25,.8,aD.z)); d+=n3*.08*smoothstep(.7,1.,aD.z)*f;
  p+=aN*d*(uH/11.);
  vW=p; vN=aN; vD=aD; vU=uv; gl_Position=uVP*vec4(p,1.);
}`;
const VS_FLAT = COMMON + `
uniform mat4 uVP; out vec3 vW,vN; out vec4 vD; out vec2 vU;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec3 p=vec3(c.x*5000.,-.55,c.y*5000.);
  vW=p; vN=vec3(0,1,0); vD=vec4(0,0,0,1); vU=vec2(p.x+uXb,-p.z+uFlow*uT); gl_Position=uVP*vec4(p,1.);}`;
const FS_WATER = COMMON + `
in vec3 vW,vN; in vec4 vD; in vec2 vU; uniform vec4 uRider; uniform float uLace,uLite; out vec4 o;
void main(){
  // the falling edge of the lip is torn, not cut
  float edge=smoothstep(.80,1.,vD.y)*smoothstep(.86,1.,vD.z);
  if(edge>.02){ float k=textureLod(uFoam,vU*vec2(.17,.045),1.).g*.6+textureLod(uFoam,vU*vec2(.42,.13)+.3,1.).g*.4; if(k<edge*.80-.06) discard; }
  vec3 V=uCam-vW; float dist=length(V); V/=dist;
  vec3 N=normalize(vN); if(dot(N,V)<0.) N=-N;
  vec3 T=normalize(vec3(1,0,0)-N*N.x), B=cross(N,T);
  float steep=1.-abs(N.y), f=vD.y, thin=vD.z, ao=vD.w;
  float up=clamp(vW.y/uH,0.,1.1);
  // moving ripples: broad, medium, fine, plus long streaks drawn up the face
  vec2 u=vU;
  vec2 n=(texture(uNoise,u*.017+uT*.004).rg*2.-1.)*.62;
  n+=(texture(uNoise,u*vec2(.052,.043)+vec2(uT*.011,.2)).rg*2.-1.)*.62;
  n+=(texture(uNoise,u*.17+vec2(.4,-uT*.02)).rg*2.-1.)*.42;
  vec2 st=texture(uNoise,u*vec2(.12,.017)+.13).rg*2.-1.;
  n=mix(n,n*vec2(.8,.45)+vec2(st.x*.66,st.y*.2),smoothstep(.12,.6,steep));
  float fine=exp(-dist*.02);
  if(uLite<.5) n+=(texture(uNoise,u*.62+uT*.03).rg*2.-1.)*.30*fine;
  float amp=mix(.22,.36,smoothstep(.0,.5,steep))*mix(1.,.55,smoothstep(80.,600.,dist));
  vec3 Nd=normalize(N+(T*n.x+B*n.y)*amp);
  float nv=max(dot(Nd,V),0.), F=.02+.98*pow(1.-nv,5.);
  F=min(F,.82);
  vec3 R=reflect(-V,Nd);
  float occ=smoothstep(-.22,.18,R.y);
  vec3 rs=sky(normalize(vec3(R.x,max(R.y,.02),R.z)),2.5);
  rs=mix(rs,vec3(dot(rs,vec3(.3,.59,.11))),.38)*vec3(.93,.98,1.08);
  vec3 refl=mix(uDeep*1.6+uScat*.10,rs,occ)*mix(.35,1.,ao);
  // light inside the water
  float sunF=clamp(dot(N,uSun)*.5+.5,0.,1.);
  float thru=pow(clamp(dot(-V,normalize(uSun+vec3(0,.15,0)))*.5+.5,0.,1.),3.);
  vec3 amb=mix(uHaze,uZen,.35);
  float glow=.030+.15*up*up+thin*(.30+.85*thru)+.10*max(n.y,0.)*steep;
  vec3 body=uDeep*(.55+.9*sunF)+uScat*glow*mix(.62,1.,ao)*(amb*.7+uSunC*.55);
  body*=1.-.25*(texture(uNoise,u*.008).b);
  vec3 col=mix(body,refl,F);
  vec3 Hh=normalize(uSun+V); float nh=max(dot(Nd,Hh),0.);
  col+=uSunC*(pow(nh,520.)*4.5+pow(nh,90.)*.10)*ao*occ;
  // foam: a web of lines on open water, dense cream where it breaks
  vec2 w=(texture(uNoise,u*.021).rg-.5)*.7;
  vec4 a1=texture(uFoam,(u+w)*vec2(.040,.030)), a2=texture(uFoam,(u-w)*vec2(.118,.092)+.4);
  float patchy=texture(uNoise,u*.0065+.21).b;
  float near=smoothstep(7.,-1.5,vW.x/uH)*smoothstep(17.,5.,abs(vW.z/uH));
  float web=smoothstep(.22,.85,a1.r*(.55+.6*a2.g)+a2.r*.38*smoothstep(.4,.7,a1.b));
  float lace=web*uLace*near*smoothstep(.36,.66,patchy+.22*near)*(1.-.7*smoothstep(.6,1.,thin));
  float body2=a1.g*.6+a2.g*.4;
  float cover=smoothstep(1.02-f*1.12,1.30-f*1.02,body2*.75+web*.35+.12);
  cover=clamp(max(cover,lace),0.,1.)*step(.001,f+lace);
  vec3 fn=normalize(N+(T*(a2.a-.5)+B*(a1.a-.5))*1.1+(T*n.x+B*n.y)*.18);
  float fl=clamp(dot(fn,uSun)*.62+.42,0.,1.);
  vec3 fc=(amb*.62+uSunC*.62*fl)*mix(.5,1.,ao)*mix(.56,1.04,body2)*mix(.74,1.06,texture(uNoise,u*.041+.31).b);
  fc=mix(fc,fc*vec3(.80,.97,1.0),.6*(1.-cover));
  col=mix(col,fc,cover*.96);
  // rider's shadow
  vec3 rd=vW-uRider.xyz; rd-=uSun*dot(rd,uSun); col*=1.-uRider.w*.42*exp(-dot(rd,rd)*1.6);
  float hz=1.-exp(-dist*.00085-max(dist-140.,0.)*.0011);
  col=mix(col,uHaze,hz*.93);
  o=vec4(tone(col),1.);
}`;
const VS_MESH = `#version 300 es
precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC;
uniform mat4 uVP; uniform vec3 uO; uniform mat3 uM; out vec3 vW,vN,vC,vL;
void main(){vL=aP;vW=uO+uM*aP;vN=uM*aN;vC=aC;gl_Position=uVP*vec4(vW,1.);}`;
const FS_BOARD = COMMON + `
in vec3 vW,vN,vC,vL; out vec4 o;
void main(){ vec3 V=normalize(uCam-vW),N=normalize(vN); if(dot(N,V)<0.)N=-N;
  vec3 alb=vC; float w=abs(vL.z);
  float line=smoothstep(.010,.004,abs(vL.z)); alb=mix(alb,vec3(.35,.24,.15),line*step(-.55,vL.x)*step(0.,vN.y+1.));
  vec3 amb=mix(uHaze,uZen,.4); float d=max(dot(N,uSun),0.);
  vec3 c=alb*(amb*.75+uSunC*.85*d);
  float F=.04+.96*pow(1.-max(dot(N,V),0.),5.); vec3 R=reflect(-V,N);
  c=mix(c,sky(normalize(vec3(R.x,abs(R.y)+.02,R.z)),2.),F*.8);
  c+=uSunC*pow(max(dot(N,normalize(uSun+V)),0.),240.)*2.5; o=vec4(tone(c),1.);}`;
const VS_BOX = `#version 300 es
precision highp float; uniform mat4 uVP; uniform vec3 uO; uniform mat3 uM; uniform vec3 uC,uE; out vec3 vL;
void main(){int i=gl_VertexID; const int id[36]=int[36](0,1,3,0,3,2,4,7,5,4,6,7,0,5,1,0,4,5,2,3,7,2,7,6,0,2,6,0,6,4,1,5,7,1,7,3);
  int k=id[i]; vec3 p=vec3(k&1,(k>>1)&1,(k>>2)&1)*2.-1.; vL=uC+p*uE; gl_Position=uVP*vec4(uO+uM*vL,1.);}`;
// The surfer is a smooth solid built from bones (a distance field), so joints blend like a body.
const FS_BODY = COMMON + `
in vec3 vL; uniform mat4 uVP; uniform vec3 uO; uniform mat3 uM; uniform vec4 uJ[22]; uniform vec3 uC,uE; uniform float uPix; out vec4 o;
float cap(vec3 p,vec4 a,vec4 b){vec3 pa=p-a.xyz,ba=b.xyz-a.xyz;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-mix(a.w,b.w,h);}
float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
// joints: 0 hip,1 belly,2 chest,3 neck,4 head,5 crown,6 shF,7 elF,8 haF,9 shR,10 elR,11 haR,12 hipF,13 knF,14 anF,15 toF,16 hipR,17 knR,18 anR,19 toR,20 fiF,21 fiR
float suit(vec3 p){   // wetsuit top, flotation vest, shorts
  float d=cap(p,uJ[0],uJ[1]); d=sm(d,cap(p,uJ[1],uJ[2]),.10);
  d=sm(d,cap(p,uJ[6],uJ[9]),.09);
  d=sm(d,cap(p,uJ[6],uJ[7]),.05); d=sm(d,cap(p,uJ[9],uJ[10]),.05);
  d=sm(d,cap(p,uJ[12],uJ[13]),.08); d=sm(d,cap(p,uJ[16],uJ[17]),.08);
  return d; }
float skin(vec3 p){
  float d=sm(cap(p,uJ[3],uJ[4]),cap(p,uJ[4],uJ[5]),.03);
  d=min(d,cap(p,uJ[7],uJ[8])); d=min(d,cap(p,uJ[10],uJ[11]));
  d=sm(d,cap(p,uJ[8],uJ[20]),.02); d=sm(d,cap(p,uJ[11],uJ[21]),.02);
  float g=cap(p,uJ[13],uJ[14]); g=min(g,cap(p,uJ[17],uJ[18]));
  g=sm(g,cap(p,uJ[14],uJ[15]),.03); g=sm(g,cap(p,uJ[18],uJ[19]),.03);
  return min(d,g); }
float map(vec3 p){return sm(suit(p),skin(p),.02);}
void main(){
  vec3 ro=(uCam-uO)*uM, rd=normalize(vL-ro);
  vec3 a=(uC-uE-ro)/rd,b=(uC+uE-ro)/rd,mn=min(a,b),mx=max(a,b);
  float t=max(max(max(mn.x,mn.y),mn.z),0.),t1=min(min(mx.x,mx.y),mx.z),best=9.,tb=t; bool hit=false;
  for(int i=0;i<52;i++){float d=map(ro+rd*t),e=uPix*t; float r=d/e; if(r<best){best=r;tb=t;} if(d<e*.5){hit=true;break;} t+=max(d*.86,.004); if(t>t1)break;}
  float al=hit?1.:clamp(1.3-best,0.,1.); if(al<=.01)discard;
  if(!hit)t=tb; vec3 p=ro+rd*t; vec2 e=vec2(.006,-.006);
  vec3 n=normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));
  float ds=suit(p),dk=skin(p); bool isS=ds<dk;
  vec3 alb=isS?vec3(.020,.023,.028):vec3(.27,.125,.070)*(.9+.2*texture(uNoise,p.xy*.7+p.z).b); float gl=isS?.55:.35;
  if(isS){ // rash vest over board shorts
    vec3 hv=normalize(uJ[2].xyz-uJ[0].xyz); float h=dot(p-uJ[0].xyz,hv);
    float leg=min(cap(p,uJ[12],uJ[13]),cap(p,uJ[16],uJ[17])), top=min(min(cap(p,uJ[1],uJ[2]),cap(p,uJ[6],uJ[9])),min(cap(p,uJ[6],uJ[7]),cap(p,uJ[9],uJ[10])));
    float fold=texture(uNoise,vec2(p.x+p.z,p.y)*1.7).b; bool vest=length(p-uJ[2].xyz)<.235;
    alb=leg<top+.02&&h<.12?vec3(.014,.022,.040):(vest?mix(vec3(.60,.055,.022),vec3(.70),smoothstep(.010,.0,abs(h-.33)-.012)):vec3(.016,.019,.024));
    alb*=.72+.56*fold; gl=vest?.4:.7;
  } else if(length(p-uJ[5].xyz)<.135){ vec3 q=p-uJ[4].xyz; vec3 fw=normalize(uJ[4].xyz-uJ[3].xyz);
    if(dot(q,fw)>.035||dot(q,normalize(vec3(.8,0.,-.5)))<-.01) {alb=vec3(.035,.022,.015);gl=.4;} }
  vec3 N=uM*n,V=-(uM*rd),W=uO+uM*p; vec3 amb=mix(uHaze,uZen,.35);
  float occ=clamp(map(p+n*.09)/.09,0.,1.)*.6+.4, d=max(dot(N,uSun),0.), rim=pow(1.-max(dot(N,V),0.),3.);
  vec3 c=alb*(amb*(.62+.38*N.y)*occ+uSunC*1.05*d*mix(.5,1.,occ)+uScat*.35*max(-N.y,0.));
  vec3 R=reflect(-V,N); c+=sky(normalize(vec3(R.x,abs(R.y)+.02,R.z)),4.)*(.02+.45*rim)*gl*occ;
  c+=uSunC*pow(max(dot(N,normalize(uSun+V)),0.),isS?38.:52.)*.35*gl;
  vec4 cp=uVP*vec4(W,1.); gl_FragDepth=clamp(cp.z/cp.w*.5+.5,0.,1.); o=vec4(tone(c),al);
}`;
const VS_PART = COMMON + `
layout(location=0) in vec3 aO; layout(location=1) in vec3 aV; layout(location=2) in vec4 aS;
uniform mat4 uVP; uniform float uPS,uDyn; out float vA,vK,vR; out vec3 vW;
float h1(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){
  float life=aS.y,age,f,k=aS.w,r; vec3 p;
  if(uDyn>.5){ age=uT-aS.z; f=age/life; r=h1(aS.z*7.1+aO.y); p=aO+aV*age+vec3(-uVp*age,-4.9*age*age,0.); if(f>1.||f<0.){gl_Position=vec4(9.);gl_PointSize=0.;return;} }
  else { float c=uT/life+aS.z; f=fract(c); age=f*life; r=h1(floor(c)+aS.z*91.7);
    float g=k<.5?.25:(k<1.5?-3.6:-1.4);
    p=aO*uH+aV*age*(.6+.8*r)+vec3(-uVp*age*(k>1.5?.55:1.),g*age*age,0.);
    p+=vec3(r-.5,h1(r*77.)-.5,h1(r*31.)-.5)*uH*(k<.5?.16:.10); }
  float grow=k<.5?mix(.5,2.4,f):(k<1.5?mix(.5,1.5,f):mix(.7,1.4,f));
  vW=p; vR=r; vK=k; vA=smoothstep(0.,.12,f)*pow(1.-f,k<.5?1.3:1.1);
  gl_Position=uVP*vec4(p,1.); float s=aS.x*grow*uPS/max(gl_Position.w,.3); gl_PointSize=min(s,520.);
  vA*=smoothstep(.6,3.,gl_Position.w)*clamp(s,0.,1.);
}`;
const FS_PART = COMMON + `
in float vA,vK,vR; in vec3 vW; out vec4 o;
void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.)discard;
  vec4 t=vK<.5?textureLod(uFoam,gl_PointCoord*.36+vR*7.3,2.4):texture(uFoam,gl_PointCoord*.62+vR*7.3); float m=(1.-r); m*=m;
  float a=vA*m*(vK<.5?smoothstep(.16,.78,t.g*.8+t.b*.25+m*.32):(vK>1.2&&vK<1.5?smoothstep(.04,.42,t.g*.8+m*.2):smoothstep(.26,.70,t.g*.85+m*.24))); a*=vK<.5?.32:(vK<1.2?.66:(vK<1.5?.85:.74)); if(vK>2.5)a=vA*m*.8;
  float lit=clamp(.55+.35*-q.y+.25*(t.a-.5)+.12*vW.y/uH,0.,1.1);
  vec3 c=mix(uHaze,uZen,.3)*.72+uSunC*.50*lit; o=vec4(tone(c),a);}`;
const VS_TRAIL = COMMON + `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aS; uniform mat4 uVP; out vec4 vS; out vec3 vW;
void main(){vS=aS;vW=aP;gl_Position=uVP*vec4(aP,1.);gl_Position.z-=.0006*gl_Position.w;}`;
const FS_TRAIL = COMMON + `
in vec4 vS; in vec3 vW; out vec4 o;
void main(){ float e=1.-abs(vS.x); vec4 t=texture(uFoam,vec2(vS.y*.12,vS.x*.11+vS.y*.02)); vec4 t2=texture(uFoam,vec2(vS.y*.35,vS.x*.3));
  float edge=smoothstep(.55,.95,abs(vS.x))*smoothstep(1.,.93,abs(vS.x));
  float a=(smoothstep(.62-.5*vS.z,1.,t.g*.6+t2.g*.35+t.r*.45+edge*.5))*smoothstep(0.,.18,e)*vS.w;
  vec3 c=(mix(uHaze,uZen,.35)*.62+uSunC*.50)*mix(.8,1.,t2.a); o=vec4(tone(c),clamp(a,0.,1.)*.92);}`;

function prog(vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
    gl.attachShader(p, o);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, k); }
  return { p, u };
}
let P = null;
function buildPrograms() {
  P = { sky: prog(VS_FULL, FS_SKY), water: prog(VS_WATER, FS_WATER), flat: prog(VS_FLAT, FS_WATER), board: prog(VS_MESH, FS_BOARD),
    body: prog(VS_BOX, FS_BODY), part: prog(VS_PART, FS_PART), trail: prog(VS_TRAIL, FS_TRAIL) };
}

/* ---------- textures made at start: ripples and foam ---------- */
const aniso = gl && gl.getExtension('EXT_texture_filter_anisotropic');
function tex(w, h, data, opts = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  if (data instanceof Uint8Array) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, opts.s || gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, opts.t || gl.REPEAT);
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, small ? 4 : 8);
  return t;
}
function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function periodic(S, n, r) {           // tiling value noise with n cells
  const g = new Float32Array(n * n), o = new Float32Array(S * S);
  for (let i = 0; i < n * n; i++) g[i] = r() * 2 - 1;
  for (let y = 0; y < S; y++) {
    const fy = y / S * n, y0 = fy | 0, y1 = (y0 + 1) % n; let v = fy - y0; v = v * v * v * (v * (v * 6 - 15) + 10);
    for (let x = 0; x < S; x++) {
      const fx = x / S * n, x0 = fx | 0, x1 = (x0 + 1) % n; let u = fx - x0; u = u * u * u * (u * (u * 6 - 15) + 10);
      o[y * S + x] = mix(mix(g[y0 * n + x0], g[y0 * n + x1], u), mix(g[y1 * n + x0], g[y1 * n + x1], u), v);
    }
  }
  return o;
}
function makeNoise() {
  const S = 512, r = seeded(77), h = new Float32Array(S * S), low = new Float32Array(S * S);
  for (const [n, a] of [[7, .5], [15, .42], [31, .30], [63, .17], [127, .08]]) {
    const o = periodic(S, n, r); for (let i = 0; i < h.length; i++) h[i] += (1 - Math.abs(o[i]) * 1.7) * a;
  }
  for (const [n, a] of [[5, .55], [11, .3], [23, .16], [47, .09]]) {
    const o = periodic(S, n, r); for (let i = 0; i < low.length; i++) low[i] += o[i] * a;
  }
  const d = new Uint8Array(S * S * 4), M = S - 1;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, dx = h[y * S + (x + 1 & M)] - h[y * S + (x - 1 & M)], dy = h[(y + 1 & M) * S + x] - h[(y - 1 & M) * S + x];
    d[i * 4] = clamp(127.5 - dx * 900, 0, 255); d[i * 4 + 1] = clamp(127.5 - dy * 900, 0, 255);
    d[i * 4 + 2] = clamp(127.5 + low[i] * 175, 0, 255); d[i * 4 + 3] = clamp(h[i] * 120, 0, 255);
  }
  return tex(S, S, d);
}
function makeFoam() {
  const S = 512, r = seeded(911), R = new Float32Array(S * S), wx = new Float32Array(S * S), wy = new Float32Array(S * S);
  for (const [n, a] of [[6, .030], [14, .016], [34, .006]]) {
    const p = periodic(S, n, r), q = periodic(S, n, r); for (let i = 0; i < R.length; i++) { wx[i] += p[i] * a; wy[i] += q[i] * a; }
  }
  for (const [n, a, w] of [[7, 1, .10], [15, .75, .13], [33, .4, .2]]) {
    const px = new Float32Array(n * n), py = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) { px[i] = r(); py[i] = r(); }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, fx = (x / S + wx[i] + 1) * n, fy = (y / S + wy[i] + 1) * n, cx = Math.floor(fx), cy = Math.floor(fy);
      let a1 = 9, a2 = 9;
      for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) {
        const c = ((cy + j) % n) * n + (cx + k) % n, dx = cx + k + px[c] - fx, dy = cy + j + py[c] - fy, q = dx * dx + dy * dy;
        if (q < a1) { a2 = a1; a1 = q; } else if (q < a2) a2 = q;
      }
      R[i] = Math.max(R[i], a * (1 - ss(0, w, Math.sqrt(a2) - Math.sqrt(a1))));
    }
  }
  const G = new Float32Array(S * S), Bl = periodic(S, 9, r);
  for (const [n, a] of [[8, .30], [17, .28], [37, .24], [79, .2], [160, .16]]) { const o = periodic(S, n, r); for (let i = 0; i < G.length; i++) G[i] += (1 - Math.abs(o[i])) * a; }
  const d = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) {
    const g = clamp((G[i] - .48) * 1.75, 0, 1);
    d[i * 4] = R[i] * (.6 + .4 * g) * 255; d[i * 4 + 1] = g * 255; d[i * 4 + 2] = clamp(127 + Bl[i] * 150, 0, 255); d[i * 4 + 3] = clamp(g * .75 + R[i] * .25, 0, 1) * 255;
  }
  return tex(S, S, d);
}

/* ---------- meshes ---------- */
function vao(data, sizes, usage) {
  const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW);
  const st = sizes.reduce((a, c) => a + c, 0) * 4; let o = 0;
  sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, o); o += n * 4; });
  return { v, b };
}
let wave = null, parts = null;
function buildWave() {
  const cols = [], per = small ? 7 : 10;
  for (let s = -23; s < 22.5;) { cols.push(s); const d = Math.abs(s + .6); s += (d < 4 ? .09 : d < 8 ? .2 : .55) * (small ? 1.35 : 1); }
  const rows = (NP - 1) * per + 1, C = cols.length, D = new Float32Array(rows * C * 10); let q = 0;
  for (const s of cols) {
    const pts = []; for (let i = 0; i < rows; i++) pts.push(point(s, i / per));
    const arc = new Float32Array(rows), i0 = 14 * per;
    for (let i = i0 - 1; i >= 0; i--) arc[i] = arc[i + 1] + Math.hypot(pts[i][1] - pts[i + 1][1], pts[i][2] - pts[i + 1][2]);
    for (let i = i0 + 1; i < rows; i++) arc[i] = arc[i - 1] - Math.hypot(pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
    for (let i = 0; i < rows; i++) {
      const t = i / per, p = pts[i], a = point(s, Math.max(t - .07, 0)), b = point(s, Math.min(t + .07, NP - 1.01)), c = point(s + .05, t), d = point(s - .05, t);
      const n = norm(cross([c[0] - d[0], c[1] - d[1], c[2] - d[2]], [a[0] - b[0], a[1] - b[1], a[2] - b[2]]));
      D.set([p[0], p[1], p[2], n[0], n[1], n[2], arc[i], p[3], p[4], p[5]], q); q += 10;
    }
  }
  const idx = new Uint32Array((rows - 1) * (C - 1) * 6); let k = 0;
  for (let c = 0; c < C - 1; c++) for (let i = 0; i < rows - 1; i++) { const a = c * rows + i, b = a + rows; idx.set([a, b, a + 1, a + 1, b, b + 1], k); k += 6; }
  if (wave) { gl.deleteVertexArray(wave.v); gl.deleteBuffer(wave.b); gl.deleteBuffer(wave.i); }
  wave = vao(D, [3, 3, 4]); wave.i = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wave.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); wave.n = idx.length;
  buildParts();
}
function buildParts() {
  const a = [], k = small ? .55 : 1, T = L.tube, H = L.H;
  const put = (p, v, s, l, kind) => a.push(...p, ...v, s, l, Math.random(), kind);
  for (let i = 0; i < 240 * k; i++) {            // mist blown back off the crest by the offshore wind
    const s = mix(1.3, -T - 4, Math.random() ** .8), p = point(s, rnd(7, 5));
    put([p[0], p[1], p[2]], [rnd(2, -1), rnd(3.4, 1.2), -rnd(8, 3.5)], H * rnd(.26, .12), rnd(3.6, 1.8), 0);
  }
  for (let i = 0; i < 1250 * k; i++) {            // edge of the lip and the splash where it lands
    const low = Math.random() < .62, s = low ? rnd(.05, -T - 1.5) : rnd(.5, -T), p = point(s, low ? 7 : rnd(7.1, 6));
    if (low) put([p[0], .02, p[2] + rnd(.12, -.05)], [rnd(3, -3), rnd(7.5, 2.5) * Math.sqrt(H / 9), rnd(5, -.5)], H * rnd(.15, .05), rnd(1.6, .7), 1);
    else put([p[0], p[1], p[2]], [rnd(1.5, -1.5), rnd(1.6, -.5), rnd(1.5, -3)], H * rnd(.075, .025), rnd(1.1, .5), 1);
  }
  for (let i = 0; i < 560 * k; i++) {            // boiling white water behind
    const s = -T - .4 - Math.random() ** 1.4 * 13, p = point(s, rnd(9, 4.5));
    put([p[0], p[1], p[2] + rnd(.5, -.1)], [rnd(2, -2), rnd(4.5, .8), rnd(4, -1)], H * rnd(.26, .09), rnd(1.9, .8), 2);
  }
  for (let i = 0; i < 170 * k; i++) {            // clouds of spray thrown up by the landing lip
    const s = -.2 - Math.random() ** 1.2 * (T + 5), p = point(s, 7);
    put([p[0], .03, p[2] + rnd(.35, 0)], [rnd(2, -2), rnd(5.2, 1.8) * Math.sqrt(H / 9), rnd(3.5, -.5)], H * rnd(.24, .11), rnd(2.4, 1.1), 0);
  }
  if (parts) { gl.deleteVertexArray(parts.v); gl.deleteBuffer(parts.b); }
  parts = vao(new Float32Array(a), [3, 3, 4]); parts.n = a.length / 10;
}
let board = null;
function buildBoard() {
  const NL = 30, NC = 10, D = [], idx = [], LEN = 2.05, v = (u, w, top) => {
    const x = (u - .5) * LEN, wd = .262 * Math.pow(Math.sin(Math.PI * Math.pow(u, .82)), .62) * (u < .1 ? mix(.55, 1, u / .1) : 1);
    const rock = .16 * Math.max(u - .5, 0) ** 2.2 * 4 + .05 * Math.max(.45 - u, 0) ** 2 * 4;
    const th = .034 * Math.pow(Math.max(1 - w * w, 0), .5) * Math.pow(Math.sin(Math.PI * clamp(u, .02, .98)), .45);
    return [x, rock + (top ? th : -th * .8) + .02, w * wd];
  };
  for (const top of [1, 0]) {
    const base = D.length / 9;
    for (let i = 0; i <= NL; i++) for (let j = 0; j <= NC; j++) {
      const u = clamp(i / NL, .003, .997), w = j / NC * 2 - 1, p = v(u, w, top);
      const a = v(Math.min(u + .01, .999), w, top), b = v(Math.max(u - .01, .001), w, top), c = v(u, Math.min(w + .06, 1), top), d = v(u, Math.max(w - .06, -1), top);
      let n = norm(cross(sub(c, d), sub(a, b))); if (top ? n[1] < 0 : n[1] > 0) n = n.map(q => -q);
      let col = [.80, .80, .77];
      if (top) { if (u < .2 && Math.abs(w) < .8) col = [.03, .03, .035]; else if (Math.abs(w) > .74) col = [.75, .09, .04]; else if (u > .74 && u < .79) col = [.75, .09, .04]; }
      else if (u > .62) col = [.75, .09, .04];
      D.push(...p, ...n, ...col);
    }
    for (let i = 0; i < NL; i++) for (let j = 0; j < NC; j++) { const a = base + i * (NC + 1) + j, b = a + NC + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  board = vao(new Float32Array(D), [3, 3, 3]); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW); board.n = idx.length;
}
const RING = 700; let ring = null, ringAt = 0;
const TR = 90, trail = []; let trailBuf = null;
function spray(p, v, size, life, kind = 1) {
  const o = new Float32Array([...p, ...v, size, life, clock, kind]);
  gl.bindBuffer(gl.ARRAY_BUFFER, ring.b); gl.bufferSubData(gl.ARRAY_BUFFER, ringAt * 40, o); ringAt = (ringAt + 1) % RING;
}

/* ---------- photographs ---------- */
const T = {}, loaded = {};
const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Could not load ' + src.slice(0, 60))); i.src = src; });
const loadImg = src => loaded[src] || (loaded[src] = fetch(src).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => image(URL.createObjectURL(b))).catch(() => image(src)));
async function useLevel(id) {
  levelId = id; L = LEVELS[id];
  const [a, b] = await Promise.all([loadImg(L.sky), loadImg(L.land)]);
  if (L.tex) { T.sky = L.tex[0]; T.land = L.tex[1]; }
  else {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; c.getContext('2d').drawImage(a, 0, 0, 1024, 256);
    T.sky = tex(0, 0, c, { s: gl.MIRRORED_REPEAT, t: gl.CLAMP_TO_EDGE });
    const e = document.createElement('canvas'); e.width = 2048; e.height = 256; e.getContext('2d').drawImage(b, 0, 0, 2048, 256);
    T.land = tex(0, 0, e, { s: gl.CLAMP_TO_EDGE, t: gl.CLAMP_TO_EDGE });
    L.tex = [T.sky, T.land];
  }
  buildWave(); resetRide();
}

/* ---------- rider: state and physics ---------- */
let clock = 0, xb = 0, Vp = 9, state = 'menu', stateT = 0;
const R = {}, inp = { a: 0, b: 0 };      // a: along the wave (+ away from the lip), b: up the face
let score = 0, combo = 1, comboT = 0, stats = {};
function resetRide() {
  Object.assign(R, { s: 1.7, t: 8.4, phi: -.75, w: 0, V: 8.5, h: 0, vh: 0, spin: 0, spinV: 0, air: false, tubeT: 0, inTube: false, lean: 0, crouch: .5, ride: 0,
    turnA: 0, turnT: 0, slow: 0, fall: 0, pose: 0, depth: 0, P: [0, 0, 0], look: .3 });
  score = 0; combo = 1; comboT = 0; stats = { tube: 0, bestTube: 0, turns: 0, airs: 0, top: 0 }; trail.length = 0; Vp = L.peel;
  if (state === 'menu') Object.assign(R, { s: .6, t: 12.1, phi: .1, V: 12 });      // the demo rider is already on a clean line
  placeRider();
}
function placeRider() {
  const F = surf(R.s, R.t), c = Math.cos(R.phi + R.spin), s = Math.sin(R.phi + R.spin);
  let f = norm([F.X[0] * c + F.U[0] * s, F.X[1] * c + F.U[1] * s, F.X[2] * c + F.U[2] * s]), n = F.N;
  // bank into the turn; in the air the board levels out
  const up = R.air ? norm(lerp3(n, [0, 1, .15], .55)) : n; f = norm(sub(f, up.map(q => q * dot(f, up))));
  let z = cross(f, up); const bk = R.lean; const u2 = norm(add(up.map(q => q * Math.cos(bk)), z, Math.sin(bk))); z = cross(f, u2);
  R.M = [...f, ...u2, ...z]; R.F = F; R.fwd = f; R.up = u2;
  R.P = add(add(F.P, n, .05), R.air ? [0, 1, .25] : n, R.h);
}
function award(key, pts, extra = '') {
  combo = comboT > 0 ? Math.min(combo + .5, 5) : 1; comboT = 5;
  const v = Math.round(pts * combo / 10) * 10; score += v; popup(tr(key) + extra, v);
}
function wipe(why) { if (state !== 'ride') return; state = 'wipe'; stateT = 0; R.why = why; R.fall = 0; endTube(false); sfx('crash'); shake = 1; msg(tr(why), 'bad'); }
function endTube(made) {
  if (R.inTube && R.tubeT > .7) { if (made) award('tube', 200 + Math.min(R.tubeT, 12) * 260, ' ' + R.tubeT.toFixed(1) + ' s'); stats.bestTube = Math.max(stats.bestTube, made ? R.tubeT : 0); }
  R.inTube = false; R.tubeT = 0;
}
let shake = 0; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
function stepRide(dt) {
  R.ride += dt; const H = L.H, ph = phase(R.s), F = R.F, slope = clamp(F.U[1], 0, 1);
  const k = R.ride / L.time;
  Vp = L.peel * (.94 + .16 * k + .13 * Math.sin(R.ride * .42 + 1.2) + (.07 + .12 * k) * Math.sin(R.ride * 1.13));   // the lip runs faster and less evenly as the ride goes on
  const pump = inp.a > .4, stall = inp.a < -.4 && Math.abs(inp.b) < .4;
  R.crouch = mix(R.crouch, stall ? .35 : pump ? .95 : R.inTube ? .85 : .5 + Math.abs(R.w) * .12, 1 - Math.exp(-dt * 6));
  if (R.air) {
    R.vh -= 9.8 * dt; R.h += R.vh * dt; const push = inp.a || inp.b * .8, near = Math.round(R.spin / 6.2832) * 6.2832; const land = R.vh < 0 && R.h < 1.5;   // coming down, the rider spots the landing
    R.spinV = mix(R.spinV, push && !land ? push * 6.4 : clamp((near - R.spin) * 7, -7, 7), 1 - Math.exp(-dt * (land ? 12 : 7))); R.spin += R.spinV * dt; R.airT += dt;
    R.s += (R.V * .86 - Vp) / H * dt; R.t = mix(R.t, 9.3, 1 - Math.exp(-dt * 1.5)); R.phi = mix(R.phi, -.55, 1 - Math.exp(-dt * 2)); R.lean = mix(R.lean, 0, dt * 3);
    if (R.h <= 0 && R.vh < 0) {
      const turns = Math.round(R.spin / (2 * Math.PI)), off = Math.abs(R.spin - turns * 2 * Math.PI);
      R.h = 0; R.air = false; R.t = Math.max(R.t, 8.6);
      if (off > 1.5) { wipe('landing'); return; }
      R.spin = 0; stats.airs++; R.V = Math.max(R.V, 10); shake = .35; sfx('splash'); burst(22, 5);
      award(turns ? 'spin' : 'air', 350 + R.airT * 420 + Math.abs(turns) * 700, turns ? ' ' + Math.abs(turns) * 360 + '°' : '');
    }
  } else {
    const V = R.V, grip = clamp(V / 11, .45, 1.15);
    const carve = Math.abs(inp.b) > .3, aim = carve ? Math.atan2(inp.b, inp.a * .9 + .45) : clamp((R.t - 12) * .17, -.34, .3);  // no input: the board holds its line
    const want = carve ? clamp((aim - R.phi) * 3.4, -2.9 * grip, 2.9 * grip) : clamp((aim - R.phi) * 1.9, -1.3, 1.3);
    R.w = mix(R.w, want, 1 - Math.exp(-dt * 7)); R.phi += R.w * dt;
    R.phi = clamp(R.phi, -2.5, 2.5);
    const push = 7.4 * ss(.03, .5, slope) * (1 - .62 * ss(2.4, 8, R.s)) + .7;
    let acc = -9.8 * slope * Math.sin(R.phi) * .82 + push - .034 * V * V - Math.abs(R.w) * V * .085;
    if (stall) acc -= 7.5; if (pump) acc += 2.9 * ss(.02, .3, slope);
    R.V = clamp(V + acc * dt, 0, 25); stats.top = Math.max(stats.top, R.V);
    R.s += (R.V * Math.cos(R.phi) - Vp) / H * dt;
    const climb = R.V * Math.sin(R.phi) + 1.1 * slope - Math.max(7 - R.V, 0) * .7 * slope;
    R.t = clamp(R.t - climb / F.k * dt, R.ride < 2.6 ? 7.7 : 5, 16.4);
    R.lean = mix(R.lean, -clamp(R.w * .30, -.75, .75), 1 - Math.exp(-dt * 8));
    // turns: measured as one continuous carve
    if (Math.abs(R.w) > .7 && Math.sign(R.w) === Math.sign(R.turnA || R.w)) { R.turnA += R.w * dt; R.turnT += dt; }
    else { if (Math.abs(R.turnA) > 1.05 && R.V > 7) turnDone(); R.turnA = 0; R.turnT = 0; }
    if (Math.abs(R.w) > .55 && R.V > 6) railSpray(dt);
    // the tube
    const roof = ph > 2.5 && R.t > 10.2 && R.t < 14.9 && R.s < -.05;
    if (roof) {
      if (!R.inTube) { R.inTube = true; R.tubeT = 0; sfx('tube'); }
      R.tubeT += dt; stats.tube += dt; R.depth = clamp(-R.s / L.tube, 0, 1); score += dt * (60 + 240 * R.depth) * combo; comboT = Math.max(comboT, 2);
    } else if (R.inTube) endTube(true);
    // ways to lose the wave
    if (R.ride > 1.2) {
      if (R.t < 7.4) {
        if (R.phi > .35 && R.V > 7.5 && ph < 2.4) { R.air = true; R.h = .05; R.vh = clamp(R.V * Math.sin(Math.max(R.phi, .6)) * .62, 4, 9.5); R.spin = 0; R.spinV = 0; R.airT = 0; burst(26, 6); sfx('splash'); }
        else if (ph > 1.9) return wipe('lip');
        else if (R.t < 6.2) return finish('kick');
      }
      if (ph > 2.5 && R.t < 9.9) return wipe('lip');
      if (ph > 2.5 && R.t > 14.95) return wipe('hit');
      if (R.s < -L.tube - .15) return wipe('foam');
      if (R.V < 3.2 && slope < .2) { R.slow += dt; if (R.slow > 1.3) return finish('bog'); } else R.slow = 0;
    }
    score += dt * 12 * ss(4, .6, R.s) * combo;
  }
  R.s = Math.min(R.s, 11);
  comboT -= dt; if (comboT <= 0) combo = 1;
  if (R.ride >= L.time && !R.air && !R.inTube) return finish('made');
}
function turnDone() {
  const a = Math.abs(R.turnA), high = R.t < 9.6, low = R.t > 12.8, upw = R.turnA > 0; stats.turns++;
  const base = R.V * a * 9;
  if (!upw && high) award('snap', base * 2.1); else if (upw && low) award('bottom', base * 1.15); else if (!upw && R.phi < -1.4) award('cut', base * 1.8); else award('carve', base);
}
function burst(n, sp) { for (let i = 0; i < n; i++) spray(add(R.P, [rnd(.5, -.5), .1, rnd(.4, -.4)]), [R.V * .6 + rnd(sp, -sp) * .6, rnd(sp, 1), rnd(sp, -sp) * .7], rnd(.7, .2), rnd(1.1, .5), 1.3); }
let sprayAcc = 0;
function railSpray(dt) {
  const pw = Math.abs(R.w) * R.V; sprayAcc += dt * pw * (small ? 5 : 10);
  const f = R.fwd, F = R.F, side = R.w > 0 ? -1 : 1;    // thrown to the outside of the turn
  while (sprayAcc > 1) { sprayAcc--;
    const o = add(add(R.P, f, rnd(-.2, -.95)), F.U, side * .2), k = rnd(1, .35) * pw * .34;
    spray(o, add(add(f.map(q => q * R.V * .55), F.U, side * k), F.N, k * rnd(.75, .3) + 1.2), rnd(.55, .14), rnd(.95, .4), 1.3); }
}
function finish(why) { if (state !== 'ride') return; endTube(true); state = 'done'; stateT = 0; R.why = why; if (why === 'made') { award('made', 800); } msg(tr(why), why === 'bog' ? 'bad' : 'good'); }

function stepTrail(dt) {
  for (const p of trail) { p.s -= Vp * dt / L.H; p.age += dt; const a = pos(p.s, p.t - .05), b = pos(p.s, p.t + .05); p.t -= 2.4 * dt / (len(sub(a, b)) / .1); if (p.t < 7.2 || p.s < -L.tube - 1) p.dead = 1; }
  while (trail.length && (trail[0].age > 3.6 || trail[0].dead)) trail.shift();
  if ((state === 'ride' || state === 'done' || state === 'menu') && !R.air && (!trail.length || trail[trail.length - 1].age > .045)) { trail.push({ s: R.s - .35 / L.H * Math.cos(R.phi), t: R.t + .0, age: 0, w: .16 + Math.min(Math.abs(R.w) * .09, .3), dead: 0 }); if (trail.length > TR) trail.shift(); }
}

/* ---------- body pose: two-bone limbs over a surf stance ---------- */
function limb(a, b, l1, l2, pole) {
  let d = sub(b, a), D = len(d); const m = l1 + l2 - .01; if (D > m) { b = add(a, d, m / D); d = sub(b, a); D = m; }
  const n = norm(d), x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(l1 * l1 - x * x, .0004));
  return [add(add(a, n, x), norm(sub(pole, n.map(q => q * dot(pole, n)))), h), b];
}
const J = new Float32Array(22 * 4);
function pose() {
  const c = R.crouch, a = R.air ? 1 : 0, wob = Math.sin(clock * 5.1) * .02 + Math.sin(clock * 3.3) * .015, tw = clamp(R.w * .12, -.3, .3), tube = R.inTube ? 1 : 0;
  const fF = [.40, .085, .0], fR = [-.44, .085, .02];
  const hip = [-.08 + tw * .15, .84 - c * .36 - a * .1, .13 + c * .07 + wob];
  const dir = norm([.20 + c * .16, 1 - c * .30, -.34 - c * .26 - tw * .2]), chest = add(hip, dir, .43), belly = add(hip, dir, .2);
  const ax = norm([.86, .10 + tw * .6, -.42 - tw * .8]), sF = add(add(chest, ax, .185), [0, .045, 0]), sR = add(add(chest, ax, -.185), [0, .03, 0]);
  const neck = add(chest, dir, .13), head = add(neck, norm([.40, .85, -.12]), .125), crown = add(head, norm([.15, 1, -.02]), .055);
  const hF = add(sF, norm(tube ? [.8, -.25, -.45] : [.75, .10 + wob * 3 - tw * .5 + a * .3, -.55]), .50 - c * .04);
  const hR = add(sR, norm(tube ? [-.2, -.1, -.95] : a ? [-.5, -.5, .5] : [-.72, .22 - wob * 4 + tw * .9, .32]), .47);
  const [eF, HF] = limb(sF, hF, .29, .26, [0, -.6, .5]), [eR, HR] = limb(sR, hR, .29, .26, [-.2, -.7, .4]);
  const iF = add(hip, [.085, -.02, -.02]), iR = add(hip, [-.085, -.02, 0]);
  const [kF, aF] = limb(iF, fF, .43, .43, [.55, .25, -.9]), [kR, aR] = limb(iR, fR, .43, .43, [.30, .1, -.9]);
  const set = (i, p, r) => { J[i * 4] = p[0]; J[i * 4 + 1] = p[1]; J[i * 4 + 2] = p[2]; J[i * 4 + 3] = r; };
  set(0, hip, .128); set(1, belly, .116); set(2, chest, .148); set(3, neck, .056); set(4, head, .092); set(5, crown, .096);
  set(6, sF, .076); set(7, eF, .047); set(8, HF, .033); set(9, sR, .076); set(10, eR, .047); set(11, HR, .033);
  set(12, iF, .102); set(13, kF, .062); set(14, aF, .040); set(15, add(aF, [.05, -.035, -.17]), .030); set(16, iR, .102); set(17, kR, .062); set(18, aR, .040); set(19, add(aR, [-.02, -.035, -.17]), .030);
  set(20, add(HF, norm(add(sub(HF, eF), [.05, .02, .03])), .085), .030); set(21, add(HR, norm(add(sub(HR, eR), [-.05, .03, .02])), .085), .030);
}

/* ---------- camera ---------- */
const cam = { e: [-9, 5, 8], a: [0, 3, 0], fov: 1, mode: 0 };
function camera(dt, snap) {
  const H = L.H, P0 = R.P, k = snap ? 1 : 1 - Math.exp(-dt * 5.5); let e, a;
  const wide = innerWidth / innerHeight;
  if (state === 'menu') { const w = clock * .11, lift = wide < 1 ? .30 : .12; e = [H * (3.0 + .5 * Math.sin(w)), H * (.40 + .08 * Math.sin(w * 1.7)), H * (2.7 + .3 * Math.cos(w))]; a = [-H * .45, H * lift, H * .35]; }
  else if (state === 'wipe') { e = add(P0, [H * .85 + 3, H * .40, H * 1.0 + 3]); a = add(P0, [-H * .1, H * .10, 0]); }
  else {
    const deep = R.air ? 0 : ss(.75, -.25, R.s) * ss(10, 11, R.t);         // slide to the mouth of the tube when the rider is inside
    e = add(P0, [H * .66 + 4.2, H * .11 + 1.5, H * .46 + 4.2]); a = add(P0, [-H * .24, .5 + H * .09, -H * .05]);
    e = lerp3(e, [Math.max(P0[0] + 6.5, H * .62 + 1.5), H * .20 + .8, H * .86], deep); a = lerp3(a, add(P0, [-1, H * .10, H * .06]), deep);
  }
  e[1] = Math.max(e[1], 1.1);
  cam.e = lerp3(cam.e, e, k); cam.a = lerp3(cam.a, a, snap ? 1 : 1 - Math.exp(-dt * 7));
  const far = len(sub(P0, cam.e)), base = state === 'menu' ? .82 : clamp(.96 - (far - 11) * .021, .50, .98);
  cam.fov = mix(cam.fov, wide < 1 ? Math.min(base + .30, 1.4) : base, snap ? 1 : dt * 3);
  shake = calm ? 0 : Math.max(0, shake - dt * 1.6);
}

/* ---------- drawing ---------- */
let scale = 1, slowN = 0, fastN = 0;
function resize() {
  const d = Math.min(devicePixelRatio || 1, small ? 1.6 : 1.75) * scale, w = Math.max(2, Math.round(innerWidth * d)), h = Math.max(2, Math.round(innerHeight * d));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}
function common(p, VP, tanY) {
  const u = p.u, g = (n, v) => u[n] && gl.uniform1f(u[n], v), g3 = (n, v) => u[n] && gl.uniform3fv(u[n], v); gl.useProgram(p.p);
  g('uT', clock); g('uH', L.H); g('uXb', xb); g('uVp', Vp); g('uFlow', 4.6); g('uMir', L.mirror ? -1 : 1); g('uExp', L.exp); g('uElTop', L.elTop); g('uSkyRep', L.skyRep); g('uSkyGain', L.skyGain);
  g3('uCam', cam.e2); g3('uSun', L.sun); g3('uSunC', L.sunC); g3('uDeep', L.deep); g3('uScat', L.scat); g3('uHaze', L.haze); g3('uZen', L.zen);
  if (u.uLand) gl.uniform4f(u.uLand, -1.72, L.landAz, L.landEl, levelId === 'jaws' ? .10 : .20);
  [['uNoise', T.noise], ['uFoam', T.foam], ['uSky', T.sky], ['uLandT', T.land]].forEach(([n, t], i) => { if (u[n]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i); } });
  if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, VP);
}
function draw() {
  resize(); const w = canvas.width, h = canvas.height, asp = w / h, tY = Math.tan(cam.fov / 2), tX = tY * asp;
  const sh = shake * .35, e = add(cam.e, [Math.sin(clock * 41) * sh, Math.sin(clock * 53) * sh, 0]); cam.e2 = e;
  const f = norm(sub(cam.a, e)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), n = .25, fr = 7000, m = L.mirror ? -1 : 1;
  const V = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, e), -dot(u, e), dot(f, e), 1]);
  const Pm = new Float32Array([m / tX, 0, 0, 0, 0, 1 / tY, 0, 0, 0, 0, -(fr + n) / (fr - n), -1, 0, 0, -2 * fr * n / (fr - n), 0]), VP = mul(Pm, V);
  gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
  gl.depthMask(false); common(P.sky, VP); gl.uniform3fv(P.sky.u.uF, f); gl.uniform3fv(P.sky.u.uR, r); gl.uniform3fv(P.sky.u.uU, u); gl.uniform2f(P.sky.u.uTan, tX, tY); gl.bindVertexArray(T.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
  const seen = state !== 'wipe' || R.fall < .9;
  for (const p of [P.flat, P.water]) { common(p, VP); gl.uniform4f(p.u.uRider, R.P[0], R.P[1] + .6, R.P[2], seen ? 1 : 0); gl.uniform1f(p.u.uLace, L.lace); gl.uniform1f(p.u.uLite, small ? 1 : 0);
    if (p === P.flat) { gl.bindVertexArray(T.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } else { gl.bindVertexArray(wave.v); gl.drawElements(gl.TRIANGLES, wave.n, gl.UNSIGNED_INT, 0); } }
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  if (trail.length > 2) {
    const D = new Float32Array(trail.length * 14); let q = 0, dl = 0;
    trail.forEach((p, i) => { const F = surf(p.s, p.t), a = i < trail.length - 1 ? trail[i + 1] : trail[i - 1], A = pos(a.s, a.t); let d = sub(A, F.P); if (i === trail.length - 1) d = d.map(z => -z); dl += len(d);
      const sd = norm(cross(norm(d), F.N)), wd = p.w + Math.min(p.age * .55, 1.5), al = (1 - p.age / 3.6) * Math.min(i / 6, 1);
      for (const s of [-1, 1]) { const c = add(add(F.P, sd, s * wd), F.N, .06); D.set([...c, s, xb + p.s * L.H + p.age * 0, 1 - p.age / 3.6, al], q); q += 7; } });
    common(P.trail, VP); gl.depthMask(false); gl.bindVertexArray(trailBuf.v); gl.bindBuffer(gl.ARRAY_BUFFER, trailBuf.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D); gl.drawArrays(gl.TRIANGLE_STRIP, 0, trail.length * 2); gl.depthMask(true);
  }
  if (seen) {
    gl.disable(gl.BLEND); common(P.board, VP); gl.uniform3fv(P.board.u.uO, R.P); gl.uniformMatrix3fv(P.board.u.uM, false, R.M); gl.bindVertexArray(board.v); gl.drawElements(gl.TRIANGLES, board.n, gl.UNSIGNED_SHORT, 0);
    pose(); gl.enable(gl.BLEND); common(P.body, VP); gl.uniform3fv(P.body.u.uO, R.P); gl.uniformMatrix3fv(P.body.u.uM, false, R.M); gl.uniform4fv(P.body.u.uJ, J);
    gl.uniform3f(P.body.u.uC, 0, .82, -.12); gl.uniform3f(P.body.u.uE, 1.02, .95, .85); gl.uniform1f(P.body.u.uPix, 2 * tY / h); gl.bindVertexArray(T.empty); gl.enable(gl.CULL_FACE); gl.cullFace(L.mirror ? gl.BACK : gl.FRONT); gl.drawArrays(gl.TRIANGLES, 0, 36); gl.disable(gl.CULL_FACE);
  }
  gl.enable(gl.BLEND); gl.depthMask(false); common(P.part, VP); gl.uniform1f(P.part.u.uPS, h / tY / 2 * 2); gl.uniform1f(P.part.u.uDyn, 0); gl.bindVertexArray(parts.v); gl.drawArrays(gl.POINTS, 0, parts.n);
  gl.uniform1f(P.part.u.uDyn, 1); gl.bindVertexArray(ring.v); gl.drawArrays(gl.POINTS, 0, RING); gl.depthMask(true); gl.bindVertexArray(null);
}

/* ---------- one tick of the game ---------- */
function step(dt) {
  clock += dt; stateT += dt; xb += Vp * dt; readInput();
  if (state === 'menu') { auto(); R.ride = 2; simpleRide(dt); }
  else if (state === 'ride') stepRide(dt);
  else if (state === 'done') { R.phi = mix(R.phi, .1, dt); R.lean = mix(R.lean, 0, dt * 4); R.w = 0; R.t = mix(R.t, R.why === 'bog' ? 14.6 : 11.5, dt); R.s = Math.min(R.s + dt * .55, 11); R.V = mix(R.V, 8, dt); }
  else if (state === 'wipe') { R.fall += dt; R.t = Math.min(R.t + dt * 3.2, 14.4); R.s -= dt * .75; R.spin += dt * 7; R.lean += dt * 5; R.h = Math.max(0, R.h * .96); if (Math.random() < dt * 60) burst(2, 6); }
  placeRider(); stepTrail(dt); camera(dt); sound(); hud();
  if ((state === 'wipe' && stateT > 2.3) || (state === 'done' && stateT > 2.6)) results();
}
function simpleRide(dt) {               // the demo rider behind the menu keeps a clean line
  R.s = mix(R.s, .55 + .35 * Math.sin(clock * .5), dt); R.t = mix(R.t, 12 + .9 * Math.sin(clock * .9), dt * 1.4); R.phi = .30 * Math.cos(clock * .9 + 2.6); R.w = 0; R.lean = -.25 * Math.sin(clock * .9 + 2.6); R.V = 12; R.crouch = .6; Vp = L.peel; R.inTube = false; R.h = 0; R.air = false; R.spin = 0;
}
function auto() {}

/* ---------- input: keys, touch stick, buttons ---------- */
const keys = {}, touch = { id: null, x0: 0, y0: 0, x: 0, y: 0 };
function readInput() {
  let x = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0), y = (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0);
  if (touch.id !== null) { x = clamp((touch.x - touch.x0) / 44, -1, 1); y = clamp((touch.y0 - touch.y) / 44, -1, 1); }
  inp.a = L.mirror ? -x : x; inp.b = y;     // the ride goes right at Teahupoo and left at Jaws
}
addEventListener('keydown', e => {
  if (e.code === 'Escape' || e.code === 'KeyP') { togglePause(); return; }
  if (/Arrow|Space/.test(e.code) && (state === 'ride' || state === 'wipe' || state === 'done')) e.preventDefault(); keys[e.code] = 1;
});
addEventListener('keyup', e => { keys[e.code] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; if (state === 'ride' && !paused && !window.__test) togglePause(); });
const pad = $('pad');
pad.addEventListener('pointerdown', e => { if (touch.id !== null) return; touch.id = e.pointerId; touch.x0 = touch.x = e.clientX; touch.y0 = touch.y = e.clientY; try { pad.setPointerCapture(e.pointerId); } catch (_) {} const s = $('stick'); s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.classList.add('on'); });
pad.addEventListener('pointermove', e => { if (e.pointerId !== touch.id) return; touch.x = e.clientX; touch.y = e.clientY; $('knob').style.transform = `translate(${clamp(touch.x - touch.x0, -44, 44)}px,${clamp(touch.y - touch.y0, -44, 44)}px)`; });
for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, e => { if (e.pointerId === touch.id) { touch.id = null; $('stick').classList.remove('on'); $('knob').style.transform = ''; } });
addEventListener('contextmenu', e => { if (state !== 'menu') e.preventDefault(); });

/* ---------- sound: everything is synthesised ---------- */
let AC = null, S = null, muted = false;
function startSound() {
  if (AC) { AC.resume && AC.resume().catch(() => {}); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)(); const n = AC.sampleRate * 3, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); let br = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; br = (br + .03 * w) / 1.03; d[i] = br * 2.6 + w * .22; }
    const out = AC.createGain(); out.gain.value = .8; out.connect(AC.destination); S = { out };
    for (const [k, type, f, q] of [['rumble', 'lowpass', 160, .6], ['roar', 'bandpass', 480, .5], ['hiss', 'highpass', 2600, .4]]) {
      const s = AC.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = k === 'rumble' ? .7 : 1; const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = AC.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(out); s.start(0, Math.random() * 2); S[k] = { g: g.gain, f: fl.frequency };
    }
    S.buf = b;
  } catch (_) { AC = null; }
}
function sound() {
  if (!AC || !S) return; const t = AC.currentTime, near = ss(5, -1, R.s), on = state === 'ride' || state === 'wipe' || state === 'done', z = (p, v) => p.setTargetAtTime(v, t, .12);
  z(S.out.gain, muted || paused ? 0 : .8); z(S.rumble.g, .55 + .5 * near); z(S.roar.g, (on ? .16 : .12) + .30 * near); z(S.roar.f, R.inTube ? 300 : 480 + 90 * Math.sin(clock * .7));
  z(S.hiss.g, on && !R.air ? clamp(R.V / 20, 0, 1) * .05 + Math.min(Math.abs(R.w), 3) * .045 : .012); z(S.hiss.f, R.inTube ? 1500 : 2600);
}
function sfx(k) {
  if (!AC || !S || muted) return; const t = AC.currentTime, s = AC.createBufferSource(), g = AC.createGain(), f = AC.createBiquadFilter(); s.buffer = S.buf; f.type = 'lowpass';
  const [v, d, a, b] = { splash: [.5, .5, 3800, 700], crash: [1.3, 2.4, 2600, 120], tube: [.5, 1.1, 260, 900] }[k]; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(f).connect(g).connect(S.out); s.start(t, Math.random()); s.stop(t + d);
}

/* ---------- words ---------- */
const TXT = {
  en: { play: 'Paddle out', sub: 'Two of the heaviest waves on Earth. One board.', jaws: 'Peʻahi, Maui, Hawaii', tea: 'Teahupoʻo, Tahiti', jd: 'A 13-metre wall of wind and speed. Long, fast, open face.', td: 'Shorter and thicker. A round tube over shallow reef.', best: 'Best', how: 'How to ride',
    h1: 'Push up to climb the wave, down to drop.', h2: 'Push ahead for speed. Hold back and the tube will catch you.', h3: 'Hit the lip fast to fly, then push to spin.', keysT: 'Keys: arrows or WASD, P to pause', touchT: 'Touch: drag your thumb where you want to go',
    kmh: 'km/h', again: 'Ride again', menu: 'Choose wave', resume: 'Keep riding', paused: 'Paused', credits: 'Photo credits', close: 'Close', sound: 'Sound', full: 'Full screen', newbest: 'New best',
    tube: 'Tube', spin: 'Air', air: 'Air', snap: 'Off the lip', bottom: 'Bottom turn', cut: 'Cutback', carve: 'Carve', made: 'You made the wave', lip: 'Over the falls', hit: 'The lip landed on you', foam: 'Swallowed by the tube', landing: 'Bad landing', kick: 'Kicked out over the back', bog: 'You lost the wave',
    rTube: 'Longest tube', rTurns: 'Turns', rAirs: 'Airs', rTop: 'Top speed', go: 'Drop in!', hint: 'Ahead is %   Up climbs, down drops. Hold back for the tube.', load: 'Loading the ocean', nogl: 'This browser cannot run WebGL 2, which the game needs. Try the latest Chrome, Edge, Firefox or Safari.' },
  es: { play: 'Entrar al agua', sub: 'Dos de las olas más pesadas del planeta. Una tabla.', jaws: 'Peʻahi, Maui, Hawái', tea: 'Teahupoʻo, Tahití', jd: 'Una pared de 13 metros con viento y velocidad. Larga, rápida y abierta.', td: 'Más corta y más gruesa. Un tubo redondo sobre arrecife bajo.', best: 'Récord', how: 'Cómo surfear',
    h1: 'Empuja arriba para subir la ola y abajo para bajar.', h2: 'Empuja adelante para ganar velocidad. Aguanta atrás y el tubo te alcanza.', h3: 'Pega al labio con velocidad para volar y empuja para girar.', keysT: 'Teclas: flechas o WASD, P para pausa', touchT: 'Táctil: arrastra el pulgar hacia donde quieres ir',
    kmh: 'km/h', again: 'Otra ola', menu: 'Elegir ola', resume: 'Seguir', paused: 'Pausa', credits: 'Créditos de fotos', close: 'Cerrar', sound: 'Sonido', full: 'Pantalla completa', newbest: 'Nuevo récord',
    tube: 'Tubo', spin: 'Aéreo', air: 'Aéreo', snap: 'Golpe al labio', bottom: 'Giro de fondo', cut: 'Cutback', carve: 'Giro', made: 'Completaste la ola', lip: 'Te fuiste con el labio', hit: 'Te cayó el labio encima', foam: 'Te tragó el tubo', landing: 'Mal aterrizaje', kick: 'Saliste por detrás', bog: 'Perdiste la ola',
    rTube: 'Tubo más largo', rTurns: 'Giros', rAirs: 'Aéreos', rTop: 'Velocidad máxima', go: '¡Dale!', hint: 'Adelante es %   Arriba sube, abajo baja. Aguanta atrás para el tubo.', load: 'Cargando el océano', nogl: 'Este navegador no puede usar WebGL 2, que el juego necesita. Prueba la última versión de Chrome, Edge, Firefox o Safari.' }
};
const store = { get(k) { try { return localStorage.getItem('heavywater.' + k); } catch (_) { return null; } }, set(k, v) { try { localStorage.setItem('heavywater.' + k, v); } catch (_) {} } };
let lang = store.get('lang') || (/^es/i.test(navigator.language || '') ? 'es' : 'en');
const tr = k => TXT[lang][k] || k;
function words() { document.documentElement.lang = lang; document.querySelectorAll('[data-t]').forEach(e => { e.textContent = tr(e.dataset.t); }); $('lang').textContent = lang === 'en' ? 'Español' : 'English'; bests(); }
function bests() { for (const k of ['jaws', 'teahupoo']) { const b = +store.get('best.' + k) || 0; $('best-' + k).textContent = b ? tr('best') + ' ' + b.toLocaleString(lang) : ''; } }

/* ---------- screens ---------- */
let paused = false, pops = 0;
const show = (id, on) => $(id).classList.toggle('on', on);
function popup(name, v) { const d = document.createElement('div'); d.className = 'pop'; const a = document.createElement('b'), c = document.createElement('span'); a.textContent = name; c.textContent = '+' + v.toLocaleString(lang) + (combo > 1 ? '  ×' + combo : ''); d.append(a, c); const box = $('pops'); box.prepend(d); while (box.children.length > 3) box.lastChild.remove(); setTimeout(() => d.remove(), 1900); }
function msg(t, c) { const m = $('msg'); m.textContent = t; m.className = 'on ' + (c || ''); clearTimeout(msg.t); msg.t = setTimeout(() => { m.className = ''; }, 2100); }
let hudN = 0;
function hud() { if (hudN++ % 4) return; $('score').textContent = Math.round(score / 10) * 10 ? (Math.round(score / 10) * 10).toLocaleString(lang) : '0'; $('speed').textContent = Math.round(R.V * 3.6); $('bar').style.transform = `scaleX(${clamp(R.ride / L.time, 0, 1)})`; $('tubeT').textContent = R.inTube ? tr('tube') + ' ' + R.tubeT.toFixed(1) + ' s' : ''; }
async function start(id) { startSound(); show('menu', false); show('end', false); if (id !== levelId || !wave) await useLevel(id); resetRide(); state = 'ride'; stateT = 0; paused = false; show('hud', true); camera(0, true); msg(tr('go'), 'good'); hint(); canvas.focus && canvas.focus(); }
let rides = 0;
function hint() {                        // the first rides say which way is ahead, since it flips between the two waves
  if (rides++ > 3) return; const h = $('hint'); h.textContent = tr('hint').replace('%', L.mirror ? '←' : '→'); h.classList.add('on'); clearTimeout(hint.t); hint.t = setTimeout(() => h.classList.remove('on'), 6500);
}
function results() {
  const v = Math.round(score / 10) * 10, old = +store.get('best.' + levelId) || 0, nb = v > old; if (nb) store.set('best.' + levelId, v); state = 'over'; show('hud', false); show('end', true);
  $('e-why').textContent = tr(R.why); $('e-score').textContent = v.toLocaleString(lang); $('e-best').textContent = nb ? tr('newbest') : tr('best') + ' ' + old.toLocaleString(lang);
  $('e-tube').textContent = stats.bestTube.toFixed(1) + ' s'; $('e-turns').textContent = stats.turns; $('e-airs').textContent = stats.airs; $('e-top').textContent = Math.round(stats.top * 3.6) + ' km/h'; bests(); $('again').focus();
}
function toMenu() { state = 'menu'; paused = false; show('end', false); show('pause', false); show('hud', false); show('menu', true); resetRide(); camera(0, true); }
function togglePause() { if (state !== 'ride' && !paused) return; paused = !paused; show('pause', paused); sound(); if (paused) $('resume').focus(); }
document.querySelectorAll('[data-level]').forEach(b => b.addEventListener('click', () => start(b.dataset.level)));
$('again').addEventListener('click', () => start(levelId)); $('tomenu').addEventListener('click', toMenu); $('resume').addEventListener('click', togglePause); $('quit').addEventListener('click', toMenu); $('b-pause').addEventListener('click', togglePause);
$('lang').addEventListener('click', () => { lang = lang === 'en' ? 'es' : 'en'; store.set('lang', lang); words(); });
$('mute').addEventListener('click', () => { muted = !muted; $('mute').setAttribute('aria-pressed', String(!muted)); sound(); });
if (document.fullscreenEnabled) { $('full').hidden = false; $('full').addEventListener('click', () => { const f = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); f && f.catch(() => {}); }); }
$('cr-open').addEventListener('click', () => { show('credits', true); $('cr-close').focus(); }); $('cr-close').addEventListener('click', () => show('credits', false));

/* ---------- main loop ---------- */
let last = 0, avg = 16;
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min((t - last) / 1000, .05); last = t; if (paused || !wave || document.hidden) return;
  if (state === 'over') { clock += dt; xb += Vp * dt; camera(dt); } else for (let i = 0, n = dt > .022 ? 2 : 1; i < n; i++) step(dt / n);
  draw(); avg = mix(avg, dt * 1000, .05);     // keep it smooth: lower the resolution on slow devices
  if (avg > 25 && scale > .5) { if (++slowN > 40) { scale = Math.max(.5, scale - .12); slowN = 0; avg = 18; } } else slowN = 0;
}
async function boot() {
  words();
  if (!gl) { $('loading').textContent = tr('nogl'); return; }
  try {
    buildPrograms(); T.empty = gl.createVertexArray(); T.noise = makeNoise(); T.foam = makeFoam(); buildBoard();
    ring = vao(new Float32Array(RING * 10).fill(-99), [3, 3, 4], gl.DYNAMIC_DRAW); trailBuf = vao(new Float32Array(TR * 14 + 28), [3, 4], gl.DYNAMIC_DRAW);
    await useLevel('teahupoo'); camera(0, true); show('loading', false); show('menu', true);
    if (!window.__test) requestAnimationFrame(t => { last = t; frame(t); });
  } catch (e) { $('loading').textContent = String(e.message || e).slice(0, 400); window.__err = String(e.stack || e); }
}
window.HW = { R, inp, touch, cam, keys, step, draw, start, useLevel, camera, resetRide, get state() { return state; }, set state(v) { state = v; }, get score() { return score; }, stats: () => stats, placeRider, get L() { return L; } };
boot();
}
