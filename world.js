import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const PI=Math.PI,TAU=PI*2,V=(x,y,z)=>new T.Vector3(x,y,z);
let sd=7;const rnd=()=>{sd=(sd*1664525+1013904223)>>>0;return sd/4294967296},rr=(a,b)=>a+(b-a)*rnd(),pick=a=>a[rnd()*a.length|0];
// ---- layout: one spiral wall, one street winding between its arms
const R0=90,PITCH=130,END=4.5*PI,WALL=50;
const R=t=>R0+PITCH*t/TAU, RS=t=>R(t)-65, H=t=>t<TAU?30:30-28*(t-TAU)/(END-TAU);
const at=(t,off=0,y=0)=>{const r=RS(t)+off;return V(r*Math.cos(t),H(t)+y,r*Math.sin(t))};
const inward=t=>{const a=at(t),b=at(t-.01);return b.sub(a).normalize()};
// ---- shots
const Q=new URLSearchParams(location.search),shot=Q.get('shot')||'street',A=Q.has('anime'),D=A||Q.has('dark'),key=/face|cast/.test(shot)?'street':shot,ST=/street|night|face|cast/.test(shot);
const S={
 street:{t:3.32*PI,sun:[.25,.62,.75],sunC:0xffe0b0,sunI:4.2,top:0x3f86b5,hor:0xf3d9b4,fog:0xe6d3b8,fd:.0011,ext:130,name:'רחוב הרוכלים',sub:'הטבעת השנייה · בוקר'},
 city:{sun:[-.72,.42,.35],sunC:0xffdba6,sunI:5,top:0x3c84b8,hor:0xf4d6ae,fog:0xe4d2b8,fd:.00021,ext:1050},
 flats:{sun:[-.75,.36,.6],sunC:0xffc890,sunI:4.2,top:0x4a7fa6,hor:0xf7c99a,fog:0xeec7a2,fd:.0011,ext:170,name:'דרך הגאות',sub:'מחוץ לחומה · לפנות ערב'},
 night:{t:2.66*PI,sun:[.35,.6,-.5],sunC:0x86a8e0,sunI:.75,top:0x0a1730,hor:0x2b4563,fog:0x223a52,fd:.0021,ext:130,night:1,name:'סמטת הפנסים',sub:'הטבעת הראשונה · לילה'},
 wall:{sun:[.7,.42,.35],sunC:0xffdcae,sunI:4.2,top:0x3b7fae,hor:0xf4d3aa,fog:0xe7cdae,fd:.0009,ext:190,name:'ראש החומה',sub:'50 מטר מעל העיר · בוקר'}}[key];
if(D)Object.assign(S,{
 street:{sun:[.35,.5,.6],sunC:0xc9b79a,sunI:2.1,top:0x3b464b,hor:0x86837a,fog:0x5f605a,fd:.0019,sub:'הטבעת השנייה · סערה'},
 city:{sunC:0xd0a57a,sunI:2.2,top:0x2a3136,hor:0x7a6a5a,fog:0x5d564e,fd:.00042},
 flats:{sunC:0xd99a6c,sunI:1.9,top:0x363c40,hor:0x8a5f45,fog:0x6d5444,fd:.0017,sub:'מחוץ לחומה · לפני החושך'},
 night:{sunI:.7,top:0x1a2832,hor:0x4c6069,fog:0x2b3a43,fd:.0017,sub:'הטבעת הראשונה · לילה'},
 wall:{sunC:0xc8b496,sunI:1.8,top:0x353f44,hor:0x747066,fog:0x5c5c57,fd:.0014,sub:'50 מטר מעל העיר · סערה'}}[key]);
if(A)Object.assign(S,{
 street:{sun:[.35,.42,.6],sunC:0xffb578,sunI:2.6,top:0x24508c,hor:0xf0a27c,fog:0xc4958c,fd:.0015,sub:'הטבעת השנייה · שעת הגחלים'},
 city:{sunC:0xffb27a,sunI:2.8,top:0x2f4f92,hor:0xf5a77c,fog:0xc79a92,fd:.00032},
 flats:{sunC:0xff9c62,sunI:2.6,top:0x3a3478,hor:0xff9a62,fog:0xc67f70,fd:.0013},
 night:{sunC:0x7fa6ff,sunI:.9,top:0x0d1f52,hor:0x3f6aa0,fog:0x2a4474,fd:.0016},
 wall:{sunC:0xffc48c,sunI:2.6,top:0x23559a,hor:0xf3b58c,fog:0xbf9f98,fd:.0011}}[key]);
