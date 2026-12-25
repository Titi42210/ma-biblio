import { lumiere, maintenant } from './heures.js';
// Une image peinte rendue vivante : flammes, halos, neige, pluie, feuilles, poussière dorée. Tout est en WebGL.
const FOND = `#version 300 es
precision highp float; in vec2 c; out vec4 s; uniform sampler2D a,b; uniform vec2 ra,rb,ec; uniform vec4 vue,fen,feu; uniform vec3 piece,ciel; uniform float t,m,z,genre,ombre,haut;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float chaud(vec3 k){return smoothstep(.5,.95,dot(k,vec3(.4,.45,.15)))*smoothstep(.12,.42,k.r-k.b);}
float dans(vec4 r,vec2 u,float d){vec2 q=smoothstep(r.xy-d,r.xy+d,u)*(1.-smoothstep(r.zw-d,r.zw+d,u));return q.x*q.y;}
// le foyer peint reste fixe : seules les flammes, dessinées ici, montent et dansent derrière les bûches (b : masque)
vec3 flammes(vec3 k,vec2 u){
 vec2 p=vec2((u.x-feu.x)/feu.z,(feu.y-u.y)/feu.w); if(p.y<-1.2||p.y>1.9||abs(p.x)>1.7)return k;
 float y=max(p.y,0.),l=y*feu.w*ec.y/(feu.z*ec.x),x=p.x+(n(vec2(p.x*1.4+4.,l*.9-t*1.7))-.5)*.75*y+(n(vec2(p.x*4.,l*2.4-t*3.4))-.5)*.22*y;
 float e=pow(max(0.,1.-x*x),.8)*(.34+.95*n(vec2(x*2.9+sin(t*.31)*.6,t*.85))*(.7+.3*n(vec2(t*1.9,x*2.)))),j=n(vec2(x*4.4,l*1.7-t*3.6))*.62+n(vec2(x*9.,l*3.4-t*5.4))*.38;
 float i=(e*1.12-y-(j-.5)*.75*smoothstep(.02,.5,y))/(.2+.5*e),a=smoothstep(0.,.42,i)*smoothstep(-.24,-.04,p.y);
 vec3 q=mix(vec3(.93,.3,.04),vec3(1.,.62,.16),smoothstep(.08,.5,i));q=mix(q,vec3(1.,.93,.72),smoothstep(.42,1.05,i));
 float g=exp(-dot(p*vec2(1.,.9)-vec2(0.,.3),p*vec2(1.,.9)-vec2(0.,.3))*2.6)*(.8+.4*n(vec2(t*2.3,1.)));
 return mix(k+vec3(.42,.17,.03)*g*.55,q,a*.96*texture(b,u).r);}
void main(){
 vec2 u=vue.xy+c*vue.zw; vec2 fo=(u-feu.xy)*vec2(1.,ec.y/ec.x)/max(feu.z,1e-4); float f=feu.z>0.?exp(-dot(fo,fo)*.09):0.;
 vec3 k=mix(texture(a,u).rgb,texture(b,u).rgb,m), g=mix(textureLod(a,u,5.5).rgb,textureLod(b,u,5.5).rgb,m);
 float v=n(u*vec2(5.,7.)+vec2(t*.9,t*2.1))*.6+n(u*vec2(9.,6.)-vec2(t*2.3,t*5.1))*.4-.5; if(haut>.5)v=0.;
 float v2=n(vec2(t*1.7,3.))+n(vec2(t*4.7,8.))*.5-.75;
 k*=1.+chaud(k)*v*.38*(1.-f)+f*v2*.2; if(feu.z>0.)k=flammes(k,u); k+=g*smoothstep(.05,.4,g.r-g.b)*(.1+v2*.2);
 if(haut<.5){float e=clamp(chaud(k)*1.15+f*.9,0.,1.),q=dans(fen,u,.004)*smoothstep(.1,.36,dot(k,vec3(.33)))*(1.-smoothstep(genre>2.5?.6:.1,genre>2.5?.9:.32,k.r-k.b));k*=mix(mix(piece,vec3(1.),e*step(piece.r,1.)),ciel,q);}
 vec3 k0=mix(texture(a,u).rgb,texture(b,u).rgb,m); float w=dans(fen,u,.004)*smoothstep(.16,.34,dot(k0,vec3(.33))); if(genre>1.1&&genre<1.4)w*=smoothstep(.0,.08,k0.b-k0.r);
 if(genre>.5&&w>0.){vec2 p=u*vec2(1.,ec.y/ec.x);float q=0.;
  for(float i=0.;i<4.;i++){float e=26.+i*17.;vec2 o=p*e;
   if(genre<1.5){o.y-=t*(1.5+i*.45);o.x+=sin(t*.5+i+o.y*.35)*.5;vec2 j=floor(o);vec2 r=vec2(h(j+i),h(j+i+7.))*.6+.2;q+=smoothstep(.17,.03,length(fract(o)-r))*step(.52,h(j+i*3.))*(.95-i*.16);}
   else if(genre<2.5){o.x*=2.6;o.y=o.y*.32-t*(4.5+i);vec2 j=floor(o);q+=smoothstep(.09,.0,abs(fract(o.x)-.5))*smoothstep(0.,.5,fract(o.y))*step(.7,h(j+i))*.34;}
   else{o*=.5;o.y-=t*(.5+i*.14);o.x+=sin(t*.7+i*2.+o.y)*.6;vec2 j=floor(o),r=fract(o)-.5;float z=t*(1.+h(j))+h(j)*6.;r=mat2(cos(z),-sin(z),sin(z),cos(z))*r;float l=smoothstep(.13,.07,length(r*vec2(1.,1.9)))*step(.8,h(j+i));k=mix(k,vec3(.86,.42+.25*h(j),.1),l*w);}}
  k=mix(k,vec3(genre<1.5?1.:.8,genre<1.5?1.:.88,1.),clamp(q,0.,1.)*w);}
 if(vue.z>1.){vec2 w2=vec2(c.x,.5+(c.y-.5)*.55);vec3 l=vec3(0.);for(int i=0;i<49;i++){vec2 o=w2+(vec2(float(i%7),float(i/7))-3.)*.023;l+=mix(textureLod(a,o,5.).rgb,textureLod(b,o,5.).rgb,m);}float d=.09;k=mix(l/49.*.5*(haut<.5?piece:vec3(1.)),k,smoothstep(0.,d,u.x)*(1.-smoothstep(1.-d,1.,u.x)));}
 float bas=smoothstep(.62,1.05,c.y);k*=1.-.5*bas*ombre;k*=1.-.32*smoothstep(.45,.95,length((c-.5)*vec2(.9,1.1)));
 k*=1.-.42*smoothstep(.3,.02,c.y)*step(.99,ombre)*(1.-step(.001,haut));s=vec4(k*z,1.);}`;
