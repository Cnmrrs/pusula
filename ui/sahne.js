'use strict'
// Başlangıç sayfasının zemini: günün saatine göre renk değiştiren eşyükselti haritası ya da kullanıcının fotoğrafı.
;(() => {
  const FS = `#version 300 es
precision highp float;uniform vec2 uB;uniform float uT;out vec4 o;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float gr(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*gr(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.46;}return s;}
vec3 P(int i,float t){ // gece, şafak, gün, akşam
 vec3 g[4],s[4],n[4],k[4];
 g[0]=vec3(.035,.07,.17);s[0]=vec3(.05,.19,.32);n[0]=vec3(.10,.36,.43);k[0]=vec3(.36,.33,.52);
 g[1]=vec3(.16,.23,.42);s[1]=vec3(.35,.42,.60);n[1]=vec3(.78,.60,.64);k[1]=vec3(.99,.82,.67);
 g[2]=vec3(.02,.32,.42);s[2]=vec3(.07,.53,.58);n[2]=vec3(.42,.78,.72);k[2]=vec3(.96,.88,.68);
 g[3]=vec3(.17,.09,.29);s[3]=vec3(.47,.15,.38);n[3]=vec3(.88,.34,.31);k[3]=vec3(.99,.70,.38);
 float w[4];w[0]=max(smoothstep(20.,22.5,t),1.-smoothstep(3.5,6.,t));w[1]=smoothstep(3.5,6.,t)*(1.-smoothstep(7.5,10.,t));w[2]=smoothstep(7.5,10.,t)*(1.-smoothstep(15.5,18.,t));w[3]=smoothstep(15.5,18.,t)*(1.-smoothstep(20.,22.5,t));
 vec3 c=vec3(0);for(int j=0;j<4;j++)c+=w[j]*(i==0?g[j]:i==1?s[j]:i==2?n[j]:k[j]);return c;}
void main(){vec2 p=gl_FragCoord.xy/uB.y;float d=fb(p*1.9+vec2(3.1,7.7)+.9*vec2(fb(p*1.3),fb(p*1.3+5.)));float b=d*13.,f=fract(b),i=floor(b);
 float s=clamp((i/13.-.2)/.62,0.,1.);vec3 c=s<.4?mix(P(0,uT),P(1,uT),s/.4):s<.68?mix(P(1,uT),P(2,uT),(s-.4)/.28):mix(P(2,uT),P(3,uT),min((s-.68)/.2,1.));
 c*=.93+.1*f;float w=fwidth(b);float l=1.-smoothstep(0.,1.6*w,min(f,1.-f));c=mix(c,mix(c*1.45,vec3(1),.18),l*.55);
 vec2 y=p-vec2(uB.x/uB.y*.76,.3);float r=length(y),a=atan(y.y,y.x);float q=fwidth(r);float h=0.;h+=1.-smoothstep(0.,q*1.3,abs(r-.21));h+=1.-smoothstep(0.,q*1.3,abs(r-.165));float dl=abs(fract(a/6.28318*36.)-.5);h+=step(.455,dl)*step(.165,r)*step(r,.21);h+=(1.-smoothstep(0.,q*1.2,abs(y.x)*step(abs(y.y),.27)+step(.27,abs(y.y))))*.7+(1.-smoothstep(0.,q*1.2,abs(y.y)*step(abs(y.x),.27)+step(.27,abs(y.x))))*.7;
 o=vec4(mix(c,vec3(1),clamp(h,0.,1.)*.3),1);}`
  let gl = null, u = {}, foto = { no: 0, img: null }
  const tuvaller = new Set()
  // Bütün başlangıç sayfaları tek WebGL bağlamını paylaşır, resim çizilince bağlam boş durur.
  function kur() {
    gl = new OffscreenCanvas(8, 8).getContext('webgl2', { antialias: false })
    const p = gl.createProgram()
    for (const [t, s] of [[gl.VERTEX_SHADER, '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0,1);}'], [gl.FRAGMENT_SHADER, FS]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h) }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); gl.useProgram(p)
    u = { uB: gl.getUniformLocation(p, 'uB'), uT: gl.getUniformLocation(p, 'uT') }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  }
  function ciz(c) {
    const o = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(c.clientWidth * o), h = Math.round(c.clientHeight * o), a = D?.ayarlar
    if (!w || !h) return
    const n = new Date(), saat = n.getHours() + Math.floor(n.getMinutes() / 10) / 6, f = a?.arka === 'foto' && foto.no === a.arkaNo && foto.img
    if (a?.arka === 'foto' && foto.no !== a.arkaNo) { foto = { no: a.arkaNo, img: null }; P.sor('arka').then((v) => { if (!v) return; const g = new Image(); g.onload = () => { foto.img = g; tuvaller.forEach(ciz) }; g.src = v }) }
    const k = [w, h, saat, f ? foto.no : 0].join()
    if (c.anahtar === k) return
    c.anahtar = k; c.width = w; c.height = h
    const x = c.getContext('2d')
    if (f) { const s = Math.max(w / f.width, h / f.height); return x.drawImage(f, (w - f.width * s) / 2, (h - f.height * s) / 2, f.width * s, f.height * s) }
    if (!gl || gl.isContextLost()) kur()
    gl.canvas.width = w; gl.canvas.height = h; gl.viewport(0, 0, w, h)
    gl.uniform2f(u.uB, w, h); gl.uniform1f(u.uT, saat); gl.drawArrays(gl.TRIANGLES, 0, 3)
    x.drawImage(gl.canvas, 0, 0)
    gl.canvas.width = gl.canvas.height = 8
  }
  const izle = new ResizeObserver((l) => l.forEach((x) => { if (x.target.isConnected) { tuvaller.add(x.target); ciz(x.target) } else tuvaller.delete(x.target) }))
  window.sahne = () => { const c = el('canvas', { className: 'sahne' }); c.setAttribute('aria-hidden', 'true'); c.ciz = () => ciz(c); izle.observe(c); return c }
})()