const night=!!S.night;const wetU={value:1};let rainObj=null;
const ren=new T.WebGLRenderer({canvas:document.getElementById('c'),antialias:true,preserveDrawingBuffer:true});
ren.setSize(innerWidth,innerHeight,false);ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFSoftShadowMap;
ren.toneMapping=T.ACESFilmicToneMapping;ren.toneMappingExposure=night?(D?1.15:.95):A?1.12:D?1.4:.86;
const scene=new T.Scene();scene.fog=new T.FogExp2(S.fog,S.fd);
const cam=new T.PerspectiveCamera(55,innerWidth/innerHeight,.3,9000);
const sunD=V(...S.sun).normalize();
const N=`float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return n3(p)*.5+n3(p*2.1)*.27+n3(p*4.3)*.15+n3(p*8.7)*.08;}
vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5);}
vec3 vor(vec2 x){vec2 n=floor(x),f=fract(x);float a=8.,b=8.,id=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),o=h2(n+g)*.75;float d=length(g+o-f);if(d<a){b=a;a=d;id=h2(n+g+7.).x;}else if(d<b)b=d;}return vec3(a,b-a,id);}`;
// ---- sky
const sky=new T.Mesh(new T.SphereGeometry(6000,48,32),new T.ShaderMaterial({defines:A?{INK:1}:{},side:T.BackSide,depthWrite:false,fog:false,uniforms:{s:{value:sunD},a:{value:new T.Color(S.top)},b:{value:new T.Color(S.hor)},c:{value:new T.Color(S.sunC)},n:{value:night?1:0},dk:{value:D?1:0},uWet:wetU},
vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:N+`varying vec3 d;uniform vec3 s,a,b,c;uniform float n,dk,uWet;void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 k=mix(b,a,pow(smoothstep(0.,.62,y),.62));float m=max(dot(v,s),0.);
vec2 q=v.xz/(y+.16);float cl=fb(vec3(q*1.15,3.))*.65+fb(vec3(q*3.4,9.))*.35;cl=smoothstep(.47,.74,cl)*smoothstep(.02,.2,y);float sh=fb(vec3(q*1.15+s.xz*.12,3.));
vec3 cc=mix(b*1.12+.06,mix(a,b,.62)*.86,smoothstep(.42,.75,sh));cc+=c*pow(m,6.)*.35;k=mix(k,n>.5?cc*.55:cc,cl*.88);
k+=c*(pow(m,500.)*(n>.5?5.:9.)+pow(m,14.)*.2*(1.-n*.7));
if(n>.5){vec3 g=floor(v*620.);k+=step(.9988,h3(g))*(1.-cl)*smoothstep(.05,.3,y)*.9;}
if(dk>.5){float c1=fb(vec3(q*.8,5.)),c2=fb(vec3(q*2.3+c1*1.8,8.));float dd=smoothstep(.34,.68,c1*.55+c2*.45);
#ifdef INK
float d4=dd*4.;dd=(floor(d4)+smoothstep(.42,.58,fract(d4)))/4.;
#endif
k=mix(b,a,smoothstep(0.,.4,y));k*=mix(1.,mix(.4,1.55,dd),smoothstep(.0,.16,y));k+=c*pow(m,9.)*(n>.5?.12:.3)*(.4+dd);}
#ifdef INK
{k=mix(b,a,pow(smoothstep(0.,.55,y),.75));k+=c*(pow(m,6.)*.22+pow(m,60.)*.35)*(1.-n*.8);
#define CL(P) (fb(vec3((P)*.85,5.))*.72+(1.-abs(fb(vec3((P)*3.1,8.))*2.-1.))*.28)
float C=CL(q),C2=CL(q+s.xz*.11),th=mix(.612,.545,uWet),cv=smoothstep(th,th+.008,C)*smoothstep(.02,.1,y),li=smoothstep(-.002,.004,C-C2),tk=smoothstep(th+.05,th+.058,C);
vec3 shd=mix(a*1.15+vec3(.10,.05,.13)*(1.-n*.8),b*.7,.35),md=mix(b,shd,.45),hi=mix(b,c,.55)*(n>.5?.75:1.18);vec3 cc2=mix(mix(md,shd,tk),mix(hi,md,tk*.55),li);k=mix(k,cc2,cv);
if(n>.5){vec3 g=floor(v*420.);k+=step(.9985,h3(g))*(1.-cv)*smoothstep(.06,.3,y)*(1.-uWet);}
float lm=dot(k,vec3(.3,.55,.15));k=mix(k,vec3(lm)*vec3(.72,.92,1.18),uWet*.72)*mix(1.,.5,uWet);}
#endif
gl_FragColor=vec4(k,1.);}`}));scene.add(sky);
{const pm=new T.PMREMGenerator(ren),es=new T.Scene();es.add(sky.clone());scene.environment=pm.fromScene(es,0,1,9000).texture;scene.environmentIntensity=night?.55:.62;}
const sun=new T.DirectionalLight(S.sunC,S.sunI);sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);sun.shadow.bias=-.0004;sun.shadow.normalBias=S.ext/900;
Object.assign(sun.shadow.camera,{left:-S.ext,right:S.ext,top:S.ext,bottom:-S.ext,near:1,far:2600});scene.add(sun,sun.target);
scene.add(new T.HemisphereLight(night?0x3c5f8c:0xbfd8ea,night?0x2a2320:0xb08a62,(night?.7:.75)*(D?.75:1)));
// ---- material with world-space weathering
function mat(o){const m=new T.MeshStandardMaterial({color:o.color??0xffffff,roughness:o.rough??.9,metalness:o.metal??0,side:o.side??T.FrontSide,emissive:o.em??0,emissiveIntensity:o.ei??1});
const f=(o.scale??.6).toFixed(3),am=((o.amp??.22)*(A?.55:1)).toFixed(3),bu=((o.bump??.25)*(A?.22:1)).toFixed(3);
m.onBeforeCompile=s=>{s.uniforms.uWet=wetU;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wP;varying vec2 gU;varying vec3 wN;')
.replace('#include <project_vertex>',`#include <project_vertex>
vec4 wq=vec4(transformed,1.);vec3 wn=objectNormal;
#ifdef USE_INSTANCING
wq=instanceMatrix*wq;wn=mat3(instanceMatrix)*wn;
#endif
wP=(modelMatrix*wq).xyz;wN=normalize(mat3(modelMatrix)*wn);gU=uv;`);
if(A)s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
{float al=max(dot(diffuseColor.rgb,vec3(.3333)),.002);float x=dot(reflectedLight.directDiffuse,vec3(.3333))*3.14159/al/${(S.sunI*.72).toFixed(3)};float tn=.34*smoothstep(.07,.10,x)+.62*smoothstep(.36,.40,x);if(x>1.3)tn*=1.+.45*smoothstep(1.5,1.6,x)+.6*smoothstep(3.,3.2,x);reflectedLight.directDiffuse*=tn/max(x,.02);reflectedLight.indirectDiffuse*=mix(vec3(.82,.8,1.3),vec3(1.12,1.,.9),clamp(tn,0.,1.));${o.rim?`float rm=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);reflectedLight.directDiffuse+=(diffuseColor.rgb*.6+.1)*vec3(1.,.72,.5)*smoothstep(.66,.7,rm)*smoothstep(-.1,.25,normal.y+normal.x*.6)*${night?'.35':'.7'};`:''}float sp=dot(reflectedLight.directSpecular,vec3(.3333));reflectedLight.directSpecular*=smoothstep(.10,.16,sp)*min(1.,.5/max(sp,.01));}`);
s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uWet;varying vec3 wP;varying vec2 gU;varying vec3 wN;\n'+N)
.replace('#include <color_fragment>',`#include <color_fragment>
float w=fb(wP*${f});diffuseColor.rgb*=1.+${am}*(w-.5)*2.6;`+(o.col||'')+(D&&!o.keep?'{float lg=dot(diffuseColor.rgb,vec3(.3,.5,.2));diffuseColor.rgb=mix(vec3(lg)*vec3(1.,.97,.92),diffuseColor.rgb,'+(A?'.95':'.42')+')*'+(A?'.74':'.5')+';float gr='+(A?'.45*smoothstep(.55,.565,fb(vec3(wP.xz*.5,wP.y*.12)))':'smoothstep(.42,.7,fb(vec3(wP.xz*.5,wP.y*.12)))')+';diffuseColor.rgb*=(1.-.55*gr)*mix(1.3,1.,uWet);}':''))
.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{float e=.03/${f};vec3 q=wP*${f}*2.;float n0=fb(q);vec3 g=vec3(fb(q+vec3(.06,0,0))-n0,fb(q+vec3(0,.06,0))-n0,fb(q+vec3(0,0,.06))-n0)/.06;
g-=dot(g,wN)*wN;normal=normalize(normal-${bu}*(viewMatrix*vec4(g,0.)).xyz);}`+(o.nor||''))
.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+(o.rou||''))};
m.customProgramCacheKey=()=>JSON.stringify([f,am,bu,o.col,o.nor,o.rou,!!o.keep,!!o.rim]);return m}
const M={
 plaster:mat({scale:.45,amp:.2,bump:.16,col:(A?'{float ex=smoothstep(.585,.592,fb(wP*.42+2.));vec2 bk=vec2(gU.x*52.,wP.y*3.4);bk.x+=.5*mod(floor(bk.y),2.);vec2 bf=abs(fract(bk)-.5);float mr=max(step(.44,bf.x),step(.38,bf.y));vec3 bc=mix(vec3(.42,.2,.15),vec3(.56,.29,.2),h3(vec3(floor(bk),1.)));diffuseColor.rgb=mix(diffuseColor.rgb,mix(bc,vec3(.2,.11,.12),mr),ex);float ed=smoothstep(.576,.582,fb(wP*.42+2.))*(1.-ex);diffuseColor.rgb*=1.-.6*ed;float ck=abs(fb(wP*.33+11.)-.5);diffuseColor.rgb*=1.-.55*(1.-smoothstep(.002,.005,ck))*step(.52,n3(wP*.25));}':'')+'diffuseColor.rgb*=.86+.14*smoothstep(.3,.62,n3(vec3(wP.xz*2.6,wP.y*.18)));'}),
 dome:mat({rough:A?.8:.42,metal:A?0:.25,scale:1.2,amp:.3,bump:.12,col:(A?'{vec2 tl=vec2(gU.x*44.,wP.y*2.7);tl.x+=.5*mod(floor(tl.y),2.);vec2 tf=fract(tl);float sc=tf.y-(.42-1.5*(tf.x-.5)*(tf.x-.5));float ln=1.-smoothstep(.05,.09,abs(sc+.1));diffuseColor.rgb*=(.84+.3*h3(vec3(floor(tl),3.)))*(1.-.55*ln);}':'')+'float rb=abs(fract(gU.x*14.)-.5);diffuseColor.rgb*=.72+.28*smoothstep(.02,.1,rb);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.3,.17),smoothstep(.56,.75,w)*.45);'}),
 basalt:mat({rough:.82,scale:.22,amp:.42,bump:.4,col:'float bd=fract(wP.y*.16+n3(floor(wP*.17))*3.);diffuseColor.rgb*=.7+.3*smoothstep(.0,.05,bd);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.3,.13),smoothstep(.5,.72,fb(wP*.09+4.))*(.35+.65*smoothstep(.2,.8,wN.y))*.85);'}),
 wood:mat({color:0x6d4a31,scale:2,amp:.35}),trim:mat({color:0xe9d9bd,scale:1,amp:.12}),dark:mat({color:0x2b211c,scale:1}),
 glass:new T.MeshStandardMaterial({color:0x16323c,roughness:.12,metalness:.35}),
 lit:new T.MeshBasicMaterial({color:new T.Color(1,.5,.15).multiplyScalar(night?1.5:1)}),
 lamp:new T.MeshBasicMaterial({color:(D?new T.Color(1,.42,.12):new T.Color(1,.62,.24)).multiplyScalar(night?3.6:D?2.4:1.7)}),
 cloth:mat({side:T.DoubleSide,scale:1.5,amp:.16,bump:.1,col:'diffuseColor.rgb*=mix(1.,.62,step(.5,fract(gU.x*4.)));'}),
 plain:mat({side:T.DoubleSide,scale:2.2,amp:.16,bump:.12}),
 leaf:mat({side:T.DoubleSide,rough:.8,scale:.8,amp:.5,bump:0}),
 rock:mat({color:0x5f625f,scale:.07,amp:.45,bump:.75,rough:.93,col:'float ms=smoothstep(.15,.7,wN.y+ (fb(wP*.2)-.5)*1.1);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.27,.1)*(.6+w),ms*.9);diffuseColor.rgb*=.75+.25*smoothstep(.02,.12,abs(fb(wP*.055)-.48));'}),
 ground:mat({color:0xb79a74,scale:.35,amp:.3,bump:.2,
  col:`float st=abs(gU.x);vec3 vo=vor(gU*vec2(1.5,1.15));float on=1.-smoothstep(6.6,6.9,st);vec3 stn=mix(vec3(.42,.35,.28),vec3(.62,.53,.42),vo.z)*(.75+.5*w);stn=mix(vec3(.17,.14,.11),stn,smoothstep(.03,.17,vo.y));
  vec3 fl=vor(gU*vec2(.5,.42));vec3 pv=mix(vec3(.55,.45,.33),vec3(.66,.55,.41),fl.z)*(.75+.5*w);pv*=.72+.28*smoothstep(.01,.06,fl.y);diffuseColor.rgb=mix(pv,stn,on);float kb=smoothstep(6.5,6.6,st)*(1.-smoothstep(7.1,7.2,st));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.6,.48)*(.7+.6*w),kb);`,
  nor:'{vec3 v0=vor(gU*vec2(1.5,1.15));float hh=smoothstep(.0,.3,v0.y)*on;vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);vec3 gg=sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2)*.05;normal=normalize(abs(dt)*normal-gg);}',
  rou:''+(D?'roughnessFactor=mix(mix(.95,.72+.25*vo.z,on),mix(.7,.16+.3*vo.z,on),uWet);':'roughnessFactor=mix(.95,.62+.3*vo.z,on);')}),
};
// ---- instancing helper
const bag={};const _m=new T.Matrix4,_q=new T.Quaternion,_e=new T.Euler,_c=new T.Color;
const G={};function put(g,m,p,s,ry=0,color,rx=0,rz=0){const k=g+'|'+m;(bag[k]??=[]).push([_m.compose(p,_q.setFromEuler(_e.set(rx,ry,rz,'YXZ')),typeof s==='number'?V(s,s,s):s).clone(),color])}
function flush(){for(const k in bag){const[g,m]=k.split('|'),L=bag[k],I=new T.InstancedMesh(G[g],M[m],L.length);L.forEach(([x,c],i)=>{I.setMatrixAt(i,x);I.setColorAt(i,_c.set(c??0xffffff))});I.castShadow=!/lit|lamp|glass/.test(m);I.receiveShadow=true;I.frustumCulled=false;scene.add(I);delete bag[k]}}
const lathe=(pts,n=28)=>new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),n);
G.drum=lathe([[1.04,0],[1.03,.05],[1,.12],[.985,.5],[.97,.86],[.985,.9],[1.02,.93],[1.02,.99],[.96,1],[.9,.985],[0,.98]]);
if(A)G.drum=lathe([[1.07,0],[1.06,.05],[1.02,.09],[1,.5],[.99,.84],[1.07,.88],[1.09,.96],[1.02,1],[.94,.99],[0,.98]],8);
G.dome=lathe([[1.06,0],[1.07,.05],[1,.08],[.98,.3],[.88,.58],[.68,.82],[.4,.98],[.16,1.08],[.07,1.2],[.09,1.27],[.05,1.34],[0,1.42]],32);
if(A){G.dome=lathe([[1.12,0],[1.13,.06],[1.02,.1],[.8,.3],[.62,.42],[.6,.56],[.36,.74],[.1,.86],[.07,1.25],[0,1.5]],8)}
G.spire=lathe([[1.08,0],[1.05,.06],[.86,.3],[.66,.62],[.47,1.05],[.3,1.55],[.15,2.1],[.05,2.5],[0,2.7]],32);
G.hex=new T.CylinderGeometry(1,1,1,6).translate(0,.5,0);G.box=new T.BoxGeometry(1,1,1);G.cyl=new T.CylinderGeometry(1,1,1,14).translate(0,.5,0);G.ball=new T.SphereGeometry(1,20,14);
{const arch=(w,h)=>{const s=new T.Shape();s.moveTo(-w,0);s.lineTo(w,0);s.lineTo(w,h);s.absarc(0,h,w,0,PI);s.lineTo(-w,0);return s};
 G.arch=new T.ExtrudeGeometry(arch(.5,1),{depth:.12,bevelEnabled:false,curveSegments:10});G.archIn=new T.ExtrudeGeometry(arch(.38,.98),{depth:.17,bevelEnabled:false,curveSegments:10}).translate(0,.06,0);}