const POINTS = `#version 300 es
in vec4 g; uniform float t,px,force; uniform vec4 vue,source; out float o; float e(float x){return fract(sin(x*127.1)*43758.5);}
void main(){float d=mix(9.,3.2,source.w>0.?1.:0.)*(.7+g.z*.7),v=fract(t/d+g.w),i=floor(t/d+g.w);vec2 r=vec2(e(g.x+i*.37),e(g.y+i*.73)),p;
 if(source.w>0.){p=vec2(source.x+(r.x-.5)*source.z+sin(v*4.+g.w*9.)*.05*v+(r.x-.5)*.5*v*v,source.y-v*(.25+.4*r.y));p=(p-vue.xy)/vue.zw;}
 else p=vec2(r.x+sin(t*.12+g.w*20.)*.05,r.y-v*.12);
 o=sin(v*3.1416)*(.55+.45*sin(t*3.+g.w*40.))*force;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);gl_PointSize=px*(source.w>0.?6.+22.*g.z*g.z:3.+9.*g.z*g.z);}`;
const GRAIN = `#version 300 es
precision mediump float; in float o; out vec4 s; void main(){vec2 p=gl_PointCoord-.5;float r=length(p),b=exp(-r*r*70.)+exp(-r*r*16.)*.28+max(0.,1.-abs(p.x*p.y)*900.)*exp(-r*r*34.)*.35;s=vec4(vec3(1.,.82,.5)*b*o*smoothstep(.5,.35,r),0.);}`;
const TITRE = `#version 300 es
precision mediump float; in vec2 c; out vec4 s; uniform sampler2D a; uniform float o; void main(){s=texture(a,c)*o;}`;
const PLEIN = `#version 300 es
in vec2 q; out vec2 c; uniform vec4 r; void main(){c=q;vec2 p=r.xy+q*r.zw;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);}`;

