'use strict'
// Cam motoru: damlaların birleşik uzaklık alanını çizer ve sayfanın canlı görüntüsünü kenarlarda mercek gibi büker.
window.camMotor = function (tuval) {
  const N = 40
  const gl = tuval.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' })
  const VS = '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0,1);}'
  const FS = `#version 300 es
precision highp float;const int N=${N};
uniform vec2 uB,uM;uniform vec4 uS[N];uniform vec4 uR[N];uniform vec4 uT[N];uniform int uN;
uniform float uK,uG,uD,uL,uMod;uniform vec4 uP,uC;uniform vec3 uV;uniform float uY;uniform sampler2D uX;out vec4 o;
vec3 ark(vec2 p,float l){vec2 q=(p-uP.xy)/uP.zw;return textureLod(uX,clamp(q,uC.xy,uC.zw),max(0.,l+uL)).rgb;}
float kutu(vec2 p,int i){vec4 s=uS[i];float r=uR[i].x;vec2 q=abs(p-s.xy)-s.zw+r;return min(max(q.x,q.y),0.)+length(max(q,0.))-r;}
float D(vec2 p){float d=1e5;for(int i=0;i<uN;i++){float b=kutu(p,i);float k=min(uK,min(uS[i].z,uS[i].w)*1.1+1.);float h=max(k-abs(d-b),0.)/k;d=min(d,b)-h*h*k*.25;}return d;}
// Yağmur: camda duran küçük boncuklar ve aşağı süzülen damlalar. Her damla altındaki görüntüyü ters büken küçük bir mercektir.
vec3 rs(vec2 q){vec3 a=fract(vec3(q.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yxz+33.33);return fract((a.xxy+a.yzz)*a.zyx);}
vec3 yag(vec2 p,float px){
 vec2 g=p/(15.*px),k=floor(g),f=fract(g)-.5;vec3 h=rs(k);float y=fract(h.z+uY*.045),r=(.13+.2*h.x)*smoothstep(0.,.15,y)*smoothstep(1.,.7,y)*step(.42,h.y);
 vec2 v=f-(h.xy-.5)*.4;float m=r>.01?smoothstep(r,r*.55,length(v)):0.;vec3 s=vec3(v/max(r,.01)*m,m);
 float w=44.*px,b=170.*px,x=floor(p.x/w);vec3 c=rs(vec2(x,7.));float yy=p.y/b-uY*(.10+.12*c.x)+c.y*9.,n=floor(yy);vec3 e=rs(vec2(x,n+31.));
 if(e.z>.45){float t=fract(yy),dy=(t-.72)*b,dx=(fract(p.x/w)-.5-(e.x-.5)*.5)*w+sin(p.y/(26.*px)+e.y*6.)*2.*px,R=(3.2+3.*e.y)*px;vec2 q=vec2(dx,dy*(dy>0.?1.:.62));float z=smoothstep(R,R*.6,length(q));s=mix(s,vec3(q/R*z,z),z);
  float iz=smoothstep(R*.55,0.,abs(dx))*step(dy,0.)*smoothstep(-.62*b,0.,dy)*.35;s.x+=dx/R*iz*(1.-z);s.z=max(s.z,iz*.5);}
 return s;}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uB.y-gl_FragCoord.y);float d=D(p),px=uD;
 if(d>17.*px){o=vec4(0);return;}
 float en=1e5,vv=0.,ac=0.,pn=0.,tw=0.;vec4 tn=vec4(0);
 for(int i=0;i<uN;i++){float bb=kutu(p,i);float we=exp(-max(bb+8.*px,0.)/(9.*px))+1e-4;tw+=we;ac+=we*uR[i].z;pn+=we*uR[i].w;tn+=we*vec4(uT[i].rgb*uT[i].a,uT[i].a);if(bb<en){en=bb;vv=uR[i].y;}}
 ac/=tw;pn/=tw;tn/=tw;tn.rgb/=max(tn.a,.001);
 float ga=mix(.36,.20,ac)*exp(-max(D(p-vec2(0,5.*px)),0.)/(8.*px))*smoothstep(17.*px,4.*px,d);
 vec4 c=vec4(0,0,0,ga);
 if(d<1.5*px){
  vec2 e=vec2(1.2*px,0);vec2 n=vec2(D(p+e.xy)-D(p-e.xy),D(p+e.yx)-D(p-e.yx));n/=max(length(n),.001);
  float t=clamp(-d/(23.*px),0.,1.),b=1.-sqrt(max(0.,1.-(1.-t)*(1.-t))),iz=smoothstep(0.,.75,t),al=1.;vec3 r;
  if(uMod>.5){r=mix(vec3(.065,.105,.12),vec3(.93,.96,.97),ac);al=uMod>1.5?1.:.86;}
  else{
   vec3 yg=uY>0.?yag(p,px)*smoothstep(0.,.3,t):vec3(0);
   float bk=b*74.*px*uG,l=.9+log2(px)+(1.2+2.8*pn)*(1.-b);
   l=mix(l,.6+log2(px),yg.z);vec2 yk2=yg.xy*30.*px;
   r.r=ark(p-n*bk*.90-yk2,l).r;r.g=ark(p-n*bk-yk2,l).g;r.b=ark(p-n*bk*1.11-yk2,l).b;
   vec3 g=ark(p,6.+log2(px));float L=dot(g,vec3(.3,.59,.11)),lr=dot(r,vec3(.3,.59,.11));r=mix(vec3(lr),r,1.22);
   vec3 ko=mix(r,r*g*.4+vec3(.01,.03,.036),mix(.12,.62,smoothstep(.1,.6,L))*mix(.4,1.,iz)*mix(1.,1.3,pn))*mix(1.,.88,iz)+.018;
   vec3 ay=mix(r,vec3(1),mix(.16,.56,iz)+.22*pn*iz)*mix(vec3(.90,.955,.97),vec3(.975,.99,1.),iz);r=mix(ko,ay,ac);
   {float eg=length(yg.xy);r+=yg.z*(.55*smoothstep(.25,.8,dot(yg.xy,vec2(-.55,-.83)))+.10*smoothstep(.3,.9,dot(yg.xy,vec2(.4,.9))))-yg.z*smoothstep(.55,1.,eg)*mix(.16,.26,ac);}
  }
  r=mix(r,r*.5+tn.rgb*mix(.42,.5,ac),tn.a*mix(1.,.7,iz*pn));
  vec2 LG=normalize(vec2(-.55,-.83)),LM=normalize(uM-p+.01);float yk=exp(-length(uM-p)/(260.*px));
  float rim=exp(-abs(d+1.3*px)/(1.15*px)),ic=pow(1.-t,3.);vec3 kn=mix(vec3(0),vec3(.10,.22,.27),ac);
  float sp=pow(max(dot(n,LG),0.),2.2)+.55*pow(max(dot(n,-LG),0.),3.)+yk*1.1*pow(max(dot(n,LM),0.),2.);
  r+=rim*(.16+.95*sp)*(uMod>1.5?.35:1.)+ic*sp*.16;r-=ic*.10*pow(max(dot(n,vec2(0,1)),0.),2.);
  r-=kn*exp(-abs(d+3.4*px)/(2.6*px))*(.55+.45*max(dot(n,vec2(.3,.9)),0.));
  r=mix(r,r*.5+uV*mix(.42,.55,ac),vv*.8);
  float ko2=1.-smoothstep(-.8*px,.8*px,d);c=mix(c,vec4(clamp(r,0.,1.)*al,al),ko2);
 }
 o=c;}`
  // Sekme geçişi: eski sayfa donar, yenisi imleçten büyüyen bir damlanın içinden görünür. Damlanın kenarı eski sayfayı büker.
  const FG = `#version 300 es
precision highp float;uniform vec2 uB;uniform vec3 uG;uniform vec4 uP,uC,uA;uniform vec4 uF;uniform float uD,uK,uT;uniform sampler2D uX;out vec4 o;
vec3 al(vec2 p){return textureLod(uX,clamp((p-uP.xy)/uP.zw,uC.xy,uC.zw),0.).rgb;}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uB.y-gl_FragCoord.y),q=abs(p-uA.xy-uA.zw*.5)-uA.zw*.5+uK;
 float ic=1.-smoothstep(-.5,.5,min(max(q.x,q.y),0.)+length(max(q,0.))-uK);if(ic<=0.){o=vec4(0);return;}
 if(uF.z>0.&&all(greaterThan(p,uF.xy))&&all(lessThan(p,uF.xy+uF.zw))){o=vec4(0);return;} // yüzen uygulama hep görünür
 if(uG.z<=0.){o=vec4(al(p),1)*ic;return;}
 vec2 v=p-uG.xy;float d=length(v)-uG.z,px=uD,kk=1.,F=.8*px;vec2 n=v/max(length(v),.01);
 if(uT>1.5){float a1=p.x/(190.*px)+uG.x,a2=p.x/(83.*px)-uG.x*1.5,A=min(uG.z,30.*px);kk=uT-2.;F=26.*px;d=p.y-uG.y-uG.z+F+A*(1.+.62*sin(a1)+.38*sin(a2));n=normalize(vec2(A*(.62*cos(a1)/(190.*px)+.38*cos(a2)/(83.*px)),1.));} // yenileme: dalgalı su perdesi yukarıdan iner
 else if(uT>.5){d=-d;n=-n;} // kapanış: eski sayfa damlanın içinde kalır
 float e=exp(-max(d,0.)/(50.*px)),b=e*46.*px*kk;
 vec3 r=vec3(al(p-n*b*.88).r,al(p-n*b).g,al(p-n*b*1.14).b)+e*.08*kk;
 float yon=.45+.55*abs(dot(n,normalize(vec2(-.55,-.83))));
 r+=(uT>1.5?exp(-abs(d-3.*px)/(5.*px))*.34*kk:exp(-abs(d-1.5*px)/(1.6*px))*.75)*yon;
 float g=exp(min(d,0.)/(9.*px))*.38*yon+exp(min(d,0.)/(46.*px))*.10;if(uT>1.5)g*=.45*kk;
 o=mix(vec4(g),vec4(clamp(r,0.,1.),1),smoothstep(-F,uT>1.5?F*.35:F,d))*ic;}`
  const kurP = (fs) => {
  const p = gl.createProgram()
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
    const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h)
    if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(h))
    gl.attachShader(p, h)
  }
  gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p)
  const u = {}
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a) }
  return { p, u }
  }
  const { p, u } = kurP(FS)
  let G = null, eski = null // geçiş çizimi ilk gerektiğinde kurulur
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([20, 34, 40, 255]))
  const doku = gl.getParameter(gl.TEXTURE_BINDING_2D), cerceve = gl.createFramebuffer()

  const video = document.createElement('video')
  video.muted = true
  let akis = null, no = 0, sonKare = 0, sonIsik = 0, isikV = null, alan = null, tw = 0, guncel = -1, dinleyen = () => {}, hizli = false
  function kare() {
    const n = no
    video.requestVideoFrameCallback((t) => {
      if (n !== no || !akis) return
      // Kimse dokunmuyorken saniyede en çok 30 kare yeter.
      if (video.videoWidth && (hizli || guncel !== n || t - sonKare > 30)) {
        sonKare = t
        tw = video.videoWidth; guncel = n
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video)
        gl.generateMipmap(gl.TEXTURE_2D)
        if (t - sonIsik > 220) { sonIsik = t; isikOku() }
        dinleyen()
      }
      kare()
    })
  }
  // Yayın sayfayla aynı en boy oranında istenir, yoksa kenarlarına siyah şerit eklenir.
  const olcu = () => { const o = Math.min(1, 1280 / Math.max(alan.w, alan.h)), maxWidth = Math.round(alan.w * o / 2) * 2, maxHeight = Math.round(alan.h * o / 2) * 2; return { maxWidth, maxHeight, minWidth: maxWidth, minHeight: maxHeight } }
  // Pencere boyutlanırken şerit yine çıkabilir: resmin sayfaya denk gelen yeri hesaplanır.
  const kapsam = () => { const s = Math.min(video.videoWidth / alan.w, video.videoHeight / alan.h) || 1, w = video.videoWidth / s, h = video.videoHeight / s; return { x: alan.x - (w - alan.w) / 2, y: alan.y - (h - alan.h) / 2, w, h } }
  function isikOku() {
    const s = Math.max(0, Math.floor(Math.log2(video.videoWidth / 36))), w = Math.max(1, video.videoWidth >> s), h = Math.max(1, video.videoHeight >> s), b = new Uint8Array(w * h * 4)
    gl.bindFramebuffer(gl.FRAMEBUFFER, cerceve)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, doku, s)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) { gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); isikV = { b, w, h } }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }
  const sinirla = (v, a, b) => Math.max(a + 1, Math.min(a + b - 1, v))
  const kapat = () => { no++; akis?.getTracks().forEach((t) => t.stop()); akis = null; video.srcObject = null }
  return {
    // Yayın değişirken eski görüntü yenisi gelene kadar kalır.
    async kaynak(id, a) {
      if (a) alan = a
      if (id === undefined) return dinleyen()
      if (!id) { kapat(); tw = 0; isikV = null; return dinleyen() }
      const n = ++no
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: id, ...olcu(), maxFrameRate: 60 } } })
        if (n !== no) return s.getTracks().forEach((t) => t.stop())
        akis?.getTracks().forEach((t) => t.stop())
        akis = s; video.srcObject = s; kare(); await video.play(); P.yap('camYayinda')
      } catch (e) { if (n === no) { kapat(); tw = 0; isikV = null; dinleyen(); P.yap('camYayinOlmadi', e.name) } }
    },
    dinle: (f) => { dinleyen = f },
    // O an görünen sayfayı dondurur. Yayın henüz bu sayfaya geçmediyse yapmaz.
    dondur() {
      if (!tw || guncel !== no || !alan || gl.isContextLost()) return null
      G ??= kurP(FG)
      const t = eski?.t || gl.createTexture()
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t)
      gl.bindFramebuffer(gl.FRAMEBUFFER, cerceve); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, doku, 0)
      gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 0, 0, tw, video.videoHeight, 0)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
      gl.activeTexture(gl.TEXTURE0)
      eski = { t, s: { ...alan }, a: kapsam() }
      return eski.s
    },
    birak() { if (eski) { gl.deleteTexture(eski.t); eski = null } },
    hizlan: (v) => { hizli = v },
    canli: () => !!akis && tw > 0,
    // Sayfanın üst kenarının ortalama rengi. Sayfanın dışındaki şeritler bu renge bürünür.
    ustRenk() {
      if (!isikV || !alan) return null
      const k = kapsam(), t = [0, 0, 0]
      let n = 0
      for (let i = 0.04; i < 1; i += 0.08) { const x = Math.max(0, Math.min(0.999, (alan.x + i * alan.w - k.x) / k.w)), y = Math.max(0, Math.min(0.999, (alan.y + 4 - k.y) / k.h)), q = (Math.floor(y * isikV.h) * isikV.w + Math.floor(x * isikV.w)) * 4; for (let j = 0; j < 3; j++) t[j] += isikV.b[q + j]; n++ }
      return t.map((v) => Math.min(255, Math.round(v / n / 6) * 6))
    },
    // 0: altı siyah, 1: altı beyaz
    isik(c) {
      if (!isikV || !alan) return 0
      const k = kapsam()
      let t = 0, n = 0
      for (let i = -0.45; i <= 0.46; i += 0.225) for (let j = -0.4; j <= 0.41; j += 0.4) {
        const x = Math.max(0, Math.min(0.999, (sinirla(c.x + i * c.w, alan.x, alan.w) - k.x) / k.w)), y = Math.max(0, Math.min(0.999, (sinirla(c.y + j * c.h, alan.y, alan.h) - k.y) / k.h))
        const q = (Math.floor(y * isikV.h) * isikV.w + Math.floor(x * isikV.w)) * 4
        t += (isikV.b[q] * 0.3 + isikV.b[q + 1] * 0.59 + isikV.b[q + 2] * 0.11) / 255; n++
      }
      return t / n
    },
    ciz({ l, dpr, fare, mod, renk, gecis, yagmur }) {
      const B = [tuval.width, tuval.height], S = new Float32Array(N * 4), R = new Float32Array(N * 4), T = new Float32Array(N * 4)
      l = l.slice(0, N)
      let x0 = 1e5, y0 = 1e5, x1 = 0, y1 = 0
      l.forEach((c, i) => {
        S.set([c.x * dpr, c.y * dpr, c.w / 2 * dpr, c.h / 2 * dpr], i * 4)
        R.set([Math.max(0, Math.min(c.r, c.w / 2, c.h / 2)) * dpr, Math.max(0, Math.min(1, c.v)), c.a, Math.min(1, Math.max(0, (c.h - 80) / 90)) * Math.min(1, Math.max(0, (c.w - 90) / 90))], i * 4)
        if (c.t) T.set(c.t, i * 4)
        x0 = Math.min(x0, c.x - c.w / 2); y0 = Math.min(y0, c.y - c.h / 2); x1 = Math.max(x1, c.x + c.w / 2); y1 = Math.max(y1, c.y + c.h / 2)
      })
      gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.BLEND)
      if (gecis && eski) {
        const { s, a } = eski, g = G.u
        gl.useProgram(G.p); gl.viewport(0, 0, ...B)
        gl.uniform1i(g.uX, 1); gl.uniform2f(g.uB, ...B); gl.uniform3f(g.uG, gecis.x * dpr, gecis.y * dpr, gecis.r * dpr); gl.uniform4f(g.uF, ...(gecis.oyuk ? ['x', 'y', 'w', 'h'].map((k) => gecis.oyuk[k] * dpr) : [0, 0, 0, 0])); gl.uniform1f(g.uD, dpr); gl.uniform1f(g.uT, gecis.su ? 2 + gecis.k : gecis.ters ? 1 : 0); gl.uniform1f(g.uK, gecis.kose * dpr)
        gl.uniform4f(g.uA, s.x * dpr, s.y * dpr, s.w * dpr, s.h * dpr); gl.uniform4f(g.uP, a.x * dpr, a.y * dpr, a.w * dpr, a.h * dpr)
        gl.uniform4f(g.uC, (s.x - a.x) / a.w + 0.001, (s.y - a.y) / a.h + 0.001, (s.x + s.w - a.x) / a.w - 0.001, (s.y + s.h - a.y) / a.h - 0.001)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      }
      if (!l.length) return
      gl.useProgram(p)
      // Yalnızca damlaların çevresi hesaplanır.
      gl.enable(gl.SCISSOR_TEST)
      gl.scissor(Math.floor((x0 - 20) * dpr), Math.floor(B[1] - (y1 + 20) * dpr), Math.ceil((x1 - x0 + 40) * dpr), Math.ceil((y1 - y0 + 40) * dpr))
      gl.viewport(0, 0, ...B)
      const s = alan || { x: 0, y: 0, w: B[0] / dpr, h: B[1] / dpr }, a = tw ? kapsam() : s
      gl.uniform2f(u.uB, ...B); gl.uniform2f(u.uM, fare.x * dpr, fare.y * dpr); gl.uniform4fv(u.uS, S); gl.uniform4fv(u.uR, R); gl.uniform4fv(u.uT, T); gl.uniform1i(u.uN, l.length)
      gl.uniform1f(u.uY, yagmur ? (performance.now() / 1000) % 3600 + 1 : 0); gl.uniform1f(u.uK, 24 * dpr); gl.uniform1f(u.uD, dpr); gl.uniform1f(u.uG, 1); gl.uniform1f(u.uMod, mod === 'kapali' ? 2 : mod === 'sade' || !tw ? 1 : 0)
      gl.uniform4f(u.uP, a.x * dpr, a.y * dpr, a.w * dpr, a.h * dpr); gl.uniform4f(u.uC, (s.x - a.x) / a.w + 0.002, (s.y - a.y) / a.h + 0.002, (s.x + s.w - a.x) / a.w - 0.002, (s.y + s.h - a.y) / a.h - 0.002); gl.uniform1f(u.uL, tw ? Math.log2(tw / (a.w * dpr)) : 0); gl.uniform3f(u.uV, ...renk)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
  }
}