G.ring=new T.TorusGeometry(.5,.09,8,24);G.disc=new T.CylinderGeometry(.46,.46,.08,24).rotateX(PI/2);
{const g=new T.PlaneGeometry(1,1,16,10),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i);p.setXYZ(i,x,.12*Math.cos(x*PI)*0-.10*(1-4*x*x)*(.5-Math.abs(y))-.28*(y+.5)+(y>.44?-.12*(.6+.4*Math.abs(Math.sin(x*PI*4))):0),y)}g.computeVertexNormals();G.awning=g;}
{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,0,-1.1,.06],3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,.1,0,.05,1],2));g.computeVertexNormals();G.pennant=g;}
{const L=[];for(let i=0;i<620;i++){const a=rnd()*TAU,z=rr(-1,1),r=Math.pow(rnd(),.28),q=Math.sqrt(1-z*z);const g=new T.CircleGeometry(rr(.1,.18),5);g.scale(1,.55,1);g.rotateX(rr(-1.2,1.2));g.rotateY(rnd()*TAU);g.translate(q*Math.cos(a)*r,z*r*.72,q*Math.sin(a)*r);L.push(g)}const g=mergeGeometries(L),p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){const v=V(p.getX(i),p.getY(i)*1.3+.25,p.getZ(i)).normalize();n.setXYZ(i,v.x,v.y,v.z)}G.leaves=g;}
function taper(pts,rad,seg=60,rs=16,wob=0){const c=new T.CatmullRomCurve3(pts),f=c.computeFrenetFrames(seg),P=[],U=[],I=[];for(let i=0;i<=seg;i++){const u=i/seg,o=c.getPointAt(u),k=u*(rad.length-1),j=Math.min(k|0,rad.length-2),r=T.MathUtils.lerp(rad[j],rad[j+1],k-j);for(let a=0;a<=rs;a++){const b=a/rs*TAU,w=r*(1+wob*Math.sin(b*3+i*.5)*Math.sin(i*.9));const v=o.clone().addScaledVector(f.normals[i],Math.cos(b)*w).addScaledVector(f.binormals[i],Math.sin(b)*w);P.push(v.x,v.y,v.z);U.push(a/rs,u)}}
 for(let i=0;i<seg;i++)for(let a=0;a<rs;a++){const x=i*(rs+1)+a,y=x+rs+1;I.push(x,x+1,y,y,x+1,y+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();return g}
const mesh=(g,m,parent=scene)=>{const o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=true;parent.add(o);return o};
// ---- ground strips
{const n=900,k=26,P=[],U=[],I=[];let len=0,pr;for(let i=0;i<=n;i++){const t=END*i/n,o=R(t),inn=Math.max(0,o-PITCH),c=at(t);if(pr)len+=c.distanceTo(pr);pr=c;for(let j=0;j<=k;j++){const r=inn+(o-inn)*j/k;P.push(r*Math.cos(t),H(t),r*Math.sin(t));U.push(t<1.35*PI?20:r-RS(t),len)}}
for(let i=0;i<n;i++)for(let j=0;j<k;j++){const a=i*(k+1)+j,b=a+k+1;I.push(a,b,a+1,b,b+1,a+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();
if(g.attributes.normal.getY(2000)<0){I.reverse();g.setIndex(I);g.computeVertexNormals()}mesh(g,M.ground)}
// ---- tidal flats
{const m=mat({keep:D,color:D?0x6a5743:0xb99d78,scale:.02,amp:.3,bump:.02,rough:.9,col:'float wt=smoothstep(.40,.56,fb(vec3(wP.xz*.0085,1.))+.12*(n3(vec3(wP.xz*.06,2.))-.5));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.13,.14),wt*.9);diffuseColor.rgb*=1.-.25*smoothstep(.0,.2,wt)*(1.-smoothstep(.2,.6,wt));',
 rou:'roughnessFactor=mix(.88,.06,wt);',nor:'{vec3 q=vec3(wP.xz*.55,0.);float rp=fb(q),e=.1;vec3 g=vec3(fb(q+vec3(e,0,0))-rp,0.,fb(q+vec3(0,e,0))-rp)/e;normal=normalize(normal-(mix(.16,.035,wt))*(viewMatrix*vec4(g,0.)).xyz);}'});
 const g=mesh(new T.CircleGeometry(5200,96).rotateX(-PI/2),m);g.position.y=0;g.castShadow=false}
// ---- wall of basalt columns
{const bs=[0x55585c,0x4a4e53,0x62635f,0x3f454b,0x6b675e];for(let t=.02;t<=END+.004;){const r=R(t);for(let k=-2;k<=2;k++){const off=k*4.6,j=(k&1)*.5,q=t+j*5.2/r,e=Math.abs(k),h=e<2?WALL-rr(0,.6)-(e?rr(0,1.2):0):WALL-8+rr(-3.5,3.5)+(rnd()<.06?4:0),b=Math.min(H(t),H(Math.min(END,t+TAU)))-6;if(k===0&&rnd()<.0)continue;
 put('hex','basalt',V((r+off)*Math.cos(q),b,(r+off)*Math.sin(q)),V(3.15,h+H(t)-b,3.15),rr(-.06,.06)-q,pick(bs))}
 if(((t*r/5.2)|0)%9===0){const y=H(t)+WALL+1;put('cyl','wood',V(r*Math.cos(t),y,r*Math.sin(t)),V(.25,5,.25));put('ball','lamp',V(r*Math.cos(t),y+5.6,r*Math.sin(t)),.95)}
 t+=5.2/r}
 // flat walkway along the crest
 for(let t=.05;t<END;t+=3/R(t)){put('box','trim',V(R(t)*Math.cos(t),H(t)+WALL+.6,R(t)*Math.sin(t)),V(6,.5,3.3),-t,0xb8a688);for(const o of[-3,3])if(rnd()<.95)put('cyl','wood',V((R(t)+o)*Math.cos(t),H(t)+WALL+.8,(R(t)+o)*Math.sin(t)),V(.1,1.2,.1))}
 for(const o of[-3,3]){const p=[];for(let t=.05;t<END;t+=.01)p.push(V((R(t)+o)*Math.cos(t),H(t)+WALL+1.95,(R(t)+o)*Math.sin(t)));mesh(taper(p,[.07,.07],1800,5),M.wood)}
 // mouth pylons
 for(const r of[R(END),R(END-TAU)])for(let i=0;i<19;i++){const a=i/19*TAU*2.6,d=i?2.9+i*.42:0;put('hex','basalt',V(r===R(END)?d*Math.cos(a):d*Math.cos(a)-3,-4,r+d*Math.sin(a)),V(3.2,WALL+34-d*3.4+rr(-2,2),3.2),rnd(),pick(bs))}}
// ---- houses
const walls=A?[0xe3cdaa,0xd8a988,0xb9b7b4,0xecd9b4,0xc79584,0xa9b1ba,0xd9c3a4]:[0xf1dcc0,0xf6e7cf,0xe7b996,0xdf9f80,0xf0cf9d,0xe8c7b0,0xf4ead8],roofs=[0x2f8c8c,0x3aa39a,0x24727c,0x4aa58c,0x2f7f95],cl=[0xd9532f,0xeaa62b,0x2c8c96,0xa8385a,0xf0e2c4,0x5b7f3a];
function opening(c,r,y,a,s,kind){const p=V(c.x+Math.sin(a)*r,y,c.z+Math.cos(a)*r);const on=rnd()<(night?(D?.3:.62):.05)?'lit':'glass';
 if(kind==='door'){put('arch','trim',p,V(s*1.35,s*1.45,1),a);put('archIn','wood',p,V(s*1.35,s*1.42,1.15),a,pick([0x2c7f88,0xb5482e,0xc98a2c,0x5a4a3a]))}
 else if(kind==='round'){put('ring','trim',p,V(s,s,s*1.1),a);put('disc',on,p,V(s,s,1.6),a)}
 else{put('arch','trim',p,V(s,s,1),a);put('archIn',on,p,V(s,s,1),a);if(D&&on==='glass'&&rnd()<.45)for(const h of[.35,.75,1.12])put('box','wood',V(p.x+Math.sin(a)*.2,y+h*s,p.z+Math.cos(a)*.2),V(s*1.15,.17*s,.07),a,undefined,0,rr(-.22,.22));if(rnd()<(A?0:.35))put('box','wood',V(p.x+Math.sin(a)*.3,y-.1,p.z+Math.cos(a)*.3),V(s*1.3,.14,.6),a),put('leaves','leaf',V(p.x+Math.sin(a)*.35,y+.12,p.z+Math.cos(a)*.35),V(s*.62,.35,.35),a,pick([0x6f8f3a,0xc8573f,0xd98a3a]))}}
function house(c,face,big,near){const w=pick(walls),r=rr(3.6,5.1)*(big?1.12:1),fl=big?(2+rnd()*2.6|0):(1+rnd()*1.9|0);let x=c.clone(),rad=r,y=c.y;
 for(let i=0;i<fl;i++){const h=rr(3.6,4.7);put('drum','plaster',V(x.x,y-(i?0:.8),x.z),V(rad,h+(i?0:.8),rad),rnd()*6,w);
  const n=near?7:5;for(let k=0;k<n;k++){const a=face+(k-(n-1)/2)*(near?.62:.8);if(i===0&&k===(n-1)/2){opening(x,rad*.975,y,a,1.7,'door');if(near&&rnd()<.6)put('ball','lamp',V(x.x+Math.sin(a+.32)*(rad+.35),y+2.7,x.z+Math.cos(a+.32)*(rad+.35)),.17)}else if(rnd()<.8)opening(x,rad*.975,y+(i?1.1:1.25),a,rr(.85,1.15),rnd()<(A?0:.3)?'round':'a')}
  if(i===0&&near&&rnd()<.5){const a=face;put('awning','cloth',V(x.x+Math.sin(a)*(rad+1.1),y+3.55,x.z+Math.cos(a)*(rad+1.1)),V(3.6,2.2,2.6),a,pick(cl))}
  y+=h*.985;const nr=rad*rr(.7,.88);const d=rad-nr;x=V(x.x-Math.sin(face)*d*rr(0,.8),0,x.z-Math.cos(face)*d*rr(0,.8));
  if(i<fl-1&&rnd()<(A?0:.4))put('leaves','leaf',V(x.x+Math.sin(face)*rad*.75,y+.4,x.z+Math.cos(face)*rad*.75),V(1.1,.8,1.1),rnd()*6,pick([0x7f9a45,0x5f8a4a]));rad=nr;if(rad<1.9){i=9}}
 if(D&&rnd()<.3){for(let i=0;i<13;i++){const a=i/13*TAU;if(rnd()<.2)continue;put('box','plaster',V(x.x+Math.sin(a)*rad*.88,y+.2,x.z+Math.cos(a)*rad*.88),V(rad*.5,rr(.6,4.2),.55),a,w,rr(-.12,.12),rr(-.15,.15))}
  if(near)for(let i=0;i<16;i++){const k=rr(.18,.75);put('box','plaster',V(c.x+Math.sin(face)*(r+rr(.3,3.4))+rr(-3,3)*Math.cos(face),c.y+k*.3,c.z+Math.cos(face)*(r+rr(.3,3.4))-rr(-3,3)*Math.sin(face)),V(k*1.4,k,k),rnd()*6,w,rnd(),rnd())}return}
 const q=rnd();if(q<.62)put('dome','dome',V(x.x,y-.1,x.z),V(rad,rad*rr(.75,1),rad),rnd()*6,pick(roofs));else if(q<.86)put('spire','dome',V(x.x,y-.1,x.z),V(rad*.98,rad*rr(.7,.95),rad*.98),rnd()*6,pick([...roofs,0xc56a3a]));
 else{put('drum','plaster',V(x.x,y-.1,x.z),V(rad*.5,2.2,rad*.5),0,w);put('dome','dome',V(x.x,y+2,x.z),V(rad*.52,rad*.5,rad*.52),0,pick(roofs));if(!A)put('leaves','leaf',V(x.x+rad*.6,y+.5,x.z),V(1,.8,1),0,0x7f9a45)}}
function tree(p,s=1){const h=rr(4,6)*s,lean=rr(-.8,.8);const g=taper([p,V(p.x+lean*.4,p.y+h*.5,p.z),V(p.x+lean,p.y+h,p.z+lean*.5)],[.34*s,.2*s,.13*s],10,8);if(D){const L=[g];for(let i=0;i<9;i++){const a=rnd()*TAU,u=rr(.5,1),b=V(p.x+lean*u,p.y+h*u,p.z+lean*.5*u),l=rr(1.4,3)*s;L.push(taper([b,V(b.x+Math.cos(a)*l*.5,b.y+l*.35,b.z+Math.sin(a)*l*.5),V(b.x+Math.cos(a+.4)*l,b.y+l*rr(.5,1),b.z+Math.sin(a+.4)*l)],[.1*s,.06*s,.012],7,5))}mesh(mergeGeometries(L),M.wood);return}
 mesh(g,M.wood);const c=pick([0x7d9a3e,0x91a344,0xc98a35,0x5f8c4d]);for(let i=0;i<5;i++)put('leaves','leaf',V(p.x+lean+rr(-1.5,1.5)*s,p.y+h+rr(-.5,1.5)*s,p.z+rr(-1.5,1.5)*s),V(rr(1.5,2.2)*s,rr(1,1.5)*s,rr(1.5,2.2)*s),rnd()*6,c)}
for(let t=1.42*PI;t<END-.05;){const r=RS(t);for(const sg of[-1,1])for(const[i,o]of[13.2,24.5,36,46.5].entries()){if(i&&rnd()<.1)continue;const q=t+rr(-1.2,1.2)/r+(i&1?5/r:0),off=sg*(o+rr(-.7,.9));if(RS(q)+off<62)continue;const c=at(q,off);house(c,sg>0?Math.atan2(-Math.cos(q),-Math.sin(q)):Math.atan2(Math.cos(q),Math.sin(q)),i>0,i===0)}t+=rr(10.4,12)/r}
// street furniture
const faces={};
function faceTex(k,o){return faces[k]??=(()=>{const cv=document.createElement('canvas');cv.width=cv.height=1024;const x=cv.getContext('2d');x.scale(2,2);x.lineCap=x.lineJoin='round';const ink='#1a0f14',line=(w,c,f)=>{x.lineWidth=w;x.strokeStyle=c;x.beginPath();f();x.stroke()},fill=(c,f)=>{x.fillStyle=c;x.beginPath();f();x.fill()};const h=o.h??1;
 for(const a of[-1,1]){const X=256+a*84,Y=262,shape=()=>{x.moveTo(X-a*44,Y+12*h);x.quadraticCurveTo(X-a*30,Y-34*h,X+a*4,Y-36*h);x.quadraticCurveTo(X+a*38,Y-34*h,X+a*50,Y-8*h);x.quadraticCurveTo(X+a*36,Y+28*h,X+a*4,Y+30*h);x.quadraticCurveTo(X-a*30,Y+28*h,X-a*44,Y+12*h)};
  if(o.wrap===a){continue}
  x.save();x.translate(X,Y);x.scale(1.24,1.3);x.translate(-X,-Y);
  x.save();x.beginPath();shape();x.clip();x.fillStyle='#f3ece6';x.fillRect(X-70,Y-60,140,120);
  const ix=X-a*1,iy=Y-4*h,g=x.createLinearGradient(0,iy-30,0,iy+30);g.addColorStop(0,o.eye[0]);g.addColorStop(.55,o.eye[1]);g.addColorStop(1,o.eye[2]);x.fillStyle=g;x.beginPath();x.ellipse(ix,iy,24,31,0,0,TAU);x.fill();line(4,ink,()=>x.ellipse(ix,iy,24,31,0,0,TAU));fill(ink,()=>x.ellipse(ix,iy-1,9,14,0,0,TAU));fill(o.eye[2],()=>x.ellipse(ix,iy+20,13,6,0,0,TAU));
  fill('rgba(50,20,50,.42)',()=>x.rect(X-70,Y-60,140,60-16*h));fill('#fff',()=>x.ellipse(ix-9,iy-13,7.5,9,-.3,0,TAU));fill('#fff',()=>x.arc(ix+10,iy+12,3.6,0,TAU));x.restore();
  fill(ink,()=>{x.moveTo(X-a*48,Y+14*h);x.quadraticCurveTo(X-a*32,Y-40*h,X+a*4,Y-43*h);x.quadraticCurveTo(X+a*42,Y-42*h,X+a*64,Y-14*h);x.lineTo(X+a*52,Y-6*h);x.quadraticCurveTo(X+a*36,Y-31*h,X+a*4,Y-32*h);x.quadraticCurveTo(X-a*28,Y-30*h,X-a*48,Y+14*h)});
  line(3.5,ink,()=>{x.moveTo(X+a*48,Y+4*h);x.quadraticCurveTo(X+a*34,Y+29*h,X+a*8,Y+32*h)});line(2.6,'rgba(80,35,40,.8)',()=>{x.moveTo(X-a*32,Y-42*h);x.quadraticCurveTo(X+a*4,Y-58*h,X+a*46,Y-38*h)});
  if(o.age)for(const q of[0,7])line(2.4,'rgba(90,40,38,.65)',()=>{x.moveTo(X-a*36,Y+38+q);x.quadraticCurveTo(X-a*8,Y+47+q,X+a*(20-q),Y+41+q)});
  fill(o.brow,()=>{const y=Y-52*h-(1-h)*14;x.moveTo(X-a*52,y+16);x.quadraticCurveTo(X-a*4,y-14,X+a*60,y-6);x.quadraticCurveTo(X-a*2,y-2,X-a*50,y+29)});x.restore()}
 fill('rgba(120,50,45,.5)',()=>{x.moveTo(258,330);x.lineTo(276,350);x.lineTo(248,354)});line(3.6,'rgba(70,25,28,.95)',()=>{x.moveTo(262,352);x.lineTo(248,354)});line(2.6,'rgba(110,50,45,.6)',()=>{x.moveTo(262,286);x.lineTo(270,322)});
 line(5,ink,()=>{x.moveTo(218,410);x.quadraticCurveTo(250,403,296,o.smirk?401:412)});line(3.4,'rgba(130,55,52,.75)',()=>{x.moveTo(240,430);x.quadraticCurveTo(258,435,276,430)});
 if(o.age){fill('rgba(50,34,44,.34)',()=>{x.moveTo(96,372);x.quadraticCurveTo(170,392,200,388);x.quadraticCurveTo(256,372,312,388);x.quadraticCurveTo(350,392,416,372);x.lineTo(400,512);x.lineTo(112,512)});for(const a of[-1,1])line(3,'rgba(90,40,38,.7)',()=>{x.moveTo(256+a*40,352);x.quadraticCurveTo(256+a*66,378,256+a*62,404)})}
 for(const a of[-1,1])if(o.wrap!==a)for(let i=0;i<4;i++)line(2,'rgba(200,80,70,.42)',()=>{x.moveTo(256+a*(84+i*11)-5,324);x.lineTo(256+a*(84+i*11)+5,308)});
 if(o.scar){line(8,'#c9675c',()=>{x.moveTo(382,188);x.quadraticCurveTo(352,290,362,378)});line(2.6,'#6b2228',()=>{x.moveTo(379,190);x.quadraticCurveTo(348,290,359,378)})}
 if(o.wrap){x.save();x.translate(256+o.wrap*70,250);x.rotate(o.wrap*-.16);x.fillStyle='#d9cdb8';x.fillRect(-190,-52,400,100);for(let i=-1;i<3;i++)line(3,'rgba(90,66,60,.8)',()=>{x.moveTo(-190,-30+i*28);x.quadraticCurveTo(0,-20+i*28,210,-36+i*28)});line(4,ink,()=>x.rect(-190,-52,400,100));x.restore();
  const a=-o.wrap;x.save();x.globalCompositeOperation='destination-over';x.restore()}
 const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return new T.MeshStandardMaterial({map:t,emissive:0xffffff,emissiveMap:t,emissiveIntensity:night?.04:.07,transparent:true,roughness:1,polygonOffset:true,polygonOffsetFactor:-2})})()}
function skull(g,k=1,jaw=1){const q=g.attributes.position;for(let i=0;i<q.count;i++){let x=q.getX(i),y=q.getY(i),z=q.getZ(i);const l=Math.max(0,-y);x*=1-.5*jaw*Math.pow(l,1.7);if(z>0)z*=1-.08*l*l;else z*=1+.06*(1-l);q.setXYZ(i,x*.102*k,y*.134*k,z*.11*k)}g.computeVertexNormals();return g}
function strand(pts,w,th=.4){const c=new T.CatmullRomCurve3(pts),P=[],U=[],I=[],n=12,m=8;for(let i=0;i<=n;i++){const u=i/n,o=c.getPoint(u),t=c.getTangent(u),out=V(o.x,o.y*.5,o.z).normalize();out.addScaledVector(t,-out.dot(t)).normalize();const b=t.clone().cross(out),pr=w*Math.sin(Math.min(1,u*2+.4)*PI/2)*Math.pow(1-u,.6)+.0006;for(let a=0;a<=m;a++){const q=a/m*TAU,v=o.clone().addScaledVector(b,Math.cos(q)*pr).addScaledVector(out,Math.sin(q)*pr*th);P.push(v.x,v.y,v.z);U.push(a/m,u)}}
 for(let i=0;i<n;i++)for(let a=0;a<m;a++){const x=i*(m+1)+a,y=x+m+1;I.push(x,x+1,y,y,x+1,y+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();return g}
function adult(p,ry,c,s,staff,pole,role){role??=staff?'courier':pole?'guard':'folk';const g=new T.Group();g.position.copy(p);g.rotation.y=ry;g.scale.setScalar(s);scene.add(g);const main=/courier|captain|ringer/.test(role),v={courier:0,captain:1,ringer:2}[role]??3+(rnd()*4|0),sg=main?72:28;
 const cloth=(k,col,ex='')=>M[k]??=mat({keep:true,rim:true,color:col,side:T.DoubleSide,scale:3,amp:.12,bump:.15,col:ex}),hairM=(k,col)=>M[k]??=mat({keep:true,rim:true,color:col,side:T.DoubleSide,scale:3,amp:.1,bump:0,col:'float hb=smoothstep(.42,.46,wN.y)*(1.-smoothstep(.7,.74,wN.y));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.55+vec3(.02,.015,.03),hb*step(.42,n3(wP*vec3(70.,6.,70.))));'});
 const hem='float zz=gU.y*24.;float tri=abs(fract(gU.x*22.)-.5)*2.;vec3 hc=vec3(.03,.27,.3);if(zz<2.6)diffuseColor.rgb=mix(hc,diffuseColor.rgb,step(1.1+tri*1.2,zz));if(zz<.5)diffuseColor.rgb=vec3(.75,.58,.3);';
 const pal=[[0x34384f,0x5a3a52],[0x2f3f7d,0x767c8c],[0x9c3a2c,0xb4552a],[0x5b5570,0x2a2430],[0x6b5a4a,0x5a3424],[0x4c6470,0x7a6a5c],[0x7a4a50,0x23262f]][v];
 const coat=role==='guard'?cloth('coG',0x2f3f7d):cloth('co'+v,pal[0]),hair=hairM('ha'+v,pal[1]),lth=cloth('lth2',0x54321f),pant=cloth('pa2',0x2b2d3a),mant=cloth('ma2',0xd9861f,hem),skin=M['ski'+v%3]??=mat({keep:true,rim:true,color:[0xe2a883,0xc98a66,0xa9714f][v%3],scale:4,amp:.02,bump:0}),wrap=cloth('wr2',0xd5c7ae,'diffuseColor.rgb*=.72+.28*step(.16,fract(wP.y*26.+wP.x*6.));'),brz=M.bronze??=mat({keep:true,color:0x6e4a26,metal:.7,rough:.42,scale:1.4,amp:.5,bump:.2});
 for(const k of[-1,1]){const f=k*(role==='captain'||role==='ringer'?.05:.13);mesh(taper([V(k*.085,.95,0),V(k*.1,.5,f*.4+.05),V(k*.105,.1,f)],[.1,.074,.052],14,12),pant,g);mesh(taper([V(k*.1,.5,f*.45+.04),V(k*.103,.44,f*.5+.04),V(k*.105,.22,f*.8),V(k*.105,.06,f)],[.098,.084,.07,.064],12,12),lth,g);const b=mesh(new T.CapsuleGeometry(.052,.17,4,12).rotateX(PI/2),lth,g);b.position.set(k*.108,.05,f+.07);
  const up=(staff||pole)&&k>0,sh=V(k*.18,1.405,-.01),L=up?[sh,V(.33,1.19,.06),V(.45,1.2,.2)]:role==='ringer'?[sh,V(k*.29,1.17,-.05),V(k*.17,1.05,.1)]:[sh,V(k*.262,1.15,-.045),V(k*.25,.9,.06)],sl=role==='ringer'?wrap:coat;
  mesh(taper(L,[.076,.062,.05],18,14),sl,g);const e=L[1].clone().lerp(L[2],.45),cf=mesh(taper([e,e.clone().lerp(L[2],.5),L[2].clone().lerp(e,.12)],[.068,.074,.066],8,14),role==='ringer'?lth:coat,g);
  const hd=new T.Group();hd.position.copy(L[2]);g.add(hd);const pm=mesh(new T.SphereGeometry(.038,14,10),lth,hd);pm.scale.set(.9,1.2,1);if(main)for(let i=0;i<4;i++){const fg=mesh(new T.CapsuleGeometry(.0115,.036,3,8).rotateX(PI/2),lth,hd);fg.position.set(up?.012:0,.03-i*.021,.03);fg.rotation.y=up?.9:.2}}
 const L=new T.LatheGeometry([[.31,.4],[.285,.55],[.215,.86],[.15,1.06],[.162,1.16],[.196,1.3],[.198,1.39],[.145,1.46],[.066,1.49]].map(a=>new T.Vector2(...a)),sg*2),P=L.attributes.position;for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),a=Math.atan2(z,x),d=Math.max(0,(1.05-y)/.65),f=1+d*(.1*Math.sin(a*7+1)+.06*Math.sin(a*12+y*3));P.setXYZ(i,x*f,y+d*.03*Math.sin(a*7),z*f*(.72+.36*Math.min(1,d))+d*.015)}L.computeVertexNormals();mesh(L,coat,g);
 const bl=mesh(new T.TorusGeometry(.156,.021,8,32).rotateX(PI/2),lth,g);bl.position.y=1.07;bl.scale.set(1,1.6,.76);const bk=mesh(new T.CylinderGeometry(.034,.034,.018,6).rotateX(PI/2),brz,g);bk.position.set(0,1.07,.128);
 if(main){for(const k of[-1,1])mesh(strand([V(k*.075,1.47,.075),V(k*.062,1.36,.142),V(k*.028,1.2,.142),V(k*.012,1.1,.125)],.036,.22),role==='captain'?lth:role==='ringer'?cloth('rv',0xe0b45c):lth,g);for(let i=0;i<4;i++){const b=mesh(new T.SphereGeometry(.009,8,6),brz,g);b.position.set(.045,1.34-i*.06,.148-Math.abs(i-1.5)*.004)}}
 mesh(taper([V(0,1.44,-.012),V(0,1.58,.004)],[.054,.048],4,14),skin,g);
 const cg=new T.CylinderGeometry(role==='captain'?.118:.096,.09,role==='captain'?.13:.075,28,2,true,.55,TAU-1.1),col=mesh(cg,coat,g);col.position.set(0,role==='captain'?1.525:1.505,-.008);col.scale.z=.95;
 const H=new T.Group();H.position.set(0,1.678,.012);g.add(H);if(role==='captain')H.rotation.y=.18;if(role==='ringer'){H.rotation.set(-.03,-.2,.06)}
 mesh(skull(new T.SphereGeometry(1,main?48:26,main?40:20),1,role==='captain'?.72:1),skin,H);
 const eye=[['#5a2a10','#c9771e','#ffd27a'],['#1c2c4a','#4d74a8','#b8dcff'],['#143a34','#2f8f78','#a5f0cf'],['#2a1f18','#6e4d2c','#c9a06a']][Math.min(v,3)];
 const fp=mesh(skull(new T.SphereGeometry(1,36,36,PI/2-1,2,PI/2-.85,1.7),1.03,role==='captain'?.72:1),faceTex(v,{eye,brow:'#'+new T.Color(pal[1]).multiplyScalar(.55).getHexString(),h:role==='captain'?.68:v>2?.76:.92,age:role==='captain'||v===4,scar:role==='courier',wrap:0,smirk:role==='ringer'}),H);fp.castShadow=false;
 for(const k of[-1,1]){const e=mesh(new T.SphereGeometry(.027,10,8),skin,H);e.position.set(k*.1,-.008,-.01);e.scale.set(.4,1.2,.75)}
 const cap=skull(new T.SphereGeometry(1,32,24),1.11),q=cap.attributes.position;for(let i=0;i<q.count;i++){const y=q.getY(i),z=q.getZ(i);if((z>.03&&y<.07)||y<-.06)q.setXYZ(i,q.getX(i)*.8,y*.8,z*.8)}cap.computeVertexNormals();mesh(cap,hair,H).position.set(0,.005,-.006);
 const K=[],S1=(a,w,t)=>K.push(strand(a.map(b=>V(...b)),w,t));
 if(role==='captain'){for(let i=0;i<8;i++){const u=i/7;S1([[-.04,.143,.07-u*.16],[.035,.157-.01*u,.085-u*.17],[.094,.112,.07-u*.16],[.112,.035+.012*Math.sin(i*3),.035-u*.14]],.028);S1([[-.04,.143,.07-u*.16],[-.08,.128,.07-u*.16],[-.112,.05+.01*Math.sin(i*4),.035-u*.14]],.025)}for(const k of[-1,1])for(let i=0;i<3;i++)S1([[k*.1,.06,.03-i*.035],[k*.116,.0,.0-i*.035],[k*.1,-.075+i*.01,-.03-i*.035]],.024);S1([[-.035,.143,.075],[.01,.142,.112],[.055,.1,.12],[.08,.05,.108]],.022)}
 else if(role==='ringer'){for(let i=0;i<9;i++){const u=i/8;S1([[-.045,.143,.045-u*.1],[.03+u*.05,.158-u*.02,.085-u*.09],[.1+u*.02,.05,.085-u*.12],[.1+.008*Math.sin(i*4),-.075-.03*Math.sin(i*2.3),.05-u*.12]],.032)}for(let i=0;i<5;i++){const u=i/4;S1([[-.045,.143,.045-u*.1],[-.09,.11,.07-u*.1],[-.112,.03+.01*i,.05-u*.1],[-.1,-.035,.03-u*.1]],.026)}S1([[-.04,.142,.05],[.0,.13,.112],[.03,.06,.124],[.045,.012,.12]],.025)}
 else{const n=role==='courier'?9:7;for(let i=0;i<n;i++){const u=i/(n-1)*2-1,e=.03-Math.abs(u)*(role==='courier'?.085:.03)+.014*Math.sin(i*5+v);S1([[.018+u*.02,.15,.015],[u*.075+.008,.135,.088-Math.abs(u)*.03],[u*.104,.075,.112-Math.abs(u)*.05],[u*.104+.012*Math.sin(i*3+v),e,.116-Math.abs(u)*.062]],.027)}}
 if(role!=='captain')for(let i=0;i<13;i++){const a=PI+(i/12-.5)*3.7,x=Math.sin(a),z=Math.cos(a),l=role==='courier'?.12:.1+.03*(v%2);S1([[x*.07,.12,z*.08],[x*.114,.03,z*.125],[x*.112,-.05,z*.122],[x*.1+.01*Math.sin(i*4),-l-.02*Math.sin(i*2.7),z*.115-.01]],.034)}
 if(role==='courier'){for(let i=0;i<7;i++){const u=i/6*2-1;S1([[u*.02,.09,-.115],[u*.045,.135,-.18],[u*.075+.03,.0,-.245],[u*.07+.06,-.18-.03*Math.sin(i*3),-.23],[u*.06+.1,-.36-.05*Math.sin(i*2),-.17]],.034)}const tie=mesh(new T.TorusGeometry(.032,.012,8,16),mant,H);tie.position.set(0,.105,-.132);for(const k of[-1,1])S1([[k*.09,.09,.055],[k*.116,.0,.062],[k*.112,-.09,.058],[k*.1,-.165,.066]],.021)}
 mesh(mergeGeometries(K),hair,H);
 if(role==='guard'){const m=mesh(skull(new T.SphereGeometry(1,24,16,0,TAU,PI/2+.28,1.2),1.09),wrap,H);m.position.z=.004}
 if(role==='captain'){for(const[r1,y,a]of[[.12,1.45,.2],[.105,1.38,.38]]){const m=mesh(new T.CylinderGeometry(r1*.8,r1,.04,6),M.stake,g);m.position.set(-.215,y,-.01);m.rotation.set(0,.5,a+.25)}const gr=mesh(new T.CylinderGeometry(.045,.05,.02,6).rotateX(PI/2),brz,g);gr.position.set(0,1.435,.135);gr.rotation.x=-.3}
 if(role==='ringer'){const b=mesh(G.bell,brz,g);b.scale.set(.1,.17,.1);b.position.set(-.2,.86,.08);mesh(taper([V(-.14,1.07,.09),V(-.2,1.02,.08)],[.008,.008],4,6),lth,g);const er=mesh(G.bell,brz,H);er.scale.set(.016,.028,.016);er.position.set(-.108,-.07,.0)}
 if(pole&&main){mesh(taper([V(.46,0,.2),V(.46,1.6,.2),V(.46,2.5,.2),V(.5,2.7,.2),V(.62,2.72,.2),V(.67,2.58,.2)],[.026,.025,.022,.016],40,10),M.wood,g);const l=mesh(new T.SphereGeometry(.08,14,10),M.lamp,g);l.position.set(.67,2.44,.2);const cp=mesh(new T.ConeGeometry(.12,.1,6),brz,g);cp.position.set(.67,2.55,.2)}
 if(staff){const m=new T.LatheGeometry([[.335,1.0],[.33,1.03],[.322,1.08],[.3,1.18],[.265,1.3],[.2,1.42],[.112,1.48],[.1,1.5]].map(a=>new T.Vector2(...a)),96),P=m.attributes.position,U=m.attributes.uv;for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),a=Math.atan2(z,x),d=Math.max(0,(1.42-y)/.42),f=1+d*(.075*Math.sin(a*8+.6)+.03*Math.sin(a*15));U.setY(i,(y-1)/.5);P.setXYZ(i,x*f+.02*d,y+d*(.05*Math.sin(a*2+2)),z*f*.74)}m.computeVertexNormals();mesh(m,mant,g);
  const cl=mesh(new T.CylinderGeometry(.034,.038,.018,6).rotateX(PI/2),brz,g);cl.position.set(.05,1.435,.135);
  mesh(taper([V(.46,.02,.24),V(.455,1.1,.22),V(.45,1.95,.2),V(.47,2.2,.2),V(.58,2.3,.2),V(.67,2.21,.2)],[.022,.02,.018,.014],40,8),M.wood,g);const l=mesh(new T.SphereGeometry(.06,16,12),M.lamp,g);l.position.set(.67,2.04,.2);const cp=mesh(new T.ConeGeometry(.095,.08,6),brz,g);cp.position.set(.67,2.13,.2);const c2=mesh(new T.CylinderGeometry(.06,.07,.03,6),brz,g);c2.position.set(.67,1.96,.2)}
 return g}
function person(p,ry,c,s=1,staff,pole){if(A)return adult(p,ry,c,s,staff,pole);const g=new T.Group();g.position.copy(p);g.rotation.y=ry;g.scale.setScalar(s);scene.add(g);
 const cm=M['p'+c]??=mat({color:D&&staff?0xc07a22:c,keep:staff,side:T.DoubleSide,scale:3,amp:.18,bump:.14}),bt=M.boot??=mat({color:0x4a3022,scale:4}),tr=M.trou??=mat({color:0x39434a,scale:4}),sk=M.skin??=mat({color:0xa8714e,scale:4,amp:.05,bump:.03});
 for(const k of[-1,1]){const f=k*.24;mesh(taper([V(k*.1,.92,0),V(k*.115,.5,f*.45+.05),V(k*.115,.12,f*1.05-.04)],[.105,.085,.06],12,10),tr,g);mesh(taper([V(k*.115,.36,f*.75),V(k*.115,.1,f*1.05)],[.088,.078],6,10),bt,g);const s2=mesh(new T.CapsuleGeometry(.062,.17,4,10).rotateX(PI/2),bt,g);s2.position.set(k*.115,.065,f*1.05+.07);s2.scale.y=.85}
 const L=new T.LatheGeometry([[.47,.62],[.45,.66],[.40,.85],[.335,1.08],[.275,1.28],[.2,1.42],[.115,1.49],[.08,1.52]].map(a=>new T.Vector2(...a)),64),P=L.attributes.position;
 for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),a=Math.atan2(z,x),d=Math.max(0,(1.35-y)/.73),f=1+d*(.075*Math.sin(a*9+1)+.05*Math.sin(a*5+y*4)+.03*Math.sin(a*17));P.setXYZ(i,x*f*.98,y+d*.05*Math.sin(a*2+.6)-(z<0?.06*d:0),z*f*.78-d*.05)}L.computeVertexNormals();mesh(L,cm,g);
 const hood=new T.SphereGeometry(.172,28,20),hp=hood.attributes.position;for(let i=0;i<hp.count;i++){let x=hp.getX(i),y=hp.getY(i),z=hp.getZ(i);if(z<0&&y>-.02){z*=1.22;y-=.1*Math.max(0,-z-.1)}if(y<-.05){x*=1.14;z*=1.1}hp.setXYZ(i,x,y*1.12,z)}hood.computeVertexNormals();const hd=mesh(hood,cm,g);hd.position.set(0,1.64,-.01);const fc=mesh(new T.SphereGeometry(.125,16,12),sk,g);fc.position.set(0,1.63,.085);
 if(staff){const sc=M.scarf??=mat({keep:true,color:0x1f7f86,side:T.DoubleSide,scale:4,amp:.15});const to=mesh(new T.TorusGeometry(.135,.052,10,28).rotateX(PI/2),sc,g);to.position.set(0,1.48,0);to.scale.z=.95;
  const sf=new T.PlaneGeometry(.17,.78,4,16),q=sf.attributes.position;for(let i=0;i<q.count;i++){const u=.39-q.getY(i);q.setXYZ(i,q.getX(i)*(1+u*.35)-.07-u*.13+.04*Math.sin(u*7),1.47-u*.72,-.17-u*.36-.05*Math.sin(u*8))}sf.computeVertexNormals();mesh(sf,sc,g);
  const bg=mesh(new T.CapsuleGeometry(.105,.17,6,14).rotateZ(PI/2),bt,g);bg.position.set(-.31,.93,-.13);bg.rotation.y=.8;mesh(taper([V(-.32,1.02,-.14),V(-.12,1.3,-.285),V(.14,1.475,-.12)],[.018,.018],14,6),bt,g);
  const st=mesh(taper([V(.46,.02,.24),V(.455,1.1,.22),V(.45,1.95,.2),V(.47,2.2,.2),V(.58,2.3,.2),V(.67,2.21,.2)],[.026,.023,.02,.016],40,8),M.wood,g);
  mesh(taper([V(.16,1.33,.02),V(.31,1.12,.1),V(.45,1.17,.21)],[.075,.065,.05],10,10),cm,g);const hn=mesh(new T.SphereGeometry(.05,12,10),sk,g);hn.position.set(.455,1.18,.215);
  const l=mesh(new T.SphereGeometry(.075,16,12),M.lamp,g);l.position.set(.67,2.03,.2);const cp=mesh(new T.ConeGeometry(.1,.08,8),bt,g);cp.position.set(.67,2.13,.2);const c2=mesh(new T.CylinderGeometry(.06,.07,.03,8),bt,g);c2.position.set(.67,1.95,.2)}return g}