export class Tableau {
  constructor(canvas) {
    this.c = canvas; const g = this.g = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); this.calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const prog = (v, f) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(x)); g.attachShader(p, x); } g.linkProgram(p); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); } return { p, u }; };
    this.fond = prog(PLEIN, FOND); this.points = prog(POINTS, GRAIN); this.texte = prog(PLEIN, TITRE);
    const vao = (d, n, prg, nom) => { const v = g.createVertexArray(); g.bindVertexArray(v); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(d), g.STATIC_DRAW); for (const p of prg) { const l = g.getAttribLocation(p.p, nom); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, n, g.FLOAT, false, 0, 0); } return v; };
    this.carre = vao([0, 0, 1, 0, 0, 1, 1, 1], 2, [this.fond, this.texte], 'q'); this.nuee = vao(Array.from({ length: 360 }, Math.random), 4, [this.points], 'g');
    this.x = 0.5; this.zoom = 1; this.lum = 1; this.melange = 0; this.images = new Map(); this.debut = performance.now(); this.boucle = this.boucle.bind(this);
  }
  texture(s, mips) { const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !mips); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, s); if (mips) g.generateMipmap(g.TEXTURE_2D); for (const [n, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, mips ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, n, v); return t; }
  async charger(src) { if (!this.images.has(src)) this.images.set(src, (async () => { const i = new Image(); i.src = src; await i.decode(); return { t: this.texture(i, true), l: i.naturalWidth, h: i.naturalHeight }; })()); return this.images.get(src); }
  // scene : { a, b, x, fen, genre, feu, source, force, ombre }
  async montrer(scene, ms = 0) {
    const a = await this.charger(scene.a), b = scene.b ? await this.charger(scene.b) : a;
    if (ms && this.ia) await this.anime(ms / 2, k => this.lum = 1 - k);
    this.scene = scene; this.ia = a; this.ib = b; this.melange = 0; this.zoom = 1; this.x = scene.x ?? 0.5; this.cy = 0.5; this.cx = null; if (ms) await this.anime(ms / 2, k => this.lum = k); this.lum = 1;
    for (const [k, p] of this.images) if (k !== scene.a && k !== scene.b) { this.images.delete(k); p.then(i => this.g.deleteTexture(i.t)); }
  }
  anime(ms, f) { return new Promise(ok => { const d = performance.now(), pas = () => { const k = Math.min(1, (performance.now() - d) / (this.calme ? 1 : ms)); f(k * k * (3 - 2 * k)); k < 1 ? requestAnimationFrame(pas) : ok(); }; pas(); }); }
  jouer() { if (!this.joue) { this.joue = true; requestAnimationFrame(this.boucle); } }
  arreter() { this.joue = false; }
  boucle() { if (!this.joue) return; if (!document.hidden) this.dessiner((performance.now() - this.debut) / 1000); requestAnimationFrame(this.boucle); }
  vue(t = 0) { // la portion d'image visible
    const { l, h } = this.ia, L = this.c.clientWidth || innerWidth, H = this.c.clientHeight || innerHeight, e = Math.min(Math.max(L / l, H / h), H / h / (this.scene.mini ?? 0.8)) * this.zoom * (this.calme ? 1.02 : 1.03 + 0.012 * Math.sin(t * 0.22)), vl = L / l / e, vh = H / h / e, b = (v, m) => m > 1 ? (1 - m) / 2 : Math.max(0, Math.min(1 - m, v));
    const cx = this.cx ?? this.x, cy = this.scene.cadre ?? 0.5; return [this.cx === null || this.cx === undefined ? b(this.x * (1 - vl) + 0.004 * Math.sin(t * 0.17), vl) : b(cx - vl / 2, vl), b((this.cx === null || this.cx === undefined ? cy : this.cy) - vh / 2, vh), vl, vh];
  }
  dessiner(t) {
    if (!this.ia) return; if (this.calme) t = 3; const g = this.g, c = this.c, k = Math.min(devicePixelRatio || 1, 2), W = Math.round(c.clientWidth * k), H = Math.round(c.clientHeight * k); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } g.viewport(0, 0, W, H);
    const s = this.scene, v = this.vue(t), f = this.fond.u; g.disable(g.BLEND); g.useProgram(this.fond.p); g.bindVertexArray(this.carre); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, this.ib.t); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.ia.t);
    g.uniform1i(f.a, 0); g.uniform1i(f.b, 1); g.uniform4f(f.r, 0, 0, 1, 1); g.uniform4f(f.vue, ...v); g.uniform4f(f.fen, ...(s.fen || [2, 2, 3, 3])); g.uniform4f(f.feu, ...(s.feu || [0, 0, 0, 0])); g.uniform2f(f.ec, this.ia.l, this.ia.h); g.uniform1f(f.t, t); g.uniform1f(f.m, this.melange); g.uniform1f(f.z, this.lum); g.uniform1f(f.genre, { neige: 1, nuit: 1.25, pluie: 2, feuilles: 3 }[s.genre] || 0); g.uniform1f(f.ombre, s.ombre ?? 1); g.uniform1f(f.haut, s.source ? 1 : 0); const j = lumiere(this.heure ?? maintenant()); g.uniform3f(f.piece, ...j.slice(0, 3)); g.uniform3f(f.ciel, ...(s.genre === 'nuit' ? j.slice(0, 3) : j.slice(3))); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); const p = this.points.u; g.useProgram(this.points.p); g.bindVertexArray(this.nuee); g.uniform1f(p.t, t); g.uniform1f(p.px, k); g.uniform1f(p.force, (s.force ?? 0.4) * this.lum); g.uniform4f(p.vue, ...v); g.uniform4f(p.source, ...(s.source || [0, 0, 0, 0])); g.drawArrays(g.POINTS, 0, s.source ? 90 : 50);
    for (const q of this.calques || []) { if (!q.o) continue; const o = this.texte.u; g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.useProgram(this.texte.p); g.bindVertexArray(this.carre); g.bindTexture(g.TEXTURE_2D, q.t); g.uniform1i(o.a, 0); g.uniform1f(o.o, q.o); g.uniform4f(o.r, q.x, q.y + (q.dy || 0), q.l, q.h); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
    if (this.titre) { const o = this.texte.u, l = Math.min(0.92 * W, 640 * k, H * 0.62), h = l * this.titre.ratio; g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.useProgram(this.texte.p); g.bindVertexArray(this.carre); g.bindTexture(g.TEXTURE_2D, this.titre.t); g.uniform1i(o.a, 0); g.uniform1f(o.o, this.titre.o * this.lum); g.uniform4f(o.r, (W - l) / 2 / W, this.titre.y - (1 - this.titre.o) * 0.012, l / W, h / H); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
  }
}