const dirY=t=>{const d=inward(t);return Math.atan2(d.x,d.z)};
const pc=A?[0x8a4a3a,0x6b6660,0x94826a,0x6a4658,0x5a4a44,0x4a5666,0x8a6a48]:[0xb5563a,0x3f7d84,0xd9c39a,0x7a4660,0x5f7a45,0x40566e,0xc98f4a];let focusT=S.t??3.3*PI;
for(let t=1.5*PI,i=0;t<END;i++){const r=RS(t);
 // lamp posts
 const sg=i%2?1:-1,b=at(t,sg*7.4);put('cyl','wood',b,V(.09,4.2,.09));put('box','wood',at(t,sg*6.9,4.15),V(1.1,.09,.09),-t);put('ball','lamp',at(t,sg*6.45,3.75),.24);
 if(!A&&i%(D?4:2)===0){const n=26,h1=8.5+rnd(),dt=rr(-4,4)/r;const pts=[];for(let k=0;k<=n;k++){const u=k/n;pts.push(at(t+dt*u,(u-.5)*19,h1-2.3*4*u*(1-u)))}mesh(taper(pts,[.025,.025],40,5),M.dark);for(let k=1;k<n;k++)if(!D||rnd()<.6)put('pennant','plain',pts[k],V(.55,.62,.6),-t+PI/2+PI/2,cl[(k+i)%6],rr(-.3,.3))}
 if(rnd()<(D?.35:.8)){const o=(rnd()<.5?-1:1)*5.6,c=at(t+4/r,o),ry=-t+(o>0?-PI/2:PI/2);const col=pick(cl);for(const[a,d]of[[-1.5,-1],[1.5,-1],[-1.5,1],[1.5,1]]){const v=V(a,0,d).applyAxisAngle(V(0,1,0),ry);put('cyl','wood',V(c.x+v.x,c.y,c.z+v.z),V(.06,2.6,.06))}
  put('awning','cloth',V(c.x,c.y+2.75,c.z),V(3.6,1.7,2.9),ry,col);put('box','wood',V(c.x,c.y+.5,c.z),V(3,.95,1.2),ry);
  for(let k=0;k<26;k++){const v=V(rr(-1.35,1.35),1.03+rnd()*.12,rr(-.45,.45)).applyAxisAngle(V(0,1,0),ry);put('ball','plain',v.add(c),rr(.08,.14),0,pick([0xd9662b,0xe0a92f,0x9c2f3a,0x7d9a3e,0xe7d7b0]))}}
 for(let k=0;k<3;k++){const o=pick([-1,1])*rr(7.6,8.4),p=at(t+rr(0,9)/r,o);const s=rr(.3,.5);if(A){let y=p.y;for(let n=0;n<4;n++){const q=.42-n*.085;put('hex','stake',V(p.x+rr(-.03,.03),y,p.z+rr(-.03,.03)),V(q,.2,q*.85),rnd()*3,0x9a948a);y+=.19}for(let n=0;n<3;n++)put('ball','lamp',V(p.x+rr(-.5,.5),p.y+.1,p.z+rr(-.5,.5)),.05);continue}put('drum','plaster',p,V(s,s*1.5,s),0,pick([0xb5623f,0x9d4f36,0x2f7f86]));put('leaves','leaf',V(p.x,p.y+s*2,p.z),V(s*1.7,s*1.7,s*1.7),rnd()*6,pick([0x6f9440,0x8aa544,0xc2553f]))}
 if(rnd()<.42)tree(at(t+rr(2,8)/r,pick([-1,1])*8.1),rr(.8,1.1));
 if(Math.abs(t-focusT)<.55)for(let k=0;k<(D?1:4);k++){const o=rr(-5,5);if(Math.abs(o)<1.9)continue;const q=t+rr(0,9)/r;person(at(q,o),dirY(q)+(D||rnd()<.5?PI:0)+rr(-.5,.5),pick(pc),rr(.9,1.04))}
 t+=9.5/r}
// ---- heart: light tower
{const L=[],b=H(0);for(let i=0;i<=60;i++){const u=i/60;L.push([19*(1-u)**1.7+6.2+1.2*Math.sin(u*40)*(1-u)*.4,u*98])}const g=new T.LatheGeometry(L.map(a=>new T.Vector2(...a)),6*8),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x)+y*.021,r=Math.hypot(x,z)*(1+.075*Math.cos(6*a));p.setXYZ(i,r*Math.cos(a),y,r*Math.sin(a))}g.computeVertexNormals();M.tower=mat({color:0xf0dfc3,scale:.25,amp:.22,bump:.16,col:'float bb=fract(wP.y/9.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.42,.42)*(.7+.6*w),step(.86,bb));'});const o=mesh(g,M.tower);o.position.y=b;
 for(let i=0;i<150;i++){const u=i/150,y=6+u*86,a=u*TAU*4.6,uu=y/98,r=19*(1-uu)**1.7+6.5;put('archIn',rnd()<.5||night?'lit':'glass',V(Math.sin(a)*r,b+y,Math.cos(a)*r),V(1.5,1.7,2),a)}
 put('drum','trim',V(0,b+97,0),V(10,3,10));for(let i=0;i<10;i++){const a=i/10*TAU;put('cyl','trim',V(Math.sin(a)*8.3,b+99.5,Math.cos(a)*8.3),V(.6,14,.6))}put('ball','lamp',V(0,b+106.5,0),V(5.2,6,5.2));put('dome','dome',V(0,b+113,0),V(10,10,10),0,0x2f8c8c);
 for(let i=0;i<34;i++){const a=rnd()*TAU,r=rr(30,58);tree(V(Math.cos(a)*r,b,Math.sin(a)*r),rr(1.2,1.9))}}
// ---- colossi: stilt-legged stone tide-walkers with gardens on their backs
function predator(x,z,ry,s,ph){const g=new T.Group();g.position.set(x,0,z);g.rotation.y=ry;g.scale.setScalar(s);scene.add(g);
 const rk=M.rockD??=mat({keep:true,color:0x3a3835,scale:.07,amp:.55,bump:1,rough:.8,col:'diffuseColor.rgb*=.55+.45*smoothstep(.02,.14,abs(fb(wP*.055)-.48));float ck=abs(fb(wP*.045+3.)-.5);totalEmissiveRadiance+=vec3(1.,.2,.025)*'+(night?'1.5':'2.2')+'*smoothstep(.011,.0,ck)*smoothstep(.5,.62,fb(wP*.022+9.));'});
 const sh=new T.IcosahedronGeometry(1,28),p=sh.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=Math.sin(x*3.1+ph)*Math.cos(z*2.7+1)*.5+Math.sin(y*5+x*4)*.22+Math.sin(z*7+x*3+ph)*.16,rib=Math.pow(Math.abs(Math.sin(z*9+Math.abs(y)*1.2)),.5),w=1-.28*Math.max(0,-z)-.1*Math.abs(z),k=1+.1*n+.13*rib;p.setXYZ(i,x*19*k*w,(y>0?y*21:y*12)*k*w+106+6*z,z*42)}sh.computeVertexNormals();mesh(sh,rk,g);
 const L=[];for(const a of[-1,1])for(const[b,st]of[[1.05,10],[.1,2],[-.95,-11]]){const bz=b*24;L.push(taper([V(a*8,104+b*5,bz),V(a*26,126,bz+st*.5),V(a*38,132,bz+st),V(a*45,100,bz+st*1.3),V(a*50,52,bz+st*1.7),V(a*56,-4,bz+st*2)],[9,6.2,5.4,4.4,3.2,1],64,14,.1));
  for(const[y,l]of[[118,13],[92,10],[66,8]])L.push(taper([V(a*(y>110?41:52-y*.06),y,bz+st*1.2),V(a*(y>110?47:55-y*.05),y+l*.5,bz+st*1.2-3),V(a*(y>110?50:58-y*.05),y+l,bz+st*1.2-8)],[2.4,1.3,.1],10,7))}
 for(let i=0;i<17;i++){const z=-38+i*4.8,yy=124+z*.13-Math.pow(z/42,4)*14,l=rr(11,24);for(const o of i%2?[0]:[-1,1])L.push(taper([V(o*8,yy-(o?5:0),z),V(o*11,yy+l*.6,z-4),V(o*13,yy+l,z-12)],[2.5,1.4,.08],10,7))}
 L.push(taper([V(0,107,30),V(0,124,50),V(2,144,72),V(4,146,96),V(4,133,114)],[14,10.5,8,6.8,8.2],70,18,.09));
 for(let i=0;i<9;i++){const u=i/8,z=52+u*52,yy=132+Math.sin(u*2.2)*20;L.push(taper([V(2+u*2,yy,z),V(2+u*2,yy+8,z-4),V(2+u*2,yy+13,z-10)],[2,1,.08],8,6))}
 mesh(mergeGeometries(L),rk,g);
 const h=new T.Group();h.position.set(4,132,112);h.rotation.set(.42,.12,0);g.add(h);const K=[taper([V(0,0,-4),V(0,4,6),V(0,3,16),V(0,0,28),V(0,-3,38)],[8,10,8.4,5.6,2.2],50,20,.09),taper([V(0,-3,0),V(0,-13,9),V(0,-19,20),V(0,-20,33)],[7,5.8,4.4,1.5],40,16,.08)];
 for(const a of[-1,1]){K.push(taper([V(a*6,8,4),V(a*14,17,-6),V(a*15,24,-24)],[3.2,2,.1],20,9),taper([V(a*8,3,2),V(a*17,5,-6),V(a*21,3,-20)],[2.6,1.5,.1],18,9),taper([V(a*5,-14,10),V(a*11,-18,4),V(a*13,-18,-7)],[1.9,1.1,.08],14,8))}mesh(mergeGeometries(K),rk,h);
 const tm=M.fang??=mat({keep:true,color:0x9a8c74,scale:.4,amp:.4,bump:.3}),F=[];for(const a of[-1,1])for(let i=0;i<9;i++){const u=i/8,z=10+u*26,l=rr(3.6,6.2)*(i%3?1:1.45);F.push(taper([V(a*(6.4-u*4.6),-2.4-u*2.6,z),V(a*(6.4-u*4.8),-2.4-u*2.6-l,z+.6)],[1.05,.05],5,7));const z2=9+u*23;F.push(taper([V(a*(4.9-u*3.7),-10-u*8,z2),V(a*(5-u*3.7),-10-u*8+l*.9,z2+.4)],[.95,.05],5,7))}mesh(mergeGeometries(F),tm,h);
 const em=M.emb??=new T.MeshBasicMaterial({color:new T.Color(1,.2,.03).multiplyScalar(night?3:3.2)}),ey=M.eyeD??=new T.MeshBasicMaterial({color:new T.Color(1,.24,.04).multiplyScalar(night?8:7),fog:false});
 const th=mesh(new T.SphereGeometry(3.6,16,12),em,h);th.position.set(0,-6,6);th.scale.set(1.1,1,1.2);th.castShadow=false;
 for(const a of[-1,1])for(const[ex,y,z,q]of[[8.6,5.6,12,1.15],[7.2,6,17.5,.85],[9.3,6.2,6.5,.8]]){const e=mesh(new T.SphereGeometry(q,12,8),ey,h);e.position.set(a*ex,y,z);e.scale.set(.8,.55,1.7);e.castShadow=false}
 const kp=M.kelpD??=mat({keep:true,color:0x191b18,side:T.DoubleSide,scale:.3,amp:.4,bump:0}),W=[];for(let i=0;i<70;i++){const nk=i<24,z=nk?rr(48,104):rr(-34,34),l=rr(8,nk?22:38),px=nk?rr(-4,7):rr(-14,14),py=nk?126+Math.sin((z-48)/56*2.4)*10:98+z*.1;W.push(taper([V(px,py,z),V(px+rr(-1,1),py-l*.5,z+rr(-1,1)),V(px+rr(-2,2),py-l,z+rr(-2,2))],[.8,.5,.06],9,5))}mesh(mergeGeometries(W),kp,g);return g}
function colossus(x,z,ry,s,ph=0,hy=0){if(D)return predator(x,z,ry,s,ph);const g=new T.Group();g.position.set(x,hy,z);g.rotation.y=ry;g.scale.setScalar(s);scene.add(g);
 const sh=new T.IcosahedronGeometry(1,28),p=sh.attributes.position;const nz=(x,y,z)=>Math.sin(x*3.1+ph)*Math.cos(z*2.7+1)*.5+Math.sin(y*5+x*4)*.22+Math.sin(z*7+x*3+ph)*.16;
 for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const n=nz(x,y,z),pl=Math.pow(Math.abs(Math.sin(z*7.5+Math.abs(x)*1.4)),.35);const k=1+.1*n+(y>-.1?.075*pl:0);p.setXYZ(i,x*25*k,(y>0?y*22*k:y*11*k)+104,z*37*k)}sh.computeVertexNormals();
 mesh(sh,M.rock,g);
 for(const[a,b,k]of[[-1,1,.55],[1,1,-.5],[-1,-1,-.6],[1,-1,.55],[-1,0,.1],[1,0,-.15]]){const bx=a*17,bz=b*21,st=k*15;mesh(taper([V(bx*.6,103,bz*.9),V(bx*1.75,99,bz*1.12+st*.3),V(bx*2.15,66,bz*1.16+st*.6),V(bx*1.75,34,bz*1.14+st*.9),V(bx*1.95,8,bz*1.15+st),V(bx*1.98,-4,bz*1.15+st)],[9.5,7.8,5.2,4.6,3.6,3.3,6.6],70,18,.07),M.rock,g);const kn=mesh(new T.IcosahedronGeometry(6.6,3),M.rock,g);kn.position.set(bx*2.12,67,bz*1.16+st*.6);kn.scale.set(1,1.25,1)}
 mesh(taper([V(0,104,30),V(0,108,48),V(0,128,60),V(1,146,64),V(2,150,76),V(2,143,86)],[13,10,6.6,5.6,7.6,6.6,2.4],70,20,.05),M.rock,g);
 const lm=M.eye??=new T.MeshBasicMaterial({color:new T.Color(1,.68,.28).multiplyScalar(night?6:3.4),fog:false});for(const[x,y,z,r]of[[-5.6,149,75,1.5],[9.4,149,75,1.5],[-4.9,146,80,1.05],[8.7,146,80,1.05],[-4.4,152,70,.8],[8.2,152,70,.8]]){const e=mesh(new T.SphereGeometry(r,14,10),lm,g);e.position.set(x,y,z);e.castShadow=false}
 const kelp=M.kelp??=mat({color:0x4f6a34,side:T.DoubleSide,scale:.3,amp:.4,bump:0});for(let i=0;i<54;i++){const neck=i<14,a=rnd()*TAU,l=neck?rr(8,20):rr(9,34);const px=neck?rr(-5,8):Math.cos(a)*21,pz=neck?rr(64,84):Math.sin(a)*31,py=neck?142:rr(96,102);mesh(taper([V(px,py,pz),V(px+rr(-1,1),py-l*.5,pz+rr(-1,1)),V(px+rr(-2,2),py-l,pz+rr(-2,2))],[.65,.45,.08],10,5),kelp,g)}
 const q=new T.Quaternion().setFromEuler(new T.Euler(0,ry,0));for(let i=0;i<90;i++){const a=rnd()*TAU,d=Math.sqrt(rnd())*.8,xx=Math.cos(a)*d,zz=Math.sin(a)*d,yy=Math.sqrt(1-d*d);const l=V(xx*25,yy*23+104,zz*37),v=l.applyQuaternion(q).multiplyScalar(s).add(g.position);const k=rr(2.6,5.4)*s;put('cyl','wood',V(v.x,v.y-k*.5,v.z),V(.35*s,k*1.6,.35*s));put('leaves','leaf',V(v.x,v.y+k*1.1,v.z),V(k,k*1.15,k),rnd()*6,pick([0x5d7f38,0x73903f,0x8f9c40,0xb98236]))}
 return g}
const flatsZ=i=>at(END).z+18*Math.sin(i*.045)*(i/60);
// ---- horizon stacks and causeway
for(let i=0;i<70;i++){const a=rnd()*TAU,d=rr(1500,3400);const n=3+rnd()*9|0,w=rr(8,22);for(let k=0;k<n;k++)put('hex','basalt',V(Math.cos(a)*d+rr(-2,2)*w,-3,Math.sin(a)*d+rr(-2,2)*w),V(w,rr(30,190)*(rnd()<.3?1.4:.7),w),rnd(),pick([0x5b6062,0x6b6a63]))}
{const e=at(END),n=150;for(let i=0;i<n;i++){const x=-i*4,z=e.z+18*Math.sin(i*.045)*(i/60);put('box','trim',V(x-2,.55,z),V(4.7,1.5,13),Math.atan2(flatsZ(i+.5)-flatsZ(i-.5),4),0xbfa680);if(i%5===2)for(const s of[-1,1]){put('hex','basalt',V(x,0,z+s*6.6),V(.55,2.4,.55),0,0x565b5e);put('cyl','wood',V(x,2.3,z+s*6.6),V(.07,2.6,.07));put('ball','lamp',V(x,5.1,z+s*6.6),.27)}}}
G.bell=lathe([[0,1],[.18,.98],[.34,.86],[.42,.6],[.5,.3],[.66,.08],[.74,0],[.68,0],[.45,.3],[.3,.8],[0,.9]],28);G.hat=lathe([[.36,0],[.37,.015],[.2,.1],[.07,.25],[.02,.34],[0,.35]],28);
if(D){M.bronze??=mat({keep:true,color:0x6e4a26,metal:.7,rough:.42,scale:1.4,amp:.5,bump:.2});M.stake=mat({keep:true,color:0x34363a,scale:.9,amp:.4,bump:.4});}
// lantern warden: indigo quilted coat, wide cone hat, six-sided basalt shield, tall hooked pole
function warden(p,ry){const g=person(p,ry,0x36406a,1.05,false,true);const hat=mesh(G.hat,M.hatM??=mat({keep:true,color:0x5b4630,side:T.DoubleSide,scale:3,amp:.3}),g);hat.position.y=1.74;if(A)hat.scale.set(.82,.75,.82);hat.rotation.x=.06;
 const sh=mesh(new T.CylinderGeometry(.36,.4,.07,6).rotateX(PI/2),M.stake,g);sh.position.set(0,1.1,-.36);sh.rotation.x=-.12;const bs=mesh(new T.CylinderGeometry(.13,.16,.06,6).rotateX(PI/2),M.bronze,g);bs.position.set(0,1.1,-.42);
 mesh(taper([V(.46,0,.2),V(.46,1.6,.2),V(.46,3,.2),V(.52,3.25,.2),V(.68,3.25,.2),V(.72,3.05,.2)],[.03,.028,.024,.018],40,8),M.wood,g);const l=mesh(new T.SphereGeometry(.12,14,10),M.lamp,g);l.position.set(.72,2.86,.2);const cp=mesh(new T.ConeGeometry(.16,.12,6),M.bronze,g);cp.position.set(.72,3.02,.2);return g}
// leaning basalt stakes roped to a beam
function barricade(c,ry,w=4){const f=(x,y,z)=>V(x,y,z).applyAxisAngle(V(0,1,0),ry).add(c);const n=w*2|0;for(let i=0;i<n;i++){const x=(i-(n-1)/2)*.5;put('hex','stake',f(x,-.2,rr(-.1,.1)-.5),V(.17,rr(2,2.9),.17),ry,0xffffff,.45+rr(-.08,.08),rr(-.1,.1))}put('box','wood',f(0,1,-.02),V(w+.4,.18,.18),ry);put('box','wood',f(0,.35,-.35),V(w,.16,.16),ry)}
function alarmBell(c,ry,k=1){const f=(x,y)=>V(x*k,y*k,0).applyAxisAngle(V(0,1,0),ry).add(c);for(const a of[-1,1])put('cyl','wood',f(a*1.3,0),V(.13*k,4.2*k,.13*k));put('box','wood',f(0,4.2),V(3.3*k,.24*k,.3*k),ry);put('bell','bronze',f(0,2.1),V(1.15*k,1.8*k,1.15*k),ry)}
if(D){for(let t=1.55*PI,i=0;t<END-.1;t+=.21,i++){const o=i%2?1:-1,c=at(t,o*4.7),d=inward(t);barricade(c,Math.atan2(d.x,d.z),3.4);if(i%3===1)alarmBell(at(t+.05,-o*7.9),-t,.8)}
 for(let t=.4;t<END;t+=.33)alarmBell(V((R(t)-1.7)*Math.cos(t),H(t)+WALL+.85,(R(t)-1.7)*Math.sin(t)),-t+PI/2,.75)}
// ---- place camera, walker, colossi for each shot
const look=(p,q,f)=>{cam.position.copy(p);cam.lookAt(q);cam.fov=f;cam.updateProjectionMatrix()};let foc=V(0,0,0);
if(ST){const t=S.t,d=inward(t),sr=V(-d.z,0,d.x);const w=at(t,0);person(w,dirY(t)+(shot==='face'?PI+.08:shot==='cast'?PI+.04:.05),0xe39a2d,1.02,true);
 const c=w.clone().addScaledVector(d,-6.6).addScaledVector(sr,-1.5);c.y+=2.7;look(c,w.clone().addScaledVector(d,16).add(V(0,shot==='night'?3.6:4.1,0)).addScaledVector(sr,-1),58);foc=w.clone().addScaledVector(d,shot==='face'?8:45);if(shot==='face'){const l=new T.PointLight(0xffc890,2.6,5,1.6);l.position.copy(w).addScaledVector(d,-.75).addScaledVector(sr,.75);l.position.y+=2;scene.add(l)}if(shot==='cast'){const pt=(x,z)=>w.clone().addScaledVector(sr,x).addScaledVector(d,z);adult(pt(-.98,.42),dirY(t)+PI+.22,0,1.07,false,true,'captain');adult(pt(.92,.3),dirY(t)+PI-.2,0,.98,false,false,'ringer');const l=new T.PointLight(0xffd2a0,11,9,1.5);l.position.copy(pt(1.3,-1.9));l.position.y+=2.5;scene.add(l);look(pt(.02,-3.05).add(V(0,1.42,0)),pt(.02,0).add(V(0,1.5,0)),37)}
if(shot==='face')look(w.clone().addScaledVector(d,-1.7).addScaledVector(sr,.34).add(V(0,1.55,0)),w.clone().addScaledVector(sr,.66).add(V(0,1.68,0)),48);
 const g=w.clone().addScaledVector(d,shot==='cast'?500:D?(shot==='night'?455:400):shot==='night'?330:345).addScaledVector(sr,shot==='night'?(D?-95:-15):shot==='face'?35:shot==='cast'?-235:D?-85:-28);colossus(g.x,g.z,Math.atan2(-d.x,-d.z)+(shot==='face'?-.95:D?.95:.75),D?1.25:1.12,1,0);const g2=w.clone().addScaledVector(d,760).addScaledVector(sr,300);colossus(g2.x,g2.z,1,1,3);
 if(night)for(let k=0;k<(A?4:9);k++){const q=t-(k*(A?15:9.5)-6)/RS(t),l=new T.PointLight(0xff9640,42,26,1.8);l.position.copy(at(q,(k%2?1:-1)*5.6,3.6));scene.add(l)}
 if(night){const l=new T.PointLight(0xffb060,6,9,1.8);l.position.copy(w).addScaledVector(sr,.7).addScaledVector(d,.3);l.position.y+=2;scene.add(l)}}
if(shot==='city'){look(V(-330,262,735),V(5,52,0),50);colossus(505,-330,-.95,1.5,1);colossus(-560,-330,1.0,1.35,2);colossus(120,-1150,.4,1.1,4)}
if(shot==='flats'){const i=74.3,w=V(-i*4,1.3,flatsZ(i));person(w,PI/2+.1,0xe39a2d,1.02,true);look(V(w.x-7.4,w.y+2.3,w.z+.4),V(w.x+60,w.y+16,w.z+17),64);foc=w.clone().add(V(60,0,0));colossus(-20,565,D?-1.75:-2.1,D?1.08:.95,1);colossus(-420,-420,.9,1.05,3);
 for(let k=0;k<5;k++){const x=w.x+22+k*17+rr(-4,4);person(V(x,1.3,flatsZ(-x/4)+rr(-3.5,3.5)),PI/2+(k%2?PI:0),pick(pc),1)}}
if(shot==='wall'){const t=3.9*PI,p=q=>V(R(q)*Math.cos(q),H(q)+WALL+.86,R(q)*Math.sin(q)),w=p(t),d=p(t-.02).sub(w).normalize(),sr=V(-d.z,0,d.x);person(w.clone().addScaledVector(sr,.3),Math.atan2(d.x,d.z)-.25,0xe39a2d,1.02,true);
 const c=w.clone().addScaledVector(d,-6.4).addScaledVector(sr,-1.3);c.y+=3.1;const inn=V(-w.x,0,-w.z).normalize();look(c,w.clone().addScaledVector(d,42).addScaledVector(inn,15).add(V(0,-3.5,0)),64);foc=w.clone().addScaledVector(d,70);foc.y=20;const o=w.clone().addScaledVector(d,D?390:330).addScaledVector(inn,-85);colossus(o.x,o.z,Math.atan2(-d.x,-d.z)+(D?-.75:.6),D?1.15:1.05,1)}
if(shot==='city')foc=V(0,0,0);
if(D){const cv=document.createElement('canvas');cv.width=cv.height=128;const x=cv.getContext('2d');for(let i=0;i<46;i++){const a=rnd()*TAU,d=rnd()*30,q=rr(14,32),X=64+Math.cos(a)*d,Y=64+Math.sin(a)*d,gr=x.createRadialGradient(X,Y,0,X,Y,q);gr.addColorStop(0,'rgba(255,255,255,.17)');gr.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=gr;x.fillRect(0,0,128,128)}const tx=new T.CanvasTexture(cv);
 const puff=(p,sz,c,o,add)=>{const m=new T.SpriteMaterial({map:tx,color:c,opacity:o,transparent:true,depthWrite:false,rotation:rnd()*TAU,blending:add?T.AdditiveBlending:T.NormalBlending}),q=new T.Sprite(m);q.position.copy(p);q.scale.setScalar(sz);scene.add(q)};
 const burn=(p,k)=>{for(let i=0;i<16;i++)puff(V(p.x+rr(-1.6,1.6)*k,p.y+rnd()*4*k,p.z+rr(-1.6,1.6)*k),rr(1.6,4)*k,new T.Color(1,.3,.05).multiplyScalar(2.2),.55,true);for(let i=0;i<26;i++){const u=i/26;puff(V(p.x+u*u*26*k+rr(-1,1)*k,p.y+(3+u*44)*k,p.z+u*10*k+rr(-1,1)*k),(4+u*22)*k,night?0x0b0d0f:0x17171a,.62*(1-u*.75))}};
 const wd=new T.Vector3();cam.getWorldDirection(wd);const sd2=V(-wd.z,0,wd.x).normalize();
 if(ST){const t=S.t;for(const[m,o,k]of night?[[95,20,.55]]:[[62,-20,.7],[120,27,1.5]])burn(at(t-m/RS(t),o,5),k);const l=new T.PointLight(0xff8434,night?420:380,60,1.8);l.position.copy(at(t-(night?88:58)/RS(t),night?9:-9,7));scene.add(l);
  for(let i=0;i<34;i++)puff(at(t-rr(16,190)/RS(t),rr(-30,30),rr(.4,3)),rr(12,30),night?0x26343c:0x8b8c86,.2)}
 if(shot==='wall')for(const[q,o,k]of[[3.62,8,2],[3.45,-22,2.6],[3.72,-30,1.6]])burn(at(q*PI,o,10),k);
 if(shot==='city')for(const[q,o,k]of[[4.36,10,3],[4.1,-20,3.4],[3.1,10,3],[2.6,-15,2.6],[3.6,20,3]])burn(at(q*PI,o,10),k);
 if(shot==='flats'){burn(at(4.4*PI,10,9),2.6);burn(at(4.28*PI,-20,9),3);for(let i=0;i<30;i++)puff(V(cam.position.x+rr(30,260),rr(1,5),cam.position.z+rr(-90,170)),rr(22,60),0x8a6c58,.17)}
 if(A&&shot!=='city'){const n=150,P=new Float32Array(n*3);for(let i=0;i<n;i++){const d=rr(2.5,26),b=cam.position.clone().addScaledVector(wd,d).addScaledVector(sd2,rr(-1,1)*d*.8);b.y+=rr(-.4,.6)*d;P.set([b.x,b.y,b.z],i*3)}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));const q=new T.Points(g,new T.PointsMaterial({color:new T.Color(1,.42,.1).multiplyScalar(3),size:.05,map:tx,transparent:true,blending:T.AdditiveBlending,opacity:.9,depthWrite:false}));q.frustumCulled=false;scene.add(q)}
 if(shot!=='city'){const n=1700,P=new Float32Array(n*6);for(let i=0;i<n;i++){const d=rr(3.5,42),o=rr(-1,1)*d*1.2,y=rr(-.8,.9)*d,b=cam.position.clone().addScaledVector(wd,d).addScaledVector(sd2,o);b.y+=y;const l=rr(.35,.8);P.set([b.x,b.y,b.z,b.x+l*.16*sd2.x,b.y+l,b.z+l*.16*sd2.z],i*6)}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));const q=new T.LineSegments(g,new T.LineBasicMaterial({color:0xb4bec4,transparent:true,opacity:A?(night?.2:.3):night?.1:.15,depthWrite:false}));q.frustumCulled=false;scene.add(q);rainObj=q}}
if(D){if(ST)for(const[m,o,a]of[[9,-3.4,.2],[15,3.6,-.3],[24,-3.8,0],[34,3.2,.2]]){const q=S.t-m/RS(S.t);warden(at(q,o),dirY(q)+a)}
 if(shot==='wall')for(const m of[11,24,40]){const q=3.9*PI-m/R(3.9*PI);const a=q-.02;warden(V((R(q)+1.6)*Math.cos(q),H(q)+WALL+.86,(R(q)+1.6)*Math.sin(q)),Math.atan2(Math.cos(q),Math.sin(q)))}
 if(shot==='flats')for(const[m,o]of[[9,3.6],[18,-3.4],[30,3.4]]){const x=cam.position.x+8+m;warden(V(x,1.3,flatsZ(-x/4)+o),PI/2)}}
flush();sun.target.position.copy(foc);sun.position.copy(foc).addScaledVector(sunD,1200);
// ---- HUD
if(shot==='city'){document.getElementById('hud').hidden=true;document.getElementById('title').hidden=false}else{document.querySelector('#place b').textContent=S.name;document.querySelector('#place span').textContent=S.sub;
 const x=document.getElementById('map').getContext('2d');x.translate(150,150);const k=.335;x.lineWidth=7;x.strokeStyle='#8c9aa0';x.beginPath();for(let t=0;t<=END;t+=.03)x.lineTo(R(t)*k*Math.cos(t),R(t)*k*Math.sin(t));x.stroke();x.lineWidth=3;x.strokeStyle='#f0d9ac';x.beginPath();for(let t=1.4*PI;t<=END;t+=.03)x.lineTo(RS(t)*k*Math.cos(t),RS(t)*k*Math.sin(t));x.stroke();x.fillStyle='#ffc65c';x.beginPath();x.arc(0,0,7,0,TAU);x.fill();
 const P=shot==='flats'?V(-304,0,300):shot==='wall'?V(R(3.9*PI)*Math.cos(3.9*PI),0,R(3.9*PI)*Math.sin(3.9*PI)):at(S.t);x.fillStyle='#ff7a3c';x.strokeStyle='#fff';x.beginPath();x.arc(P.x*k,P.z*k,9,0,TAU);x.fill();x.stroke()}
// ---- render
const rt=new T.WebGLRenderTarget(innerWidth,innerHeight,{type:T.HalfFloatType,samples:4});const comp=new EffectComposer(ren,rt);comp.addPass(new RenderPass(scene,cam));
// (ambient occlusion pass is not available in this three.js version)
let ink=null;if(A){const W=innerWidth,Hh=innerHeight,nt=new T.WebGLRenderTarget(W,Hh,{type:T.HalfFloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter});nt.depthTexture=new T.DepthTexture(W,Hh,T.FloatType);const nm=new T.MeshNormalMaterial({side:T.DoubleSide});
 const e=new ShaderPass({uniforms:{tDiffuse:{value:null},tN:{value:null},tD:{value:null},px:{value:new T.Vector2(1/W,1/Hh)},c:{value:new T.Color(night?0x070818:0x1d0f1c)}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec2 v;uniform sampler2D tDiffuse,tN,tD;uniform vec2 px;uniform vec3 c;float z(vec2 u){float d=texture2D(tD,u).r*2.-1.;return 2.*.3*9000./(9000.3-d*(8999.7));}vec3 n(vec2 u){return texture2D(tN,u).xyz*2.-1.;}void main(){float o=z(v);vec2 a=vec2(px.x,0.)*1.15,b=vec2(0.,px.y)*1.15;float l=abs(z(v+a)+z(v-a)-2.*o)+abs(z(v+b)+z(v-b)-2.*o);float e1=smoothstep(.035,.09,l/o)*mix(1.,.16,smoothstep(25.,220.,o));vec3 q=n(v);float k=(1.-dot(q,n(v+a)))+(1.-dot(q,n(v+b)));float e2=smoothstep(.35,.8,k)*exp(-o*.014)*.85;vec4 t=texture2D(tDiffuse,v);if(o>5000.)e2=0.;gl_FragColor=vec4(mix(t.rgb,c,clamp(max(e1,e2),0.,1.)*.92),t.a);}'});e.uniforms.tN.value=nt.texture;e.uniforms.tD.value=nt.depthTexture;comp.addPass(e);
 ink=()=>{const hid=[];scene.traverse(o=>{if((o.isSprite||o.isLineSegments||o.isPoints||o===sky||o.material?.transparent)&&o.visible){o.visible=false;hid.push(o)}});scene.overrideMaterial=nm;ren.setRenderTarget(nt);ren.setClearColor(0x8080ff,1);ren.clear();ren.render(scene,cam);ren.setRenderTarget(null);scene.overrideMaterial=null;for(const o of hid)o.visible=true}}
comp.addPass(new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),night?.26:.12,.6,night?1:1.1));comp.addPass(new OutputPass());
const base={fc:scene.fog.color.clone(),fog:S.fd,exp:ren.toneMappingExposure},btn=document.getElementById('rain');
function draw(){ink?.();comp.render()}
function setRain(on){wetU.value=on?1:0;if(rainObj)rainObj.visible=on;scene.fog.density=base.fog*(on?1:.72);scene.fog.color.copy(base.fc);if(A&&on){const l=(base.fc.r*.3+base.fc.g*.55+base.fc.b*.15);scene.fog.color.lerp(new T.Color(l*.34,l*.45,l*.6),.85)}ren.toneMappingExposure=base.exp*(on?(A?.92:1):1.1);if(A)sun.intensity=S.sunI*(on?.5:1);btn.textContent=on?'גשם: פועל':'גשם: כבוי';btn.setAttribute('aria-pressed',on);draw()}
if(D){btn.hidden=false;btn.onclick=()=>setRain(!wetU.value);addEventListener('keydown',e=>{if(e.code==='KeyG'&&!e.repeat)setRain(!wetU.value)});setRain(Q.get('rain')!=='0')}else draw();
document.title='READY '+ren.info.render.triangles;console.log('READY');
