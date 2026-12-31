"use strict";
const LOGE=[];
const apunta=m=>{try{LOGE.push(new Date().toTimeString().slice(0,8)+' - '+String(m).slice(0,300));if(LOGE.length>10)LOGE.shift()}catch(e){}};
addEventListener('error',e=>apunta('ERROR: '+(e.message||'sin texto')+(e.filename?' ['+String(e.filename).split('/').pop()+':'+e.lineno+']':'')));
addEventListener('unhandledrejection',e=>apunta('ERROR (promesa): '+((e.reason&&e.reason.message)||e.reason||'sin texto')));
let SB,LAST,cola=Promise.resolve(),pend=false;
const el=q=>document.querySelector(q),copia=o=>JSON.parse(JSON.stringify(o)),CFG=window.PCER_CONFIG||{};
const lee=k=>{try{return localStorage.getItem(k)||''}catch(e){return''}},pon=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const estado=(t,m)=>{const x=el('#sync');x.textContent=t;x.className=m?'mal':''};
const canon=o=>o&&typeof o=='object'&&!Array.isArray(o)?'{'+Object.keys(o).sort().map(k=>k+':'+canon(o[k])).join()+'}':JSON.stringify(o);
function filas(S){const o={estatus:{},analiticas:{},zonas:{},ajustes:{},empresas:{}};
S.ev.forEach(e=>o.estatus[e.id]={id:e.id,rega:e.r,fecha:e.f,estatus:e.s,motivo:e.m||''});
S.an.forEach(a=>o.analiticas[a.id]={id:a.id,rega:a.r,fecha:a.f,tecnica:a.t,muestra:a.mu||'',boletin:a.b||'',determinaciones:a.n,positivas:a.pos,cepa:a.cep||'',...(a.pdf?{pdf:a.pdf}:{})});
S.z.forEach(z=>o.zonas[z.id]={id:z.id,datos:z});
new Set([...Object.keys(S.ed),...Object.keys(S.co)]).forEach(r=>o.ajustes[r]={rega:r,cambios:S.ed[r]||{},coto:S.co[r]||null});
Object.entries(S.as||{}).forEach(([n,a])=>o.empresas[n]={nombre:n,asociacion:a});return o}
const PK={estatus:'id',analiticas:'id',zonas:'id',ajustes:'rega',empresas:'nombre'};
function sincroniza(S){const N=copia(filas(S));pend=true;estado('Guardando…');cola=cola.then(async()=>{try{for(const t in N){const up=Object.values(N[t]).filter(x=>canon(x)!==canon(LAST[t][x[PK[t]]])),del=Object.keys(LAST[t]).filter(k=>!(k in N[t]));
for(let i=0;i<up.length;i+=300){const p=up.slice(i,i+300),{error}=await SB.from(t).upsert(p);if(error)throw error;p.forEach(x=>LAST[t][x[PK[t]]]=x)}
for(let i=0;i<del.length;i+=60){const p=del.slice(i,i+60),{error}=await SB.from(t).delete().in(PK[t],p);if(error)throw error;p.forEach(k=>delete LAST[t][k])}}
pend=false;estado('Guardado');return true}catch(e){console.error(e);estado('Sin guardar',1);if(/row-level|permission/i.test(e.message||''))alert('Tu usuario solo puede consultar. El cambio no se ha guardado.');return false}});return cola}
addEventListener('beforeunload',e=>{if(pend)e.preventDefault()});addEventListener('online',()=>{if(pend&&window.reintenta)window.reintenta()});
async function todo(t,k){let o=[];for(let i=0;;i+=500){const{data,error}=await SB.from(t).select('*').order(k).range(i,i+499);if(error)throw error;o=o.concat(data);if(data.length<500)return o}}
async function salir(){if(pend&&!confirm('Hay cambios sin guardar. ¿Salir de todos modos?'))return;pend=false;await SB.auth.signOut();location.reload()}
function pantalla(h){el('#ent').innerHTML='<div class="caja"><img src="icono-192.png" width="72" height="72" alt=""><h2>PCER · Granjas</h2>'+h+'<p class="m">Versión '+VER+' · '+VERF+'</p><p id="er" class="er" role="alert"></p></div>';el('#ent').style.display='flex'}
function pideConfig(m){pantalla('<p>Conecta este equipo con la base de datos. Solo se hace una vez.</p><form id="fc"><label class="f">Project URL<input id="cu" placeholder="https://….supabase.co" required></label><label class="f">Publishable key<input id="ck" placeholder="sb_publishable_…" autocomplete="off" required></label><button class="b">Conectar</button></form>');if(m)el('#er').textContent=m;
el('#fc').onsubmit=e=>{e.preventDefault();const u=el('#cu').value.trim().replace(/\/(rest\/v1)?\/?$/,''),k=el('#ck').value.trim();if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(u))return el('#er').textContent='La dirección debe ser como https://abcd.supabase.co';if(/^sb_secret_/.test(k))return el('#er').textContent='Esa es la clave secreta y no debe usarse aquí. Copia la «Publishable key».';if(!/^(sb_publishable_|eyJ)/.test(k))return el('#er').textContent='La clave debe empezar por sb_publishable_';pon('pcer_u',u);pon('pcer_k',k);inicio()}}
function pideAcceso(){pantalla('<form id="fa"><label class="f">Correo<input id="ac1" type="email" autocomplete="username" required></label><label class="f">Contraseña<input id="ac2" type="password" autocomplete="current-password" required></label><button class="b">Entrar</button></form>'+(CFG.url?'':'<button class="b s x" id="otra">Cambiar la conexión</button>'));if(el('#otra'))el('#otra').onclick=()=>pideConfig();
el('#fa').onsubmit=async e=>{e.preventDefault();el('#er').textContent='Entrando…';const{error}=await SB.auth.signInWithPassword({email:el('#ac1').value.trim(),password:el('#ac2').value});if(error)return el('#er').textContent=/invalid/i.test(error.message)?'Correo o contraseña incorrectos.':'No se ha podido entrar: '+error.message;carga()}}
async function carga(){pantalla('<p>Cargando granjas…</p>');try{const seguro=async(t,k)=>{try{return await todo(t,k)}catch(e){console.warn(t,e.message);return null}};
const[G,M,E,A,Z,J,P,DOCS,INSD]=await Promise.all([todo('granjas','rega'),todo('municipios','codigo'),todo('estatus','id'),todo('analiticas','id'),todo('zonas','id'),todo('ajustes','rega'),todo('empresas','nombre'),seguro('documentos','id'),seguro('instalaciones','id')]);
if(!G.length){pantalla('<p>Tu usuario ha entrado, pero no tiene permiso para ver las granjas o la base está vacía. Repasa el paso del archivo SQL.</p><button class="b" id="sl">Cerrar sesión</button>');el('#sl').onclick=salir;return}
const S={v:1,doc:DOCS&&DOCS.map(d=>({id:d.id,r:d.rega,n:d.nombre,t:d.tipo,f:d.fecha,no:d.nota,a:d.archivo})),ev:E.sort((a,b)=>a.creado<b.creado?-1:1).map(e=>({id:e.id,r:e.rega,f:e.fecha,s:e.estatus,m:e.motivo})),an:A.map(a=>({id:a.id,r:a.rega,f:a.fecha,t:a.tecnica,mu:a.muestra,b:a.boletin,n:a.determinaciones,pos:a.positivas,cep:a.cepa,...(a.pdf?{pdf:a.pdf}:{})})),z:Z.map(z=>z.datos),ed:{},co:{},as:{}};
J.forEach(j=>{if(Object.keys(j.cambios||{}).length)S.ed[j.rega]=j.cambios;if(j.coto)S.co[j.rega]=j.coto});P.forEach(p=>S.as[p.nombre]=p.asociacion);LAST=copia(filas(S));
const D={S,F:G.map(g=>({r:g.rega,h:g.hidrolisis?1:0,t:g.tipo,z:g.clasificacion,n:g.censo,c:g.capacidad,x:g.x,y:g.y,a:g.otras_ubicaciones||[],e:g.empresa,s:g.estatus_censo,m:g.municipio,nueva:g.anadida?1:0,ap:g.aprox?1:0})),M:Object.fromEntries(M.map(m=>[m.codigo,{n:m.nombre,c:m.comarca,j:m.jabali?1:0}])),INS:INSD||[]};
el('#ent').style.display='none';estado('Guardado');arranca(D)}catch(e){console.error(e);pantalla('<p>No se han podido leer los datos.</p><button class="b" id="rt">Reintentar</button><button class="b s" id="sl">Cerrar sesión</button>');el('#er').textContent=e.message||'Comprueba la conexión a internet.';el('#rt').onclick=carga;el('#sl').onclick=salir}}
async function inicio(){const u=CFG.url||lee('pcer_u'),k=CFG.key||lee('pcer_k');if(!u||!k)return pideConfig();SB=supabase.createClient(u,k);const{data}=await SB.auth.getSession();data.session?carga():pideAcceso()}
function arranca(DATA){
const F=DATA.F,MU=DATA.M,IX={};F.forEach(f=>IX[f.r]=f);
function calcVec(){const n=F.length;F.forEach(f=>{f.v1=f.v3=f.v5=0;f.w1=f.w3=f.w5=0});
for(let i=0;i<n;i++){const a=F[i];if(a.x==null||a.y==null)continue;
for(let j=i+1;j<n;j++){const b=F[j];if(b.x==null||b.y==null)continue;
const dx=a.x-b.x;if(dx>5000||dx<-5000)continue;const dy=a.y-b.y;if(dy>5000||dy<-5000)continue;
const d2=dx*dx+dy*dy;if(d2>25e6)continue;const ca=+a.n||0,cb=+b.n||0;
a.v5++;b.v5++;a.w5+=cb;b.w5+=ca;
if(d2<=9e6){a.v3++;b.v3++;a.w3+=cb;b.w3+=ca;
if(d2<=1e6){a.v1++;b.v1++;a.w1+=cb;b.w1+=ca}}}}}
calcVec();
const PRV=[[2000,'Baja','#FFF0A8'],[10000,'Media','#FDBE6F'],[30000,'Alta','#E8663C'],[1e12,'Muy alta','#8C2D04']];
const PRE=f=>{const w=+f.w3||0;for(const p of PRV)if(w<p[0])return[p[1],p[2]];return['Muy alta','#8C2D04']};
const ST={L:['Libre','#2E9E4F'],E:['Estable','#F08C1A'],I:['Inestable','#D32F2F'],'':['Sin datos','#9AA0A6']};
const TI={M:'Madres',U:'Multiplicación',R:'Recría de reproductoras',T:'Transición / isowean',C:'Cebo',X:'Ciclo cerrado / mixto',S:'Centro de semen'};
const AS={S:['Asociada','#1F5FA8'],N:['No asociada','#8E3B8C'],'':['Por confirmar','#C9CED2']};
const aso=f=>{const q=(S.ed[f.r]||{}).as;return q??(f.e?(S.as||{})[f.e]??'':'')};let COL='s';
const PR={'03':'Alicante','12':'Castellón','46':'Valencia'};
const INI='2026-10-12',HOY=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
let S=DATA.S;
const creaF=(r,g,mu)=>{if(!MU[g.m])MU[g.m]={n:mu?.nombre||g.m,c:mu?.comarca||'Sin asignar',j:mu?.jabali?1:0};const f={r,t:g.t,z:g.z||TI[g.t],n:+g.n||0,c:+g.c||0,x:+g.x,y:+g.y,a:[],e:g.e||'',s:'',m:g.m,nueva:1,ap:g.ap?1:0};f.x0=f.x;f.y0=f.y;f.e0=f.e;f.tt=f.t;f.ll=geo(f.x,f.y);F.push(f);IX[r]=f;return f};
F.forEach(f=>{f.x0=f.x;f.y0=f.y;f.e0=f.e});
const CEN=m=>{const g=MUN.find(x=>x.i==m)?.g;if(!g)return null;let b=null;g.forEach(p=>p.forEach(q=>{if(!b||q.length>b.length)b=q}));if(!b)return null;let la=0,lo=0;b.forEach(p=>{lo+=p[0];la+=p[1]});return utm(la/b.length,lo/b.length)};
const PARC=t=>{const v=(String(t).match(/-?\d+(?:[.,]\d+)?/g)||[]).map(x=>+x.replace(',','.'));if(v.length<2)return null;const[a,b]=v;if(Math.abs(a)<=44&&Math.abs(b)<=10)return utm(a,b);if(a>3e5&&a<9e5&&b>39e5&&b<48e5)return{x:a,y:b};return null};
let NG='';
const OPM=()=>Object.fromEntries([['','Según el REGA'],...MUN.map(m=>[m.i,`${m.n} (${PR[m.i.slice(0,2)]})`]).sort((a,b)=>a[1].localeCompare(b[1],'es')),['x','Fuera de la Comunitat Valenciana']]);
const COMS=()=>Object.fromEntries([['','Sin asignar'],...[...new Set(Object.values(MU).map(m=>m.c))].sort((a,b)=>a.localeCompare(b,'es')).map(c=>[c,c])]);
const REGA=t=>{const q=String(t||'').replace(/[\s.\-]/g,'').toUpperCase(),m=q.match(/^(?:ES)?(\d{12})$/);return m?'ES'+m[1]:''};
const ok=s=>s&&Array.isArray(s.ev)&&Array.isArray(s.an)&&Array.isArray(s.z)&&s.ed&&s.co;
const save=()=>sincroniza(S);
const $=q=>document.querySelector(q),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=n=>Math.round(n).toLocaleString('es-ES',{useGrouping:'always'}),fd=d=>d?d.split('-').reverse().join('/'):'',pc=(a,b)=>b?Math.round(a/b*100)+' %':'–',km=d=>(d/1000).toFixed(1).replace('.',',')+' km';
const mun=f=>MU[f.m].n,com=f=>MU[f.m].c,jab=f=>MU[f.m].j,dis=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
// UTM huso 30 <-> geográficas (WGS84/ETRS89)
const a0=6378137,e2=.00669438002290,k0=.9996,ep=e2/(1-e2),rad=Math.PI/180;
function utm(la,lo){const p=la*rad,A=(lo+3)*rad*Math.cos(p),T=Math.tan(p)**2,C=ep*Math.cos(p)**2,N=a0/Math.sqrt(1-e2*Math.sin(p)**2),M=a0*((1-e2/4-3*e2**2/64-5*e2**3/256)*p-(3*e2/8+3*e2**2/32+45*e2**3/1024)*Math.sin(2*p)+(15*e2**2/256+45*e2**3/1024)*Math.sin(4*p)-(35*e2**3/3072)*Math.sin(6*p));
return{x:5e5+k0*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep)*A**5/120),y:k0*(M+N*Math.tan(p)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep)*A**6/720))}}
function geo(x,y){let la=y/111000,lo=-3+(x-5e5)/(111320*Math.cos(la*rad));for(let i=0;i<8;i++){const u=utm(la,lo);la+=(y-u.y)/111000;lo+=(x-u.x)/(111320*Math.cos(la*rad))}return[la,lo]}
function aplica(){F.forEach(f=>{const e=S.ed[f.r]||{};f.x=e.x??f.x0;f.y=e.y??f.y0;f.e=e.e||f.e0;f.ll=geo(f.x,f.y);f.tt=e.t||f.t})}aplica();
function est(f,d){let s='',b='';if(f.s&&d>=INI){s=f.s;b=INI}for(const e of S.ev)if(e.r===f.r&&e.f<=d&&e.f>=b){s=e.s;b=e.f}return s}
const hist=f=>[...(f.s?[{f:INI,s:f.s,m:'Carga inicial: censo de octubre de 2026'}]:[]),...S.ev.filter(e=>e.r===f.r)].sort((a,b)=>a.f<b.f?-1:a.f>b.f?1:0);
const CAD=6; // meses sin analítica tras los que el estatus se considera no confirmado
const dias=(a,b)=>Math.round((new Date(b)-new Date(a))/864e5),meses=(a,b)=>Math.round(dias(a,b)/30.44);
const ultAn=(f,d)=>{let u='';for(const a of S.an)if(a.r==f.r&&a.t!='Otra'&&a.f<=d&&a.f>u)u=a.f;return u};
const cadu=(f,d)=>{if(!est(f,d))return null;const u=ultAn(f,d),ref=u||(f.s?INI:'');if(!ref)return null;const m=meses(ref,d);return m>=CAD?{m,f:ref,sin:!u}:null};
const claro=(h,p)=>{const n=parseInt(h.slice(1),16),q=p??.62,m=(x)=>Math.round(x+(255-x)*q);return'#'+[m(n>>16),m(n>>8&255),m(n&255)].map(x=>x.toString(16).padStart(2,'0')).join('')};
// cada cuántos días toca muestrear, según el plan
const cada=f=>{const s=est(f,HOY),rep='MURX'.includes(f.tt);return rep?(s=='L'?90:s?30:60):(s=='L'?180:s?120:120)};
const serie=f=>{const A=S.an.filter(x=>x.r==f.r),mal=A.filter(x=>x.pos>0&&x.t!='ELISA PRRS'&&x.t!='Otra'&&x.cep!='Cepa vacunal').map(x=>x.f).sort().pop()||'';
const neg=[...new Set(A.filter(x=>x.t=='RT-PCR PRRS'&&x.pos==0&&x.f>mal).map(x=>x.f.slice(0,7)))];return neg.length};
const seguida=f=>prot(f)||zonasDe(f).length>0||S.an.some(a=>a.r==f.r)||!!est(f,HOY);
function muestreos(){const R=[];for(const f of F){if(!seguida(f))continue;const u=ultAn(f,HOY),ref=u||INI,d=dias(ref,HOY),c=cada(f),rep='MURX'.includes(f.tt),s=est(f,HOY);
R.push({f,u,d,c,ret:d-c,rep,s,n:rep&&s!='L'?serie(f):-1})}
return R.sort((a,b)=>b.ret-a.ret)}
const PC='#C2185B',prot=f=>{const q=(S.ed[f.r]||{}).prot;return q===undefined?S.z.some(z=>z.k!='poli'&&z.p.includes(f.r)):!!q};
// ---------- mapa
const map=L.map('map',{preferCanvas:true,zoomControl:true}).setView([39.6,-.6],8);
const rn=L.canvas({padding:.3});
map.createPane('fondobase');map.createPane('fondos');map.createPane('areas');map.createPane('lineas');
map.getPane('fondobase').style.zIndex=190;
map.getPane('fondos').style.zIndex=320;
const PA=map.getPane('areas'),PL=map.getPane('lineas');
PA.style.zIndex=340;PA.style.mixBlendMode='multiply';PA.style.opacity=.8;PL.style.zIndex=380;
const rnA=L.canvas({pane:'areas',padding:.3});
const leeC=k=>{try{return localStorage.getItem(k)}catch(e){return null}},ponC=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const opa=v=>{PA.style.opacity=v;ponC('pcer_op',String(v))};
let OPL={};try{OPL=JSON.parse(leeC('pcer_opl')||'{}')}catch(e){}
const opl=(n,l,v)=>{OPL[n]=v;ponC('pcer_opl',JSON.stringify(OPL));if(l.setOpacity)l.setOpacity(v);else if(l.setStyle)l.setStyle({fillOpacity:.3*v,opacity:v})};
const aplicaOp=(n,l)=>{const v=OPL[n]??(l.setOpacity?.85:1);opl(n,l,v)};
const mezcla=v=>{PA.style.mixBlendMode=v?'multiply':'normal';ponC('pcer_mz',v?'1':'0')};
const Sh=L.CircleMarker.extend({_updatePath(){if(!this._renderer._drawing||this._empty())return;const c=this._renderer._ctx,p=this._point;c.beginPath();forma(c,this.options.t,p.x,p.y,this._radius);this._renderer._fillStroke(c,this)}});
function forma(c,t,x,y,r){const P=(n,a,q)=>{for(let i=0;i<n;i++){const R=q&&i%2?r*q:r*1.25,b=a+i*2*Math.PI/n;c[i?'lineTo':'moveTo'](x+R*Math.cos(b),y+R*Math.sin(b))}c.closePath()};
if(t=='F'){c.moveTo(x-r,y+r);c.lineTo(x-r,y-r);c.lineTo(x-r*.55,y-r);c.lineTo(x-r*.55,y);c.lineTo(x,y-r*.45);c.lineTo(x,y);c.lineTo(x+r*.5,y-r*.45);c.lineTo(x+r*.5,y);c.lineTo(x+r,y-r*.45);c.lineTo(x+r,y+r);c.closePath()}else if(t=='M')P(3,-Math.PI/2);else if(t=='U')P(10,-Math.PI/2,.55);else if(t=='R')P(4,-Math.PI/2);else if(t=='T')P(4,-Math.PI/4);else if(t=='X')P(6,0);else if(t=='S')P(8,-Math.PI/2,.4);else c.arc(x,y,r*.85,0,7)}
const munl=L.geoJSON({type:'FeatureCollection',features:MUN.map(m=>({type:'Feature',properties:{n:m.n,i:m.i},geometry:{type:'MultiPolygon',coordinates:m.g}}))},{interactive:false,pane:'fondobase',renderer:L.canvas({pane:'fondobase',padding:.3}),style:{color:'#b3c4b8',weight:.7,fillColor:'#eef4f0',fillOpacity:.9}}).addTo(map);
const wms=(u,l,a,o={})=>L.tileLayer.wms(u,{layers:l,format:'image/png',transparent:true,version:'1.3.0',attribution:a,maxZoom:20,pane:'areas',...o});
const ICV='https://terramapas.icv.gva.es/0504_CazaPesca';
// Fotos aéreas: la más actual (PNOA-MA) y los vuelos históricos del IGN
const FOTOS=[['act','La más actual'],...Array.from({length:21},(_,i)=>[String(2024-i),'PNOA '+(2024-i)]),['SIGPAC','SIGPAC 1997-2003'],['OLISTAT','OLISTAT 1997-1998'],['Nacional_1981-1986','Nacional 1981-1986'],['Interministerial_1973-1986','Interministerial 1973-1986'],['AMS_1956-1957','Americano 1956-1957']];
const haceFoto=k=>k=='act'?wms('https://www.ign.es/wms-inspire/pnoa-ma','OI.OrthoimageCoverage','PNOA © IGN',{format:'image/jpeg',transparent:false,pane:'tilePane'}):wms('https://www.ign.es/wms/pnoa-historico',/^\d{4}$/.test(k)?'PNOA'+k:k,'PNOA histórico © IGN',{format:'image/jpeg',transparent:false,pane:'tilePane',maxZoom:19});
const fotoG=L.layerGroup();let fotoK=leeC('pcer_foto')||'act';
const ponFoto=k=>{if(!FOTOS.some(f=>f[0]==k))k='act';fotoK=k;fotoG.clearLayers();haceFoto(k).addTo(fotoG);ponC('pcer_foto',k);if(map.hasLayer(fotoG))nota('Foto aérea: '+FOTOS.find(f=>f[0]==k)[1])};
ponFoto(fotoK);
const MUNC=MUN.map(m=>{let x0=999,x1=-999,y0=999,y1=-999;(m.g||[]).forEach(p=>p.forEach(a=>a.forEach(c=>{if(c[0]<x0)x0=c[0];if(c[0]>x1)x1=c[0];if(c[1]<y0)y0=c[1];if(c[1]>y1)y1=c[1]})));return x1<-900?null:{h:esc(m.n||''),n:m.n||'',c:[(y0+y1)/2,(x0+x1)/2]}}).filter(Boolean);
const nomG=L.layerGroup();
function pintaNom(){nomG.clearLayers();if(!map.hasLayer(munl)||map.getZoom()<9)return;const b=map.getBounds();let k=0;
for(const m of MUNC){if(k>110)break;if(!b.contains(m.c))continue;k++;
L.marker(m.c,{interactive:false,keyboard:false,opacity:0,icon:L.divIcon({className:'',html:'',iconSize:[1,1]})})
.bindTooltip(m.h,{permanent:true,direction:'center',className:'mn',offset:[0,0]}).addTo(nomG)}}
map.on('moveend zoomend',pintaNom);
nomG.addTo(map);setTimeout(pintaNom,400);
const CM=L.control({position:'topleft'});
CM.onAdd=()=>{const d=L.DomUtil.create('div','irm');
d.innerHTML=`<input id="irmun" list="lmun" placeholder="Ir a municipio" autocomplete="off" style="width:140px;padding:4px 6px;border:1px solid #9bb3a3;border-radius:4px;font:12px Arial,sans-serif;background:#fff"><datalist id="lmun">${MUNC.slice().sort((a,b)=>a.n.localeCompare(b.n,'es')).map(m=>`<option value="${m.h}">`).join('')}</datalist>`;
L.DomEvent.disableClickPropagation(d);L.DomEvent.disableScrollPropagation(d);return d};
CM.addTo(map);
setTimeout(()=>{const ii=document.getElementById('irmun');if(!ii)return;
const nz=t=>(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const ir=()=>{const v=nz(ii.value.trim());if(!v)return;
const m=MUNC.find(q=>nz(q.n)===v)||MUNC.find(q=>nz(q.n).startsWith(v))||MUNC.find(q=>nz(q.n).includes(v));
if(m){map.setView(m.c,12);pintaNom();ii.value=m.n}else nota('No encuentro ese municipio')};
ii.onchange=ir;ii.onkeydown=e=>{if(e.key=='Enter'){e.preventDefault();ir()}}},600);
const base={'Municipios (sin internet)':munl,'Calles y relieve (OSM)':L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}),'Foto aérea (PNOA, IGN)':fotoG};
const jabl=L.geoJSON({type:'FeatureCollection',features:MUN.filter(m=>MU[m.i]&&MU[m.i].j).map(m=>({type:'Feature',geometry:{type:'MultiPolygon',coordinates:m.g}}))},{interactive:false,pane:'areas',renderer:rnA,style:{color:'#7a4a1e',weight:.8,fillColor:'#a9682c',fillOpacity:.22}});
const TM='https://terramapas.icv.gva.es/',ic=(sv,l,o)=>wms(TM+sv,l,'© ICV, Generalitat',{leg:[TM+sv,l],...o});
const sig=wms('https://wms.mapama.gob.es/sigpac/wms','AU.Sigpac:recinto','SIGPAC © FEGA',{minZoom:15,pane:'lineas'});
sig.on('tileerror',e=>{const t=e.tile;t._n=(t._n||0)+1;if(t._n<6)setTimeout(()=>{if(t.parentNode)t.src=t.src.replace(/&_r=\d+$/,'')+'&_r='+t._n},700*t._n)});
const OV={'Catastro (acerca el mapa)':wms('https://ovc.catastro.meh.es/Cartografia/WMS/ServidorWMS.aspx','Catastro','© D. G. del Catastro',{version:'1.1.1',minZoom:14,pane:'lineas'}),'SIGPAC, recintos (acerca el mapa)':sig,
'Agua: ríos y ramblas':ic('0704_ColeccionTematica','Afecciones.Nat.Rios',{pane:'lineas'}),'Agua: cauces en detalle (acerca el mapa)':ic('0101_BCV05','HidrografiaBCV05,HidrolinealBCV05',{minZoom:13,leg:null,pane:'lineas'}),'Agua: vulnerabilidad de acuíferos':ic('0704_ColeccionTematica','Riesgos.VulAcuiferos',{}),'Agua: accesibilidad de acuíferos':ic('0704_ColeccionTematica','Recursos.AcceAcuiferos',{}),'Agua: permeabilidad del suelo':ic('0507_AreasCriticas','Permeabilidad',{}),'Agua: zonas vulnerables a nitratos':ic('0501_CalidadAguas','ZonasVulnerables.Subterraneas,ZonasVulnerables.Superficiales',{}),'Agua: riesgo de inundación':ic('0704_ColeccionTematica','Riesgos.Inundaciones',{}),
'Natura: LIC':ic('0505_EEPP','RN2000.LIC',{}),'Natura: ZEC':ic('0505_EEPP','RN2000.ZEC',{}),'Natura: ZEPA':ic('0505_EEPP','RN2000.ZEPA',{}),'Parques naturales':ic('0505_EEPP','Parques.ParquesNaturales',{}),'Zonas húmedas y su protección':ic('0505_EEPP','ZZHH.Proteccion,ZZHH.ZZHH',{}),
'Caza: cotos':ic('0504_CazaPesca','Caza.EECC',{}),'Caza: zonas aptas para jabalí':ic('0504_CazaPesca','Caza.Jabali.Valoracion',{}),'Caza: municipios con granjas y sobreabundancia de jabalí':jabl};
const CAT='https://ovc.catastro.meh.es/Cartografia/WMS/ServidorWMS.aspx',cat=(l,z)=>wms(CAT,l,'© D. G. del Catastro',{version:'1.1.1',minZoom:z||14,pane:'lineas'});
const DMV=[[30000,'30.000 o mas','#8C2D04'],[10000,'10.000 a 29.999','#E8663C'],[3000,'3.000 a 9.999','#FDBE6F'],[500,'500 a 2.999','#FFF0A8'],[1,'menos de 500','#F4F7D6']];
const DCOL=v=>{for(const d of DMV)if(v>=d[0])return d[2];return '#f0f3f0'};
const DENS=(()=>{const C={},G={};F.forEach(f=>{if(!f.m)return;C[f.m]=(C[f.m]||0)+(+f.n||0);G[f.m]=(G[f.m]||0)+1});
return L.geoJSON({type:'FeatureCollection',features:MUN.map(m=>({type:'Feature',properties:{n:m.n,v:C[m.i]||0,g:G[m.i]||0},geometry:{type:'MultiPolygon',coordinates:m.g}}))},
{interactive:false,pane:'fondobase',renderer:L.canvas({pane:'fondobase',padding:.3}),
style:x=>({color:'#9fb2a4',weight:.55,fillColor:DCOL(x.properties.v),fillOpacity:x.properties.v?.85:.35})})})();
const COMG=(()=>{const G={};MUN.forEach(m=>{const c=MU[m.i]&&MU[m.i].c;if(c)(G[c]??=[]).push(m.g)});return L.geoJSON({type:'FeatureCollection',features:Object.entries(G).map(([c,g])=>({type:'Feature',properties:{n:c},geometry:{type:'MultiPolygon',coordinates:g.flat()}}))},{interactive:false,pane:'lineas',renderer:L.canvas({pane:'lineas',padding:.3}),style:{color:'#7a5c1e',weight:1.8,fill:false}})})();
Object.assign(OV,{'Censo porcino por municipio':DENS,'Catastro: parcelas (acerca el mapa)':cat('PARCELA,MASA'),'Catastro: construcciones (acerca el mapa)':cat('CONSTRU'),'Catastro: rótulos (acerca el mapa)':cat('TXTPARCELA,TXTCONSTRU,TXTMASA',16),
'Límites de provincias y municipios (IGN)':wms('https://www.ign.es/wms-inspire/unidades-administrativas','AU.AdministrativeBoundary','© IGN',{pane:'lineas',maxZoom:19}),'Comarcas con granjas':COMG});
const IGNB='https://www.ign.es/wms-inspire/ign-base' ,ign=(l,n)=>wms(IGNB,l,'© IGN',{pane:'fondos',maxZoom:19});
Object.assign(OV,{'Fondo: callejero sobre foto aérea':ign('IGNBaseOrto'),'Fondo: callejero recortado':ign('IGNBaseTodo-nofondo'),'Fondo: callejero gris':ign('IGNBaseTodo-gris'),
'Fondo: límites de municipios':L.geoJSON({type:'FeatureCollection',features:MUN.map(m=>({type:'Feature',geometry:{type:'MultiPolygon',coordinates:m.g}}))},{interactive:false,pane:'fondos',renderer:L.canvas({pane:'fondos',padding:.3}),style:{color:'#555f57',weight:.9,fill:false}})});
// Para añadir una capa: se define en OV y se pone su nombre corto en el grupo que toque.
const PJL={m:L.layerGroup(),2:L.layerGroup(),5:L.layerGroup()};Object.values(PJL).forEach(l=>l.addTo(map));Object.assign(OV,{'Granjas a proteger':PJL.m,'Radio de 2 km':PJL[2],'Radio de 5 km':PJL[5]});
function protege(){Object.values(PJL).forEach(l=>l.clearLayers());const z=map.getZoom(),r=z<9?8:z<11?11:15;F.filter(prot).forEach(f=>{[2,5].forEach(k=>L.circle(f.ll,{radius:k*1000,renderer:rn,interactive:false,color:PC,weight:k==2?2:1.5,dashArray:k==2?null:'6 5',fillColor:PC,fillOpacity:k==2?.08:.03}).addTo(PJL[k]));L.circleMarker(f.ll,{renderer:rn,interactive:false,radius:r,color:PC,weight:3,fill:false}).addTo(PJL.m)})}
const GR=[['Fondos',{'Fondo: callejero sobre foto aérea':'Calles s/ foto','Fondo: callejero recortado':'Calles','Fondo: callejero gris':'Calles gris','Fondo: límites de municipios':'Municipios'}],['Administrativo',{'Límites de provincias y municipios (IGN)':'Provincias y municipios','Comarcas con granjas':'Comarcas','Censo porcino por municipio':'Densidad municipal'}],['Parcelas',{'Catastro (acerca el mapa)':'Catastro completo','Catastro: parcelas (acerca el mapa)':'Parcelas','Catastro: construcciones (acerca el mapa)':'Construcciones','Catastro: rótulos (acerca el mapa)':'Rótulos','SIGPAC, recintos (acerca el mapa)':'SIGPAC'}],['Agua y suelo',{'Agua: ríos y ramblas':'Ríos y ramblas','Agua: cauces en detalle (acerca el mapa)':'Cauces detalle','Agua: vulnerabilidad de acuíferos':'Vulnerab. acuífero','Agua: accesibilidad de acuíferos':'Accesib. acuífero','Agua: permeabilidad del suelo':'Permeabilidad','Agua: zonas vulnerables a nitratos':'Nitratos','Agua: riesgo de inundación':'Inundación'}],['Espacios protegidos',{'Natura: LIC':'LIC','Natura: ZEC':'ZEC','Natura: ZEPA':'ZEPA','Parques naturales':'Parques','Zonas húmedas y su protección':'Z. húmedas'}],['Caza y jabalí',{'Caza: cotos':'Cotos','Caza: zonas aptas para jabalí':'Apto jabalí','Caza: municipios con granjas y sobreabundancia de jabalí':'Sobreabund.'}]];
const BN={'Municipios (sin internet)':'Municipios','Calles y relieve (OSM)':'Calles','Foto aérea (PNOA, IGN)':'Foto aérea'};
const CC=L.control({position:'topright'});CC.onAdd=()=>{const d=L.DomUtil.create('div','capas');d.innerHTML=`<button type="button" class="cb" aria-expanded="false">Capas<span></span></button><div class="cp"><div class="fo">${Object.entries(BN).map(([k,n],i)=>`<label title="${k}"><input type="radio" name="fo" value="${k}" ${i?'':'checked'}>${n}</label>`).join('')}</div><select id="fot" class="fy" aria-label="Año de la foto aérea">${FOTOS.map(([k,n])=>`<option value="${k}" ${k==fotoK?'selected':''}>${n}</option>`).join('')}</select><details open><summary>Granjas a proteger</summary><div class="cj">${[['Granjas a proteger','Marca'],['Radio de 2 km','2 km'],['Radio de 5 km','5 km']].map(([k,n])=>`<label title="${k}"><input type="checkbox" value="${k}" checked>${n}</label>`).join('')}</div></details>${GR.map(([g,o])=>`<details open><summary>${g}</summary><div class="cg">${Object.entries(o).map(([k,n])=>`<label title="${k}"><input type="checkbox" value="${k}">${n}</label>`).join('')}</div></details>`).join('')}<label class="tr">Transparencia de las manchas<input type="range" id="trp" min="25" max="100" step="5"></label><button type="button" class="cq">Quitar todas</button></div>`;L.DomEvent.disableClickPropagation(d);L.DomEvent.disableScrollPropagation(d);
const tp=d.querySelector('#trp');tp.value=Math.round((+leeC('pcer_op')||.8)*100);opa(tp.value/100);tp.oninput=()=>opa(tp.value/100);
const b=d.querySelector('.cb'),n=()=>{const k=d.querySelectorAll('.cg input:checked').length;b.lastElementChild.textContent=k?` (${k})`:''};b.onclick=()=>b.setAttribute('aria-expanded',d.classList.toggle('ab'));
d.onchange=e=>{const i=e.target;if(i.type!='radio'&&i.type!='checkbox'&&i.id!='fot')return;if(i.id=='fot'){ponFoto(i.value);const rb=d.querySelector('.fo input[value^="Foto"]');if(rb&&!rb.checked){rb.checked=true;Object.values(base).forEach(l=>map.removeLayer(l));fotoG.addTo(map);[jabl,munl].forEach(l=>map.hasLayer(l)&&l.bringToBack())}return}
if(i.type=='radio'){Object.values(base).forEach(l=>map.removeLayer(l));base[i.value].addTo(map);setTimeout(pintaNom,0);[jabl,munl].forEach(l=>map.hasLayer(l)&&l.bringToBack())}else{const l=OV[i.value];if(i.checked){l.addTo(map);if(l==DENS&&l.bringToFront)l.bringToFront();if(l.bringToBack&&l==jabl){l.bringToBack();if(map.hasLayer(munl))munl.bringToBack()}if(l.options.minZoom>map.getZoom())nota('Acerca el mapa para ver '+i.parentNode.textContent+'.')}else map.removeLayer(l)}n();if(i.value=='Censo porcino por municipio')leyenda()};
d.querySelector('.cq').onclick=()=>{d.querySelectorAll('.cg input:checked').forEach(i=>{i.checked=false;map.removeLayer(OV[i.value])});n()};return d};CC.addTo(map);mezcla(leeC('pcer_mz')!='0');setTimeout(iniLey);
const LG={};let ORD=[];Object.entries(OV).forEach(([n,l])=>{l.on('add',()=>{LG[n]=l;aplicaOp(n,l);leys()});l.on('remove',()=>{delete LG[n];leys()});let f=0;l.on('tileload',()=>f=0);l.on('tileerror',()=>{if(++f==(l==sig?25:4))nota(n.split(' (')[0]+': el servicio oficial no responde ahora.')})});
function okv(g,t,h,cb){document.querySelector('#okv')?.remove();document.body.insertAdjacentHTML('beforeend',`<div id="okv" role="alertdialog" aria-modal="true" aria-labelledby="okt"><div class="${g?'bien':'maln'}"><button type="button" id="okvx" class="okx" aria-label="Cerrar">&times;</button><div class="okc"><div class="tic">${g?'✓':'!'}</div><h2 id="okt">${t}</h2><div>${h}</div></div><button class="b" id="okvb" type="button">OK</button></div></div>`);const v=$('#okv'),b=v.querySelector('#okvb');const cerrar=()=>{v.remove();removeEventListener('keydown',esc);cb?.()};const esc=e=>{if(e.key=='Escape')cerrar()};b.onclick=cerrar;const x=v.querySelector('#okvx');if(x)x.onclick=cerrar;v.onclick=e=>{if(e.target===v)cerrar()};addEventListener('keydown',esc);b.focus()}
let nt;function nota(t){apunta('Aviso: '+t);const x=$('#nota');x.textContent=t;x.style.display='block';clearTimeout(nt);nt=setTimeout(()=>x.style.display='none',6000)}
function leys(){ORD=ORD.filter(n=>LG[n]);Object.keys(LG).forEach(n=>{if(!ORD.includes(n))ORD.unshift(n)});ORD.forEach((n,i)=>{const l=LG[n];if(l.setZIndex)l.setZIndex(500-i*10)});
const x=$('#lcap');if(!x)return;const PR=['Granjas a proteger','Radio de 2 km','Radio de 5 km'],A=ORD.filter(n=>!PR.includes(n));
x.innerHTML=A.length?`<div class="lch"><b>Capas activas</b><button type="button" data-mz>${PA.style.mixBlendMode=='multiply'?'Mezcla: sí':'Mezcla: no'}</button></div>`+A.map((n,i)=>{const l=LG[n],lg=l.options&&l.options.leg,v=Math.round((OPL[n]??(l.setOpacity?.85:1))*100);
return `<div class="lcl" data-n="${esc(n)}"><div class="lct"><b>${esc(n.split(' (')[0])}</b><span class="lcb"><button type="button" data-up title="Subir" ${i?'':'disabled'}>↑</button><button type="button" data-dn title="Bajar" ${i<A.length-1?'':'disabled'}>↓</button><button type="button" data-x title="Quitar">✕</button></span></div><input type="range" min="10" max="100" value="${v}" aria-label="Transparencia de ${esc(n)}">${lg?lg[1].split(',').map(k=>`<img alt="" src="${lg[0]}?service=WMS&version=1.3.0&request=GetLegendGraphic&sld_version=1.1.0&format=image/png&layer=${k}" onerror="this.remove()">`).join(''):''}</div>`}).join(''):'';}
function iniLey(){const x=$('#lcap');if(!x||x._i)return;x._i=1;L.DomEvent.disableClickPropagation(x);L.DomEvent.disableScrollPropagation(x);
x.oninput=e=>{const d=e.target.closest('.lcl');if(d&&e.target.type=='range')opl(d.dataset.n,LG[d.dataset.n],e.target.value/100)};
x.onclick=e=>{const b=e.target.closest('button');if(!b)return;
if(b.hasAttribute('data-mz')){mezcla(PA.style.mixBlendMode!='multiply');return leys()}
const d=b.closest('.lcl'),n=d&&d.dataset.n;if(!n)return;const i=ORD.indexOf(n);
if(b.hasAttribute('data-x')){const c=[...document.querySelectorAll('.capas .cg input,.capas .cj input')].find(q=>q.value==n);if(c)c.checked=false;map.removeLayer(LG[n]);const nn=document.querySelector('.capas .cb span');if(nn)nn.textContent=(k=>k?` (${k})`:'')(document.querySelectorAll('.capas .cg input:checked').length);return}
if(b.hasAttribute('data-up')&&i>0){ORD.splice(i,1);ORD.splice(i-1,0,n)}
if(b.hasAttribute('data-dn')&&i<ORD.length-1){ORD.splice(i,1);ORD.splice(i+1,0,n)}
leys()}}

const gl=L.layerGroup().addTo(map),rl=L.layerGroup().addTo(map);let FD=HOY,FI={t:'',s:'*',a:'*',e:'',c:'',j:'',q:'',m:'',p:''},SEL=null,modo=null,poli=[];
const pasa=f=>(!FI.t||f.tt==FI.t)&&(FI.s=='*'||est(f,FD)==FI.s)&&(FI.a=='*'||aso(f)==FI.a)&&(!FI.e||(FI.e=='-'?!f.e:f.e==FI.e))&&(!FI.c||com(f)==FI.c)&&(FI.j===''||jab(f)==FI.j)&&(!FI.p||prot(f)==(FI.p=='1'))&&(!FI.m||(amb(f)&&CD[FI.m][1](amb(f))))&&(!FI.q||(f.r+' '+mun(f)+' '+f.e).toLowerCase().includes(FI.q.toLowerCase()));
function leyenda(){const P=(o,b)=>Object.values(o).map(v=>`<span style="white-space:nowrap"><span class="dot" style="background:${v[1]}"></span>${v[0]}</span> `).join('');$('#leg').innerHTML=`<select id="col" aria-label="Colorear el mapa por" style="padding:4px;margin-bottom:5px">${op({s:'Color por estatus sanitario',a:'Color por asociación a PROGAPORC',v:'Color por densidad porcina del entorno'},COL)}</select> <select id="tam" aria-label="Tamaño de los simbolos" style="padding:4px">${op({'0.5':'Muy pequeño','0.65':'Pequeño','0.8':'Mediano','1':'Grande'},String(TAM))}</select><br>`+(COL=='v'?PRV.map(p=>`<span style="white-space:nowrap"><span class="dot" style="background:${p[2]}"></span>${p[1]}</span> `).join('')+'<br><span class="m">Censo porcino en 3 km: baja &lt;2.000 &middot; media &lt;10.000 &middot; alta &lt;30.000 &middot; muy alta &ge;30.000</span>':P(COL=='s'?ST:AS))+(COL=='s'?'<br><span class="dot" style="background:#fff;border:3px solid #1F5FA8"></span>Borde azul: asociada':'')+`<br><span class="dot" style="background:#fff;border:3px solid ${PC}"></span>A proteger, con radios de 2 y 5 km`+(COL=='s'?`<br><span class="dot" style="background:${claro('#2E9E4F')}"></span>Tono claro: sin analítica desde hace más de ${CAD} meses`:'')+(map.hasLayer(DENS)?'<br><b>Censo porcino por municipio</b><br>'+DMV.map(x=>`<span style="white-space:nowrap"><span class="dot" style="background:${x[2]}"></span>${x[1]}</span> `).join(''):'')+'<br>El tamaño del punto es proporcional al censo.'+'<br>▲ madres ★ multiplicación ◆ recría ■ transición ● cebo ⬢ cerrado o mixto<br><span style="display:inline-block;width:11px;height:11px;border:1.6px dashed #1A4731;border-radius:50%;vertical-align:-2px;margin-right:4px"></span>hidrólisis en la propia granja'
+(typeof INS!=='undefined'&&INS.length?`<div style="border-top:1px solid #cfd8d2;margin-top:6px;padding-top:5px;text-align:left"><label style="display:block;margin:4px 0;cursor:pointer;font-weight:400;text-align:left"><input type="checkbox" id="cins" ${VI?'checked':''} style="display:inline-block;width:13px;height:13px;margin:0 5px 0 0;vertical-align:-2px"><b>Fábricas de pienso</b> <span style="color:#5c6b61">(${(()=>{const P=INS.filter(q=>!q.mat);return VPM?P.filter(q=>q.pm).length+' de '+P.length:P.length})()})</span></label>${VI?`<label style="display:block;margin:4px 0;cursor:pointer;font-weight:400;text-align:left";margin-left:18px;font-size:11px"><input type="checkbox" id="cinspm" ${VPM?'checked':''} style="display:inline-block;width:13px;height:13px;margin:0 5px 0 0;vertical-align:-2px">Solo pienso medicamentoso</label><div style="margin:4px 0 4px 18px;font-size:11px;text-align:left">Al pinchar, granjas a <select id="cinsr" style="font-size:11px;padding:0 1px">${[2,5,10,20].map(k=>`<option value="${k}" ${k==RIN?'selected':''}>${k} km</option>`).join('')}</select></div><div style="margin:0 0 2px 18px;font-size:11px;text-align:left">${[['#106A1B','C. Valenciana'],['#8E44AD','Tarragona'],['#D35400','Teruel'],['#2980B9','Cuenca'],['#16A085','Albacete'],['#C0392B','Murcia']].map(c=>`<span style="display:inline-block;margin-right:8px;white-space:nowrap"><i style="display:inline-block;width:9px;height:9px;border:1px solid #1b2a20;background:${c[0]};vertical-align:-1px;margin-right:3px"></i>${c[1]}</span>`).join('')}</div><div style="color:#5c6b61;font-size:11px;margin-left:18px;text-align:left">Borde grueso: pienso medicamentoso.</div>`:''}<label style="display:block;margin:4px 0;cursor:pointer;font-weight:400;text-align:left"><input type="checkbox" id="cmat" ${VM?'checked':''} style="display:inline-block;width:13px;height:13px;margin:0 5px 0 0;vertical-align:-2px"><b>Mataderos</b> <span style="color:#5c6b61">(${(()=>{const M=INS.filter(q=>q.mat),p=M.filter(q=>!q.np).length;return M.length>p?p+' de porcino, '+(M.length-p)+' otros':p})()})</span></label>${VM?`<div style="margin:0 0 2px 18px;font-size:11px;text-align:left;color:#5c6b61"><i style="display:inline-block;width:9px;height:9px;border:1.6px solid #1b2a20;background:#7B2D26;vertical-align:-1px;margin-right:4px"></i>porcino &nbsp;<i style="display:inline-block;width:9px;height:9px;border:1.6px solid #1b2a20;background:#B0796B;vertical-align:-1px;margin-right:4px"></i>otras especies</div>`:''}</div>`:'');
$('#col').onchange=e=>{COL=e.target.value;leyenda();pinta()};
const ct=$('#tam');if(ct)ct.onchange=e=>{TAM=+e.target.value;ponC('pcer_tam',e.target.value);pinta();pintaIns()};const ci=$('#cins');if(ci)ci.onchange=e=>insOn(e.target.checked);
const cp=$('#cinspm');if(cp)cp.onchange=e=>insPM(e.target.checked);const cm=$('#cmat');if(cm)cm.onchange=e=>matOn(e.target.checked);
const cr=$('#cinsr');if(cr)cr.onchange=e=>{RIN=+e.target.value;ponC('pcer_insr',String(RIN))}}
L.DomEvent.disableClickPropagation($('#leg'));
function pinta(){gl.clearLayers();protege();const z=map.getZoom(),r=(z<9?4:z<11?6:8)*TAM,tam=f=>Math.min(1.55,Math.max(.5,Math.sqrt((f.n||300)/2600)));F.filter(pasa).sort((a,b)=>(a.tt!='C')-(b.tt!='C')).forEach(f=>{const s=est(f,FD);const rr=(f.tt=='C'?r*.85:r*1.2)*tam(f);if(f.h)L.circleMarker(f.ll,{renderer:rn,radius:rr+4.2,fill:false,color:'#1A4731',weight:1.6,dashArray:'3 2.5',interactive:false}).addTo(gl);new Sh(f.ll,{renderer:rn,t:f.tt,radius:(f.tt=='C'?r*.85:r*1.2)*tam(f),color:f===SEL?'#000':COL=='s'&&aso(f)=='S'?AS.S[1]:'#26332b',weight:f===SEL?3.5:COL=='s'&&aso(f)=='S'?2.2:.8,fillColor:COL=='v'?PRE(f)[1]:COL=='s'?(cadu(f,FD)?claro(ST[s][1]):ST[s][1]):AS[aso(f)][1],fillOpacity:.95}).bindTooltip(`${esc(f.r)} · ${TI[f.tt]}<br>${esc(mun(f))} · ${ST[s][0]}${cadu(f,FD)?' (sin confirmar)':''}<br>${esc(f.e||'Sin empresa')} · ${AS[aso(f)][0]}${f.h?'<br><b>Hidrolisis autorizada</b> (elimina cadaveres en la granja)':''}`).on('click',e=>{if(!modo){L.DomEvent.stop(e);ficha(f)}}).addTo(gl)})}
map.on('zoomend',pinta);
// ---- Capa de instalaciones de alimentacion animal (SILUM) ----
const INS=(DATA.INS||[]).filter(i=>i.x!=null&&i.y!=null).map(i=>{const la=+i.y,lo=+i.x,u=utm(la,lo);
return{id:i.id,t:i.tipo||'',n:i.nombre||'',no:i.nota||'',c:i.color||'#106A1B',ll:[la,lo],x:u.x,y:u.y,pm:/medicament/i.test(i.tipo||''),mat:/matadero/i.test(i.tipo||''),np:/sin porcino/i.test(i.tipo||'')}});
const il=L.layerGroup().addTo(map);
let TAM=+(leeC('pcer_tam')||0.6),VI=leeC('pcer_ins')!='0',VPM=leeC('pcer_inspm')=='1',RIN=+(leeC('pcer_insr')||5);let VM=leeC('pcer_mat')!='0';
function pintaIns(){il.clearLayers();if((!VI&&!VM)||!INS.length)return;const z=map.getZoom(),fab=z>=10,r=(z<9?4:z<11?5.4:7.2)*TAM;
INS.forEach(i=>{if(i.mat){if(!VM)return}else{if(!VI)return;if(VPM&&!i.pm)return}
new Sh(i.ll,{renderer:rn,t:i.mat?'T':fab?'F':'T',radius:r*(i.mat?1.3:i.pm?1.25:1),color:'#1b2a20',weight:i.mat?2.2:i.pm?1.9:.8,fillColor:i.c,fillOpacity:.95})
.bindTooltip(`<b>${esc(i.n)}</b><br>${esc(i.t)}<br>${esc(i.no)}`)
.on('click',e=>{if(!modo){L.DomEvent.stop(e);fichaIns(i)}}).addTo(il)})}
function fichaIns(i){const R=RIN*1000,cer=F.map(f=>({f,d:dis(i,f)})).filter(o=>o.d<=R).sort((a,b)=>a.d-b.d);
const li=cer.slice(0,40).map(o=>`<li>${esc(o.f.r)} · ${esc(mun(o.f))} · ${esc(TI[o.f.tt]||'')} · <b>${(o.d/1000).toFixed(1)} km</b></li>`).join('');
okv(1,i.n,`<p>${esc(i.t)}<br>${esc(i.no)}</p><p><b>Granjas del censo a menos de ${RIN} km: ${cer.length}</b></p>`+(cer.length?`<ul style="text-align:left;max-height:34vh;overflow:auto">${li}</ul>`+(cer.length>40?`<p class="m">Se muestran las 40 mas proximas; el informe las incluye todas.</p>`:''):'<p>Ninguna.</p>')+(cer.length?`<p style="margin-top:8px"><button id="prnIns" style="background:#106A1B;color:#fff;border:0;border-radius:5px;padding:7px 13px;font:inherit;cursor:pointer">Imprimir / Guardar PDF</button></p>`:''));
const pb=$('#prnIns');if(pb)pb.onclick=()=>imprIns(i,cer);
aro([{ll:i.ll}],[R],0)}
function infVec(){const L=F.filter(f=>f.x!=null);
const res=PRV.map(p=>({n:p[1],c:p[2],k:L.filter(f=>PRE(f)[0]===p[1]).length}));
const top=L.slice().sort((a,b)=>(b.w3||0)-(a.w3||0)).slice(0,15);
okv(1,'Densidad porcina del entorno',
`<p>Granjas analizadas: <b>${L.length}</b></p>
<table style="margin:0 auto 8px;border-collapse:collapse;font-size:13px">${res.map(r=>`<tr><td style="padding:2px 8px;text-align:left"><span class="dot" style="background:${r.c}"></span>${r.n}</td><td style="padding:2px 8px;text-align:right"><b>${r.k}</b></td><td style="padding:2px 8px;text-align:right;color:#5c6b61">${L.length?Math.round(r.k*100/L.length):0}%</td></tr>`).join('')}</table>
<p class="m" style="font-size:11px">Censo porcino de las vecinas a menos de 3 km: baja &lt;2.000 &middot; media &lt;10.000 &middot; alta &lt;30.000 &middot; muy alta &ge;30.000</p>
<p style="margin-top:8px"><b>Las 15 de mayor presion</b></p>
<ul style="text-align:left;max-height:32vh;overflow:auto;font-size:12px">${top.map(f=>`<li>${esc(f.r)} &middot; ${esc(mun(f))} &middot; ${esc(TI[f.tt]||'')} &middot; <b>${nf(f.w3||0)}</b> cerdos en 3 km (${f.v3||0} granjas)</li>`).join('')}</ul>
<p style="margin-top:8px"><button id="prnVec" style="background:#106A1B;color:#fff;border:0;border-radius:5px;padding:7px 13px;font:inherit;cursor:pointer">Imprimir listado completo (${L.length} granjas)</button></p>`);
const b=$('#prnVec');if(b)b.onclick=()=>{document.querySelector('#okv')?.remove();setTimeout(imprVec,60)}}
function imprVec(){const hoy=new Date().toLocaleDateString('es-ES',{day:'2-digit',month:'long',year:'numeric'});
const L=F.filter(f=>f.x!=null).slice().sort((a,b)=>(b.w3||0)-(a.w3||0));
const tot=L.reduce((k,f)=>k+(+f.n||0),0);
const res=PRV.map(p=>({n:p[1],c:p[2],k:L.filter(f=>PRE(f)[0]===p[1]).length}));
const fil=L.map((f,k)=>{const e=est(f,FD);return `<tr><td>${k+1}</td><td>${esc(f.r)}</td><td>${esc(mun(f))}</td><td>${esc(TI[f.tt]||'')}</td><td class="n">${nf(f.n||0)}</td><td class="n">${f.v1||0}</td><td class="n">${f.v3||0}</td><td class="n"><b>${nf(f.w3||0)}</b></td><td style="background:${PRE(f)[1]}">${PRE(f)[0]}</td><td>${esc(ST[e][0])}</td></tr>`}).join('');
const h=`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>PCER - Densidad porcina del entorno</title><style>
@page{size:A4 landscape;margin:12mm}body{font:10pt Arial,Helvetica,sans-serif;color:#1b2a20;margin:0}
h1{font-size:15pt;color:#1A4731;margin:0 0 2px}h2{font-size:11pt;color:#106A1B;margin:0 0 10px;font-weight:600}
.cab{border-bottom:2.5px solid #106A1B;padding-bottom:7px;margin-bottom:11px}
.dat{font-size:9.5pt;margin:0 0 10px;line-height:1.5}
table{border-collapse:collapse;width:100%;font-size:8.5pt}
th{background:#A9D08E;color:#1A4731;text-align:left;padding:4px 5px;border:.5px solid #7fae68}
td{padding:2.5px 5px;border:.5px solid #c9d8c2}.n{text-align:right}
tfoot td{font-size:8pt;color:#5c6b61;border:0;padding-top:8px}
@media print{tr{page-break-inside:avoid}thead{display:table-header-group}}
</style></head><body>
<div class="cab"><h1>Plan de Control de Enfermedades Respiratorias</h1><h2>PROGAPORC, C.V. &middot; Densidad porcina del entorno</h2></div>
<p class="dat">Granjas analizadas: <b>${L.length}</b> &middot; Censo total: <b>${nf(tot)}</b> animales<br>
Reparto: ${res.map(r=>`${r.n}: <b>${r.k}</b>`).join(' &middot; ')}<br>
Fecha del informe: ${hoy}</p>
<table><thead><tr><th>#</th><th>REGA</th><th>Municipio</th><th>Tipo</th><th>Censo</th><th>Gr. 1km</th><th>Gr. 3km</th><th>Censo 3km</th><th>Presion</th><th>Estatus</th></tr></thead>
<tbody>${fil}</tbody>
<tfoot><tr><td colspan="10">Censo 3 km = suma del censo de las granjas vecinas situadas a menos de 3 km, sin contar la propia. Distancias en linea recta. Los cortes de la escala de presion (2.000 / 10.000 / 30.000 animales) son un criterio de trabajo de PROGAPORC, no una clasificacion oficial.</td></tr></tfoot></table>
</body></html>`;
const fr=document.createElement('iframe');fr.setAttribute('aria-hidden','true');fr.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';document.body.appendChild(fr);
const d=fr.contentWindow.document;d.open();d.write(h);d.close();
setTimeout(()=>{try{fr.contentWindow.focus();fr.contentWindow.print()}catch(e){}setTimeout(()=>fr.remove(),1500)},350)}
function imprIns(i,cer){const hoy=new Date().toLocaleDateString('es-ES',{day:'2-digit',month:'long',year:'numeric'});
const fil=cer.map((o,k)=>{const e=est(o.f,FD);return `<tr><td>${k+1}</td><td>${esc(o.f.r)}</td><td>${esc(mun(o.f))}</td><td>${esc(TI[o.f.tt]||'')}</td><td>${esc(o.f.e||'')}</td><td>${esc(ST[e][0])}${cadu(o.f,FD)?' *':''}</td><td>${o.f.h?'Si':''}</td><td class="n">${(o.d/1000).toFixed(1)}</td></tr>`}).join('');
const h=`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>PCER - ${esc(i.n)}</title><style>
@page{size:A4;margin:14mm}body{font:10.5pt Arial,Helvetica,sans-serif;color:#1b2a20;margin:0}
h1{font-size:15pt;color:#1A4731;margin:0 0 2px}h2{font-size:11pt;color:#106A1B;margin:0 0 10px;font-weight:600}
.cab{border-bottom:2.5px solid #106A1B;padding-bottom:7px;margin-bottom:11px}
.dat{font-size:9.5pt;margin:0 0 11px;line-height:1.5}
table{border-collapse:collapse;width:100%;font-size:9pt}
th{background:#A9D08E;color:#1A4731;text-align:left;padding:4px 5px;border:.5px solid #7fae68}
td{padding:3px 5px;border:.5px solid #c9d8c2}tr:nth-child(even) td{background:#f4f8f2}
.n{text-align:right}tfoot td{font-size:8pt;color:#5c6b61;border:0;padding-top:8px}
@media print{tr{page-break-inside:avoid}thead{display:table-header-group}}
</style></head><body>
<div class="cab"><h1>Plan de Control de Enfermedades Respiratorias</h1><h2>PROGAPORC, C.V. &middot; Entorno de instalacion</h2></div>
<p class="dat"><b>${esc(i.n)}</b><br>${esc(i.t)}<br>${esc(i.no)}<br>
Radio analizado: <b>${RIN} km</b> &middot; Granjas del censo en ese radio: <b>${cer.length}</b><br>
Fecha del informe: ${hoy}</p>
<table><thead><tr><th>#</th><th>REGA</th><th>Municipio</th><th>Tipo</th><th>Empresa</th><th>Estatus</th><th>Hidrol.</th><th>km</th></tr></thead>
<tbody>${fil}</tbody>
<tfoot><tr><td colspan="8">Distancias en linea recta desde la instalacion. (*) estatus sin analitica confirmada en los ultimos 6 meses. Hidrol. = granja con hidrolisis autorizada para eliminar cadaveres en la propia explotacion (registro SANDACH, MAPA).</td></tr></tfoot></table>
</body></html>`;
const fr=document.createElement('iframe');fr.setAttribute('aria-hidden','true');fr.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';document.body.appendChild(fr);
const d=fr.contentWindow.document;d.open();d.write(h);d.close();
setTimeout(()=>{try{fr.contentWindow.focus();fr.contentWindow.print()}catch(e){}setTimeout(()=>fr.remove(),1500)},350)}
function insOn(v){VI=v;ponC('pcer_ins',v?'1':'0');pintaIns();leyenda()}
function matOn(v){VM=v;ponC('pcer_mat',v?'1':'0');pintaIns();leyenda()}
function insPM(v){VPM=v;ponC('pcer_inspm',v?'1':'0');pintaIns();leyenda()}
map.on('zoomend',pintaIns);
L.control.scale({imperial:false,position:'bottomleft',maxWidth:140}).addTo(map);
const area=P=>{if(P.length<3)return 0;const Q=P.map(p=>utm(p.lat,p.lng));let a=0;for(let i=0;i<Q.length;i++){const j=(i+1)%Q.length;a+=Q[i].x*Q[j].y-Q[j].x*Q[i].y}return Math.abs(a/2)};
const aro=(ps,Rs,fit)=>{rl.clearLayers();const b=L.latLngBounds([]);ps.forEach(p=>Rs.forEach((R,i)=>{const c=L.circle(p.ll,{radius:R,renderer:rn,fill:false,color:i?'#2E7D4F':'#1A4D2E',weight:2,dashArray:i?'6 5':null,interactive:false}).addTo(rl);b.extend(L.latLng(p.ll).toBounds(R*2))}));if(fit&&b.isValid())map.fitBounds(b)};
map.on('click',e=>{if(modo&&modo.k=='medir'){modo.p.push(e.latlng);rl.clearLayers();if(modo.p.length>1){L.polyline(modo.p,{color:'#1A4D2E',weight:3,renderer:rn,interactive:false}).addTo(rl)}modo.p.forEach(q=>L.circleMarker(q,{radius:4,color:'#1A4D2E',fillColor:'#fff',fillOpacity:1,weight:2,renderer:rn,interactive:false}).addTo(rl));
let t=0;for(let i=1;i<modo.p.length;i++)t+=map.distance(modo.p[i-1],modo.p[i]);
const ar=modo.p.length>2?L.GeometryUtil?0:area(modo.p):0;
aviso(`<b>Medición</b><br>${modo.p.length} puntos · ${t<1000?Math.round(t)+' m':km(t)}${ar?`<br>Superficie: ${ar>1e4?(ar/1e4).toFixed(2).replace('.',',')+' ha':Math.round(ar)+' m²'}`:''}<br><button class="b s x" data-a="medir">Empezar otra</button> <button class="b s x" data-a="can">Terminar</button>`);return}
if(modo&&modo.k=='mover'){const f=modo.f,u=utm(e.latlng.lat,e.latlng.lng);S.ed[f.r]={...S.ed[f.r],x:u.x,y:u.y,fx:HOY};fin();ficha(f)}else if(modo&&modo.k=='poli'){poli.push([e.latlng.lat,e.latlng.lng]);rl.clearLayers();L.polygon(poli,{color:'#1A4D2E',renderer:rn}).addTo(rl)}});
function fin(){modo=null;$('#tip').style.display='none';const g=save();aplica();pinta();pintaIns();return g}
function aviso(h){$('#tip').innerHTML=h;$('#tip').style.display='block'}
// ---------- pestañas
let TAB='granjas';const T={};
function ir(t,a){TAB=t;document.body.classList.toggle('p',t!='mapa');document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.t==t));if(t=='mapa'){setTimeout(()=>map.invalidateSize(),50);return}$('#pan').innerHTML=T[t](a)||'';$('#pan').scrollTop=0;if(T[t].d)T[t].d(a)}
const op=(o,v,p)=>(p!==undefined?`<option value="">${p}</option>`:'')+Object.entries(o).map(([k,n])=>`<option value="${esc(k)}" ${k==v?'selected':''}>${esc(n)}</option>`).join('');
const lista=a=>Object.fromEntries([...new Set(a)].filter(Boolean).sort((x,y)=>x.localeCompare(y,'es')).map(x=>[x,x]));
const EMP=()=>lista(F.map(f=>f.e)),COM=lista(F.map(com)),MUL=Object.fromEntries(Object.entries(MU).map(([k,m])=>[k,m.n]).sort((a,b)=>a[1].localeCompare(b[1],'es')));
const dot=s=>`<span class="dot" style="background:${ST[s][1]}"></span>`;
const nom0=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,v[0]]));
T.granjas=()=>`<h2>Granjas</h2><input id="q" placeholder="Buscar REGA, municipio o empresa" value="${esc(FI.q)}"><div class="g fi"><label>Tipo<select data-f="t">${op(TI,FI.t,'Todos')}</select></label><label>Estatus<select data-f="s"><option value="*">Todos</option>${op(Object.fromEntries(Object.entries(ST).map(([k,v])=>[k,v[0]])),FI.s)}</select></label><label>PROGAPORC<select data-f="a"><option value="*">Todas</option>${op(nom0(AS),FI.a)}</select></label><label>Empresa<select data-f="e"><option value="">Todas</option>${op({'-':'Sin asignar',...EMP()},FI.e)}</select></label><label>Comarca<select data-f="c">${op(COM,FI.c,'Todas')}</select></label><label>Jabalí<select data-f="j">${op({1:'Sí',0:'No'},FI.j,'Todas')}</select></label><label>Medio ambiente<select data-f="m">${op(nom0(CD),FI.m,'Todos')}</select></label><label>A proteger<select data-f="p">${op({1:'Sí',0:'No'},FI.p,'Todas')}</select></label></div><div id="li"></div>`;

function mapaSVG(L,W,H,COLP){
if(!L.length)return '';
let x0=999,x1=-999,y0=99,y1=-99;
L.forEach(f=>{const p=f.ll;if(!p)return;if(p[1]<x0)x0=p[1];if(p[1]>x1)x1=p[1];if(p[0]<y0)y0=p[0];if(p[0]>y1)y1=p[0]});
if(x1<-900)return '';
const mx=Math.max((x1-x0)*.12,.05),my=Math.max((y1-y0)*.12,.04);
x0-=mx;x1+=mx;y0-=my;y1+=my;
const kx=Math.cos((y0+y1)/2*Math.PI/180);
const dx=(x1-x0)*kx,dy=(y1-y0),s=Math.min(W/dx,H/dy);
const AW=dx*s,AH=dy*s;
const px=lo=>((lo-x0)*kx*s).toFixed(1),py=la=>((y1-la)*s).toFixed(1);
const dentro=(a,b)=>a>=x0&&a<=x1&&b>=y0&&b<=y1;
let paths='';
for(const m of MUN){let hay=false;
 for(const p of (m.g||[])){for(const a of p){for(let i=0;i<a.length;i+=4){if(dentro(a[i][0],a[i][1])){hay=true;break}}if(hay)break}if(hay)break}
 if(!hay)continue;
 for(const p of (m.g||[])) for(const a of p){
  if(a.length<4)continue;let d='';
  for(let i=0;i<a.length;i+=2)d+=(i?'L':'M')+px(a[i][0])+' '+py(a[i][1]);
  paths+=`<path d="${d}Z" fill="#f4f8f2" stroke="#c3d4c7" stroke-width=".5"/>`}}
const pts=L.filter(f=>f.ll).map(f=>{const c=COLP?PRE(f)[1]:'#2E7D4F';
 return `<circle cx="${px(f.ll[1])}" cy="${py(f.ll[0])}" r="2.6" fill="${c}" stroke="#1b2a20" stroke-width=".5"/>`}).join('');
return `<svg xmlns="http://www.w3.org/2000/svg" width="${AW.toFixed(0)}" height="${AH.toFixed(0)}" viewBox="0 0 ${AW.toFixed(0)} ${AH.toFixed(0)}" style="max-width:100%;border:1px solid #c3d4c7;background:#fff">${paths}${pts}</svg>`}

/* ========== INFORME INDIVIDUAL POR GRANJA ========== */
const WMSH='https://www.ign.es/wms/pnoa-historico';
const ORTOS=[{l:'AMS_1956-1957',a:'1956-57',d:'Vuelo americano'},{l:'Interministerial_1973-1986',a:'1973-86',d:'Interministerial'},{l:'Nacional_1981-1986',a:'1981-86',d:'Vuelo nacional'},{l:'SIGPAC',a:'1997-2003',d:'SIGPAC'},{l:'PNOA2009',a:'2009',d:'PNOA'},{l:'PNOA2015',a:'2015',d:'PNOA'},{l:'PNOA2020',a:'2020',d:'PNOA'},{l:'PNOA2024',a:'2024',d:'PNOA (actual)'}];
function ortoURL(f,capa,px,m){const la=f.ll[0],lo=f.ll[1],dla=(m/2)/111320,dlo=(m/2)/(111320*Math.cos(la*Math.PI/180));
return WMSH+'?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS='+encodeURIComponent(capa)+'&STYLES=&CRS=EPSG:4258&BBOX='+[(la-dla).toFixed(7),(lo-dlo).toFixed(7),(la+dla).toFixed(7),(lo+dlo).toFixed(7)].join(',')+'&WIDTH='+px+'&HEIGHT='+px+'&FORMAT=image/jpeg'}
function cargaOrto(url){return new Promise(res=>{let t=setTimeout(()=>res({ok:false,url}),12000);
const prueba=cors=>{const i=new Image();if(cors)i.crossOrigin='anonymous';
i.onload=()=>{clearTimeout(t);if(!cors)return res({ok:true,url,ciego:1});
try{const c=document.createElement('canvas');c.width=c.height=28;const x=c.getContext('2d');x.drawImage(i,0,0,28,28);const d=x.getImageData(0,0,28,28).data;let mn=255,mx=0,op=0;
for(let k=0;k<d.length;k+=4){if(d[k+3]<12)continue;op++;const v=(d[k]+d[k+1]+d[k+2])/3;if(v<mn)mn=v;if(v>mx)mx=v}
res({ok:op>400&&mx-mn>14,url})}catch(e){res({ok:true,url,ciego:1})}};
i.onerror=()=>{if(cors)return prueba(false);clearTimeout(t);res({ok:false,url})};
i.src=url};prueba(true)})}
function mapaEnt(f,W,LADO){
const s=W/LADO,X=u=>((u-f.x)*s+W/2).toFixed(1),Y=v=>((f.y-v)*s+W/2).toFixed(1);
const ar=[[1000,'1 km'],[3000,'3 km'],[5000,'5 km']].filter(a=>a[0]*2<=LADO*1.02).map(a=>`<circle cx="${(W/2).toFixed(1)}" cy="${(W/2).toFixed(1)}" r="${(a[0]*s).toFixed(1)}" fill="none" stroke="#fff" stroke-width="1.6" stroke-dasharray="6 4" opacity=".92"/><text x="${(W/2).toFixed(1)}" y="${(W/2-a[0]*s-3).toFixed(1)}" fill="#fff" font="11px Arial" font-size="10.5" font-weight="700" text-anchor="middle" style="paint-order:stroke;stroke:#000;stroke-width:2.6">${a[1]}</text>`).join('');
const vec=F.filter(o=>o!==f&&o.x!=null&&Math.abs(o.x-f.x)<=LADO/2&&Math.abs(o.y-f.y)<=LADO/2).map(o=>{const e=est(o,FD);
return `<circle cx="${X(o.x)}" cy="${Y(o.y)}" r="5" fill="${ST[e][1]}" stroke="#000" stroke-width="1.1"/>`}).join('');
const ins=(typeof INS!=='undefined'?INS:[]).filter(i=>Math.abs(i.x-f.x)<=LADO/2&&Math.abs(i.y-f.y)<=LADO/2).map(i=>{const c=i.mat?'#7B2D26':'#106A1B';
return `<rect x="${(+X(i.x)-5).toFixed(1)}" y="${(+Y(i.y)-5).toFixed(1)}" width="10" height="10" fill="${c}" stroke="#fff" stroke-width="1.3"/>`}).join('');
const esc1=1000*s;
return `<div style="position:relative;width:${W}px;height:${W}px;margin:0 auto;border:1px solid #9aa89f;border-radius:4px;overflow:hidden;background:#dfe6e0">
<img src="${ortoURL(f,'PNOA2024',W,LADO)}" width="${W}" height="${W}" style="display:block;width:${W}px;height:${W}px">
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}" viewBox="0 0 ${W} ${W}" style="position:absolute;left:0;top:0">
${ar}${ins}${vec}
<circle cx="${(W/2).toFixed(1)}" cy="${(W/2).toFixed(1)}" r="9" fill="#D32F2F" stroke="#fff" stroke-width="2.4"/>
<rect x="12" y="${W-26}" width="${esc1.toFixed(1)}" height="7" fill="#fff" stroke="#000" stroke-width="1"/>
<text x="12" y="${W-30}" font-size="10.5" font-weight="700" fill="#fff" style="paint-order:stroke;stroke:#000;stroke-width:2.6">1 km</text>
</svg></div>`}
async function ortosDe(f){const R=await Promise.all(ORTOS.map(async o=>({...o,...await cargaOrto(ortoURL(f,o.l,330,600))})));const OK=R.filter(o=>o.ok);return{OK,ciego:OK.some(o=>o.ciego)}}
const WCAT='https://ovc.catastro.meh.es/Cartografia/WMS/ServidorWMS.aspx';
function catURL(f,px,m){const la=f.ll[0],lo=f.ll[1],dla=(m/2)/111320,dlo=(m/2)/(111320*Math.cos(la*Math.PI/180));
return WCAT+'?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=Catastro&STYLES=&SRS=EPSG:4326&BBOX='+[(lo-dlo).toFixed(7),(la-dla).toFixed(7),(lo+dlo).toFixed(7),(la+dla).toFixed(7)].join(',')+'&WIDTH='+px+'&HEIGHT='+px+'&FORMAT=image/png'}
function cuadro(url,W,tit,lado,cruz){
const e1=(()=>{for(const v of [200,100,50,25,10]){const p=v/lado*W;if(p<W*.45&&p>W*.14)return[v,p]}return[50,50/lado*W]})();
return `<figure style="margin:0;flex:1 1 0">
<div style="font-size:8pt;color:#44584a;margin:0 0 2px">${tit}</div>
<div style="position:relative;width:100%;border:.8px solid #9aa89f;line-height:0">
<img src="${url}" width="${W}" height="${W}" style="display:block;width:100%;height:auto">
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${W}" style="position:absolute;left:0;top:0;width:100%;height:100%">
${cruz?`<g stroke="#D32F2F" stroke-width="1.6"><line x1="${W/2}" y1="${W/2-16}" x2="${W/2}" y2="${W/2-6}"/><line x1="${W/2}" y1="${W/2+6}" x2="${W/2}" y2="${W/2+16}"/><line x1="${W/2-16}" y1="${W/2}" x2="${W/2-6}" y2="${W/2}"/><line x1="${W/2+6}" y1="${W/2}" x2="${W/2+16}" y2="${W/2}"/></g><circle cx="${W/2}" cy="${W/2}" r="3.2" fill="#D32F2F" stroke="#fff" stroke-width="1.1"/>`:''}
<g font-family="Arial" font-size="8.5" fill="#fff" style="paint-order:stroke;stroke:#000;stroke-width:2.2">
<text x="${W-9}" y="15" text-anchor="end" font-weight="700">N</text></g>
<rect x="8" y="${W-14}" width="${e1[1].toFixed(1)}" height="4" fill="#fff" stroke="#000" stroke-width=".8"/>
<text x="8" y="${W-18}" font-family="Arial" font-size="8.5" font-weight="700" fill="#fff" style="paint-order:stroke;stroke:#000;stroke-width:2.2">${e1[0]} m</text>
</svg></div></figure>`}
function mapaDet(f,lado){
return `<div style="display:flex;gap:9px;margin:3px 0 2px">
${cuadro(ortoURL(f,'PNOA2024',620,lado),620,'a) Ortofoto a\u00e9rea (PNOA)',lado,1)}
${cuadro(catURL(f,620,lado),620,'b) Parcelario catastral',lado,1)}
</div>`}
function bbxM(ms){let a0=99,a1=-99,o0=999,o1=-999;
ms.forEach(m=>(m.g||[]).forEach(p=>p.forEach(q=>{for(let i=0;i<q.length;i+=2){const c=q[i];if(c[0]<o0)o0=c[0];if(c[0]>o1)o1=c[0];if(c[1]<a0)a0=c[1];if(c[1]>a1)a1=c[1]}})));
return a1<-90?null:[a0,o0,a1,o1]}
function panelAdm(ctx,sel,foco,pt,W,H,tit,rot,bb){
const b=bb||bbxM(ctx);if(!b)return '';
const cla=(b[0]+b[2])/2,clo=(b[1]+b[3])/2,k=Math.cos(cla*Math.PI/180);
const dla=(b[2]-b[0])/2*1.06,dlo=(b[3]-b[1])/2*1.06;
const s=Math.min(W/(dlo*2*k),H/(dla*2));
const A1=cla+H/(2*s),A0=cla-H/(2*s),O0=clo-W/(2*s*k),O1=clo+W/(2*s*k);
const X=lo=>((lo-O0)*k*s).toFixed(1),Y=la=>((A1-la)*s).toFixed(1);
const amp=O1-O0;const paso=n=>amp<0.9?1:(n>400?3:n>100?2:1);
const dib=(ms,pa)=>{let d='';ms.forEach(m=>(m.g||[]).forEach(p=>p.forEach(q=>{if(q.length<6)return;let t='';
for(let i=0;i<q.length;i+=pa)t+=(i?'L':'M')+X(q[i][0])+' '+Y(q[i][1]);d+=t+'Z '})));return d};
const dc=dib(ctx,paso(ctx.length)),ds=sel&&sel.length?dib(sel,paso(sel.length)):'',df=foco&&foco.length?dib(foco,2):'';
const kmpx=1000*s/111320*111320/111320*s?0:0;
const esc=(()=>{const m=[100000,50000,20000,10000,5000,2000,1000];for(const v of m){const px=v*s/111320;if(px<W*.42&&px>W*.15)return[v,px]}return[10000,10000*s/111320]})();
const pto=pt?`<circle cx="${X(pt[1])}" cy="${Y(pt[0])}" r="4.6" fill="#D32F2F" stroke="#fff" stroke-width="1.5"/>`:'';
return `<figure style="margin:0;flex:1 1 0">
<div style="font-size:8pt;color:#44584a;margin:0 0 2px">${tit}</div>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block;width:100%;height:auto;border:.8px solid #9aa89f">
<rect x="0" y="0" width="${W}" height="${H}" fill="#e8eff5"/>
<path d="${dc}" fill="#f8f8f6" fill-rule="evenodd" stroke="#c6cfc6" stroke-width=".35" stroke-linejoin="round"/>
${ds?`<path d="${ds}" fill="#DCEBCF" fill-rule="evenodd" stroke="#7FA86A" stroke-width=".7" stroke-linejoin="round"/>`:''}
${df?`<path d="${df}" fill="#2E7D4F" fill-rule="evenodd" stroke="#14532b" stroke-width=".9" stroke-linejoin="round"/>`:''}
${pto}
<g font-family="Arial" font-size="7.5" fill="#44584a">
<text x="${W-13}" y="13" text-anchor="middle" font-weight="700" font-size="8">N</text>
<path d="M${W-13} 16 L${W-16} 25 L${W-13} 22.5 L${W-10} 25 Z" fill="#44584a"/>
<rect x="7" y="${H-13}" width="${esc[1].toFixed(1)}" height="3" fill="#44584a"/>
<text x="7" y="${H-16}">${esc[0]>=1000?esc[0]/1000+' km':esc[0]+' m'}</text>
</g>${rot?`<g><rect x="${(W-rot.length*4.6-10).toFixed(0)}" y="${H-16}" width="${(rot.length*4.6+6).toFixed(0)}" height="12" fill="#fff" fill-opacity=".82"/><text x="${W-7}" y="${H-7}" font-family="Arial" font-size="8" font-style="italic" fill="#1A4731" text-anchor="end">${rot}</text></g>`:''}
</svg></figure>`}
function mapaAdm(f){
const pv=String(f.m).slice(0,2),cm=com(f);
const mp=MUN.filter(m=>String(m.i||'').slice(0,2)==pv);
const mc=MUN.filter(m=>MU[m.i]&&MU[m.i].c==cm);
const mm=MUN.filter(m=>String(m.i)==String(f.m));
if(!mp.length||!mm.length)return '';
const ctx3=mc.length>1?mc:mp;
return `<div style="display:flex;gap:8px;margin:3px 0 2px">
${panelAdm(MUN,mp,mm,f.ll,206,168,'a) Comunitat Valenciana',esc(PR[pv]||''))}
${panelAdm(mp,mc.length?mc:mm,mm,f.ll,206,168,'b) Provincia de '+esc(PR[pv]||''),esc(cm))}
${(()=>{const q=bbxM(mm);if(!q)return '';const ca=(q[0]+q[2])/2,co=(q[1]+q[3])/2,r=Math.max((q[2]-q[0])/2,(q[3]-q[1])/2)*2.6;return panelAdm(mp,mc.length?mc:mm,mm,f.ll,206,168,'c) Entorno del t\u00e9rmino municipal',esc(mun(f)),[ca-r,co-r*1.35,ca+r,co+r*1.35])})()}
</div>`}
function cuerpoG(f,OK,ciego,hoy){
const s=est(f,FD),u=ultAn(f,FD),cad=cadu(f,FD),a=amb(f),co=S.co[f.r];
const V=F.filter(o=>o!==f&&o.x!=null).map(o=>({o,d:dis(o,f)}));
const v3=V.filter(o=>o.d<=3000).sort((x,y)=>x.d-y.d);const VP=V.slice().sort((x,y)=>x.d-y.d);
const ocu=f.c>0?Math.round(f.n*100/f.c):null;
const dist=(L)=>{let b=null;for(const i of L){const d=Math.hypot(i.x-f.x,i.y-f.y);if(!b||d<b.d)b={i,d}}return b};
const IN=(typeof INS!=='undefined'?INS:[]);
const mat=dist(IN.filter(i=>i.mat&&!i.np)),mao=dist(IN.filter(i=>i.mat&&i.np)),fab=dist(IN.filter(i=>!i.mat)),fpm=dist(IN.filter(i=>!i.mat&&i.pm));
const an=S.an.filter(x=>x.r==f.r).sort((x,y)=>x.f<y.f?1:-1).slice(0,8);
const cri=[];
if(!s)cri.push(S.an.some(x=>x.r==f.r)?'Sin estatus sanitario asignado, aunque tiene analíticas registradas.':'Sin estatus sanitario: no se ha registrado ninguna analítica.');
else if(cad)cri.push('Estatus sin confirmar: la última analítica tiene más de '+CAD+' meses.');
if(s=='I')cri.push('Granja inestable.');
const vi=v3.filter(o=>est(o.o,FD)=='I');
if(vi.length)cri.push(vi.length+(vi.length==1?' granja inestable a menos de 3 km (a '+km(vi[0].d)+').':' granjas inestables a menos de 3 km, la más cercana a '+km(vi[0].d)+'.'));
if((f.v1||0)>=3)cri.push((f.v1||0)+' granjas a menos de 1 km.');
const pd=PRE(f)[0];if(pd=='Alta'||pd=='Muy alta')cri.push('Densidad porcina del entorno '+pd.toLowerCase()+': '+nf(f.w3||0)+' animales a 3 km.');
if(mat&&mat.d<5000)cri.push('Matadero de porcino a '+km(mat.d)+'.');
if(fpm&&fpm.d<3000)cri.push('Fábrica de pienso medicamentoso a '+km(fpm.d)+'.');
if(jab(f))cri.push('Municipio con sobreabundancia declarada de jabalí.');
if(!f.h)cri.push('Sin hidrólisis autorizada: depende de la recogida de cadáveres.');
if(a&&a.i&&a.i!='No')cri.push('Riesgo de inundación: '+a.i+'.');
if(a&&a.h!==null&&a.h<100)cri.push('Cauce o acequia a '+dm(a.h)+'.');
const fi=(t,v)=>`<tr><td>${t}</td><td>${v}</td></tr>`;
return `<div class="cab"><h1>${esc(f.r)} &nbsp;·&nbsp; ${esc(TI[f.tt]||'')}</h1><h2>${esc(mun(f))} (${esc(com(f))}) &nbsp;·&nbsp; ${esc(f.e||'Sin empresa asignada')}</h2></div>
<div class="sub">Plan de Control de Enfermedades Respiratorias (PRRS) &nbsp;·&nbsp; PROGAPORC, C.V. &nbsp;·&nbsp; Informe de explotación a ${hoy}</div>
<h3 style="margin-top:4px">Localización administrativa</h3>
<p class="leg" style="margin:0 0 5px"><b>${esc(PR[String(f.m).slice(0,2)]||'')}</b> &rsaquo; <b>${esc(com(f))}</b> &rsaquo; <b>${esc(mun(f))}</b></p>
${mapaAdm(f)}
<p class="leg" style="margin:1px 0 11px"><b>Figura 1.</b> Situación de la explotación en la Comunitat Valenciana, la provincia y la comarca. En verde oscuro, el término municipal; el punto rojo es la explotación. Fuente: límites municipales del Institut Cartogràfic Valencià; elaboración propia.</p>
<table class="c"><tr>
<td><div class="n">${nf(f.n||0)}</div><div class="t">Censo</div></td>
<td><div class="n">${nf(f.c||0)}</div><div class="t">Capacidad</div></td>
<td><div class="n">${ocu===null?'–':ocu+'%'}</div><div class="t">Ocupación</div></td>
<td><div class="n" style="color:${ST[s][1]=='#fff'?'#1A4731':ST[s][1]}">${ST[s][0]}</div><div class="t">Estatus sanitario</div></td>
<td><div class="n">${f.v3||0}</div><div class="t">Granjas a 3 km</div></td>
<td><div class="n" style="color:${PRE(f)[1]}">${PRE(f)[0]}</div><div class="t">Densidad del entorno</div></td>
</tr></table>
${cri.length?`<div class="cri"><b>Puntos de atención</b><ul>${cri.map(c=>`<li>${esc(c)}</li>`).join('')}</ul></div>`:`<div class="ok"><b>Sin puntos de atención destacables</b> con los datos disponibles a la fecha.</div>`}
<h3>Identificación y ubicación</h3>
<table class="d">
${fi('Código REGA','<b>'+esc(f.r)+'</b>')}
${fi('Clasificación zootécnica',esc(TI[f.tt]||'')+(f.z&&f.z!=TI[f.tt]?' <span style="color:#5c6b61">(en REGA: '+esc(f.z)+')</span>':''))}
${fi('Empresa',esc(f.e||'Sin asignar'))}
${fi('PROGAPORC',esc(AS[aso(f)][0]))}
${fi('Municipio',esc(mun(f))+' · '+esc(com(f))+' · '+esc(PR[f.m.slice(0,2)]||''))}
${fi('Coordenadas UTM 30 (ETRS89)','X '+nf(Math.round(f.x))+' &nbsp; Y '+nf(Math.round(f.y)))}
${fi('Coordenadas geográficas',f.ll[0].toFixed(6)+'  /  '+f.ll[1].toFixed(6))}
${fi('Origen de la ubicación',S.ed[f.r]&&S.ed[f.r].x?'<b>Corregida a mano</b>'+(S.ed[f.r].fx?' el '+fd(S.ed[f.r].fx):'')+', no es la del censo':'La que consta en el censo oficial')}
${fi('Eliminación de cadáveres',f.h?'<b>Hidrólisis autorizada en la propia explotación</b>':'Retirada por gestor autorizado')}
${fi('Zonas del plan',esc(zonasDe(f).join(', ')||'Ninguna'))}
${f.nueva?fi('Origen del dato','<b>Añadida a mano</b>, no procede del censo oficial'+(f.ap?'. Ubicación aproximada.':'')):''}
</table>
<h3>Situación sanitaria</h3>
<table class="d">
${fi('Estatus a '+fd(FD),'<b style="color:'+(ST[s][1]=='#fff'?'#1b2a20':ST[s][1])+'">'+ST[s][0]+'</b>'+(cad?' <b>(sin confirmar)</b>':''))}
${fi('Última analítica registrada',u?fd(u)+' · hace '+meses(u,FD)+' meses':'Ninguna. El estatus procede del censo inicial.')}
${fi('Analíticas registradas',S.an.filter(x=>x.r==f.r).length)}
</table>
${an.length?`<table class="l"><tr><th>Fecha</th><th>Técnica</th><th>Muestra</th><th>Boletín</th><th>Determ.</th><th>Positivas</th><th>Cepa</th></tr>${an.map(x=>`<tr><td>${fd(x.f)}</td><td>${esc(x.t||'')}</td><td>${esc(x.mu||'')}</td><td>${esc(x.b||'')}</td><td>${x.n??''}</td><td>${x.pos??''}</td><td>${esc(x.cep||'')}</td></tr>`).join('')}</table>`:''}
<h3>El entorno de la explotación</h3>
${mapaEnt(f,660,12000)}
<p class="leg"><b>Figura 2.</b> Ortofoto PNOA. Círculo rojo: la explotación. Círculos blancos: 1, 3 y 5 km. Puntos de color: granjas vecinas según su estatus (${Object.keys(ST).map(k=>`<span style="color:${ST[k][1]=='#fff'?'#777':ST[k][1]};font-weight:700">■</span> ${ST[k][0]}`).join(' &nbsp; ')}). Cuadrados: <span style="color:#106A1B;font-weight:700">■</span> fábricas de pienso, <span style="color:#7B2D26;font-weight:700">■</span> mataderos.</p>
<h3>Detalle de la explotación</h3>
${mapaDet(f,400)}
<p class="leg" style="margin:1px 0 10px"><b>Figura 3.</b> Detalle de la explotación sobre un encuadre de 400 metros de lado: a la izquierda, ortofoto aérea; a la derecha, el mismo encuadre sobre el parcelario catastral. La cruz roja marca la ubicación registrada. Fuente: Instituto Geográfico Nacional (PNOA) y Dirección General del Catastro.</p>
<h3>Densidad porcina del entorno</h3>
<table class="l"><tr><th>Radio</th><th>Granjas</th><th>Censo porcino</th></tr>
<tr><td>1 km</td><td>${f.v1||0}</td><td>${nf(f.w1||0)}</td></tr>
<tr><td>3 km</td><td><b>${f.v3||0}</b></td><td><b>${nf(f.w3||0)}</b></td></tr>
<tr><td>5 km</td><td>${f.v5||0}</td><td>${nf(f.w5||0)}</td></tr></table>
<p class="leg">Clasificación por censo porcino a 3 km: <b style="color:${PRE(f)[1]}">${PRE(f)[0]}</b>. Baja menos de 2.000 animales, media hasta 10.000, alta hasta 30.000 y muy alta por encima.</p>
${v3.length?`<h3>Granjas a menos de 3 km</h3><table class="l"><tr><th>REGA</th><th>Municipio</th><th>Tipo</th><th>Censo</th><th>Empresa</th><th>Estatus</th><th>Distancia</th></tr>${v3.slice(0,22).map(o=>`<tr><td>${esc(o.o.r)}</td><td>${esc(mun(o.o))}</td><td>${esc(TI[o.o.tt]||'')}</td><td>${nf(o.o.n||0)}</td><td>${esc(o.o.e||'Sin asignar')}</td><td style="color:${ST[est(o.o,FD)][1]=='#fff'?'#1b2a20':ST[est(o.o,FD)][1]};font-weight:700">${ST[est(o.o,FD)][0]}</td><td>${km(o.d)}</td></tr>`).join('')}</table>${v3.length>22?`<p class="leg">Se muestran las 22 más próximas de ${v3.length}.</p>`:''}`:'<h3>Granjas m\u00e1s pr\u00f3ximas</h3><p class="leg">No hay ninguna granja a menos de 3 km. Se indican las m\u00e1s cercanas del censo.</p>'+(VP.length?`<table class="l"><tr><th>REGA</th><th>Municipio</th><th>Tipo</th><th>Censo</th><th>Empresa</th><th>Estatus</th><th>Distancia</th></tr>${VP.slice(0,6).map(o=>`<tr><td>${esc(o.o.r)}</td><td>${esc(mun(o.o))}</td><td>${esc(TI[o.o.tt]||'')}</td><td>${nf(o.o.n||0)}</td><td>${esc(o.o.e||'Sin asignar')}</td><td style="color:${ST[est(o.o,FD)][1]};font-weight:700">${ST[est(o.o,FD)][0]}</td><td>${km(o.d)}</td></tr>`).join('')}</table>`:'<p class="leg">No hay otras granjas en el censo.</p>')}
<h3>Instalaciones relacionadas más próximas</h3>
<table class="d">
${fi('Matadero de porcino',mat?'<b>'+km(mat.d)+'</b> · '+esc(mat.i.n||'')+(mat.i.no?' <span style="color:#5c6b61">('+esc(mat.i.no)+')</span>':''):'Ninguno localizado')}
${mao?fi('Matadero de otras especies',km(mao.d)+' · '+esc(mao.i.n||'')):''}
${fi('Fábrica de pienso',fab?'<b>'+km(fab.d)+'</b> · '+esc(fab.i.n||''):'Ninguna localizada')}
${fi('Fábrica con pienso medicamentoso',fpm?'<b>'+km(fpm.d)+'</b> · '+esc(fpm.i.n||''):'Ninguna localizada')}
${fi('Centro de inseminación','<span style="color:#8a6d3b">Pendiente: el registro ARCA del Ministerio no está accesible.</span>')}
</table>
<h3>Fauna silvestre y terrenos cinegéticos</h3>
<table class="d">
${fi('Municipio con sobreabundancia de jabalí',jab(f)?'<b>Sí</b>':'No')}
${fi('Terreno cinegético',co?esc(cotxt(co).replace(/<[^>]+>/g,'')):'No se ha podido consultar')}
</table>
<h3>Purines, agua y espacios protegidos</h3>
${a?`<table class="d">${filasA(a).map(x=>fi(esc(x[0]),esc(x[1]))).join('')}</table>`:`<p class="leg">No ha sido posible consultar la cartografía oficial de la Generalitat en este momento. Vuelve a generar el informe más tarde.</p>`}
<div class="pb"></div>
<h3>Evolución de la explotación en las ortofotos</h3>
${OK.length?`<p class="leg">Mismo encuadre de 600 metros de lado en todas las imágenes, centrado en la explotación. Permite ver en qué vuelo aparecen las construcciones por primera vez.</p><div class="ot">${OK.map(o=>`<figure><img src="${o.url}"><figcaption>${o.a}</figcaption><div style="font-size:7.5pt;color:#5c6b61">${o.d}</div></figure>`).join('')}</div>${ciego?'<p class="leg">Nota: no ha sido posible comprobar automáticamente si todos los vuelos cubren esta zona, así que alguna imagen puede salir en blanco.</p>':`<p class="leg">Se muestran ${OK.length} de los ${ORTOS.length} vuelos consultados. Los que no aparecen no cubren esta ubicación.</p>`}`:'<p class="leg">No se han podido obtener las ortofotos históricas del IGN en este momento.</p>'}
<div class="pie">Informe generado por la aplicación PCER de PROGAPORC, C.V. el ${hoy}. Censo y clasificación procedentes del Registro General de Explotaciones Ganaderas. Ortofotos del Plan Nacional de Ortofotografía Aérea (IGN). Datos de cartografía ambiental y cinegética de la Generalitat Valenciana. El estatus sanitario refleja la información cargada en la aplicación a la fecha del informe.</div>
`}
function cabInf(TIT){return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(TIT)}</title><style>
*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;color-adjust:exact!important}
@page{size:A4;margin:10mm}
body{font:9.5pt Arial,Helvetica,sans-serif;color:#1b2a20;margin:0}
.cab{background:#1A4731;color:#fff;padding:10px 13px;border-radius:5px 5px 0 0}
.cab h1{font-size:15pt;margin:0 0 2px;letter-spacing:.3px}
.cab h2{font-size:10.5pt;margin:0;font-weight:400;color:#A9D08E}
.sub{background:#106A1B;color:#fff;padding:4px 13px;font-size:9pt;border-radius:0 0 5px 5px;margin-bottom:11px}
h3{font-size:10.5pt;color:#1A4731;margin:13px 0 5px;padding-bottom:2px;border-bottom:1.6px solid #A9D08E}
table.d{border-collapse:collapse;width:100%;margin-bottom:4px}
table.d td{border:1px solid #d7e2d9;padding:3px 7px;vertical-align:top}
table.d td:first-child{background:#f2f7f2;width:38%;color:#44584a}
table.l{border-collapse:collapse;width:100%;font-size:8.5pt}
table.l th{background:#1A4731;color:#fff;padding:3px 5px;text-align:left;font-weight:700}
table.l td{border-bottom:1px solid #e0e8e1;padding:2.5px 5px}
table.c{border-collapse:separate;border-spacing:4px 0;width:100%;margin:0 -4px 10px}
table.c td{border-radius:4px;padding:7px 4px;text-align:center;border:1px solid rgba(0,0,0,.08);background:#f2f7f2}
.n{font:700 16pt Arial;line-height:1;color:#1A4731}.t{font-size:7.5pt;margin-top:1px;color:#5c6b61}
.cri{background:#FDF3F2;border:1.4px solid #D32F2F;border-radius:5px;padding:8px 11px;margin:10px 0}
.cri b{color:#B3261E}.cri ul{margin:4px 0 0;padding-left:17px}.cri li{margin:1.5px 0}
.ok{background:#F1F8F1;border:1.4px solid #2E7D4F;border-radius:5px;padding:8px 11px;margin:10px 0}
.ot{display:flex;flex-wrap:wrap;gap:6px;margin-top:5px}
.ot figure{margin:0;width:calc(25% - 5px);text-align:center}
.ot img{width:100%;display:block;border:1px solid #9aa89f;border-radius:3px}
.ot figcaption{font-size:8pt;font-weight:700;color:#1A4731;margin-top:2px}
.leg{font-size:8pt;color:#5c6b61;margin:4px 0 0}
.pie{margin-top:12px;border-top:1px solid #c9d8c2;padding-top:5px;font-size:7.5pt;color:#6b7a70}
.pb{page-break-before:always}
.no{display:block}@media print{.no{display:none}}
</style></head><body>
<div class="no" style="background:#1A4731;padding:9px;text-align:center"><button onclick="window.print()" style="font:700 11pt Arial;background:#fff;color:#1A4731;border:0;border-radius:4px;padding:7px 18px;cursor:pointer">Imprimir o guardar en PDF</button><div style="color:#A9D08E;font:11px Arial;margin-top:6px">En el cuadro de impresión, abre <b style="color:#fff">M\u00e1s configuraciones</b> y desmarca <b style="color:#fff">Encabezados y pies de p\u00e1gina</b> para que no salgan la fecha ni la direcci\u00f3n. Elige Destino: <b style="color:#fff">Guardar como PDF</b>.</div></div>
`}
async function infGranja(f){return infGranjas(f?[f]:[])}
async function infGranjas(LG){
const L=(LG||[]).filter(f=>f&&f.x!=null&&f.ll);
if(!L.length){okv(0,'Sin granjas','<p>No hay ninguna granja con ubicacion para hacer el informe.</p>');return}
if(L.length>12&&!confirm('Vas a generar '+L.length+' informes y pedir '+(L.length*ORTOS.length)+' fotos aereas al IGN. Puede tardar varios minutos. Continuar?'))return;
const w=window.open('','_blank');
if(!w){okv(0,'Ventana bloqueada','<p>El navegador ha bloqueado la ventana del informe. Permite las ventanas emergentes para esta pagina y vuelve a intentarlo.</p>');return}
w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Generando</title></head><body style="font:12pt Arial;padding:40px;color:#1A4731">Generando '+L.length+(L.length==1?' informe':' informes')+'. No cierres esta ventana.</body></html>');w.document.close();
const hoy=new Date().toLocaleDateString('es-ES',{day:'2-digit',month:'long',year:'numeric'});
const P=[];
let hubo=0;
for(let k=0;k<L.length;k++){const pre='Informe '+(k+1)+' de '+L.length+': ';
if(!amb(L[k])){nota(pre+'consultando la cartografia oficial (cotos, agua y espacios protegidos)...');try{await coto(L[k]);hubo=1}catch(e){}}
nota(pre+'pidiendo las ortofotos al IGN...');
let o;try{o=await ortosDe(L[k])}catch(e){o={OK:[],ciego:0}}
P.push(cuerpoG(L[k],o.OK,o.ciego,hoy))}
if(hubo){try{save()}catch(e){}}
const nz=$('#nota');if(nz)nz.style.display='none';
const TIT=L.length==1?'PCER - '+L[0].r:'PCER - '+L.length+' explotaciones';
w.document.open();w.document.write(cabInf(TIT)+P.join('<div class="pb"></div>')+'</body></html>');w.document.close()}

function infEmp(){const L=F.filter(pasa);
if(!L.length){okv(0,'Sin granjas','<p>No hay granjas con los filtros actuales.</p>');return}
const emp=FI.e&&FI.e!='-'?FI.e:(FI.e=='-'?'Sin empresa asignada':'Todas las empresas');
const hoy=new Date().toLocaleDateString('es-ES',{day:'2-digit',month:'long',year:'numeric'});
const cen=L.reduce((k,f)=>k+(+f.n||0),0);
const sd=L.filter(f=>!est(f,FD)).length;
const alt=L.filter(f=>{const p=PRE(f)[0];return p=='Alta'||p=='Muy alta'}).length;
const hid=L.filter(f=>f.h).length;
const geo=true;
const porMun={};L.forEach(f=>{const m=mun(f)||'Sin municipio';(porMun[m]=porMun[m]||[]).push(f)});
const muns=Object.keys(porMun).sort((a,b)=>a.localeCompare(b,'es'));
const svg=mapaSVG(L,640,430,geo);
const cif=(n,t,c)=>`<td style="border:1px solid #c9d8c2;padding:7px 10px;text-align:center"><div style="font:700 19pt Arial;color:${c||'#1A4731'};line-height:1.1">${n}</div><div style="font-size:8.5pt;color:#5c6b61">${t}</div></td>`;
const h=`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>PCER - ${esc(emp)}</title><style>
*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;color-adjust:exact!important}
@page{size:A4;margin:11mm}
body{font:10pt Arial,Helvetica,sans-serif;color:#1b2a20;margin:0}
.cab{background:#1A4731;color:#fff;padding:11px 14px;border-radius:5px 5px 0 0}
.cab h1{font-size:14.5pt;margin:0 0 2px;font-weight:700;letter-spacing:.2px}
.cab h2{font-size:11pt;margin:0;font-weight:400;color:#A9D08E}
.sub{background:#106A1B;color:#fff;padding:5px 14px;font-size:9.5pt;border-radius:0 0 5px 5px;margin-bottom:12px}
table.c{border-collapse:separate;border-spacing:5px 0;width:100%;margin:0 -5px 12px}
table.c td{border-radius:5px;padding:9px 6px;text-align:center;border:1px solid rgba(0,0,0,.08)}
.n{font:700 20pt Arial;line-height:1}.t{font-size:8pt;margin-top:2px;opacity:.85}
.mapa{border:1px solid #c3d4c7;border-radius:5px;padding:6px;background:#fff;text-align:center}
.leg{font-size:8.5pt;color:#5c6b61;margin:5px 0 0;text-align:center}
.leg i{display:inline-block;width:10px;height:10px;border:1px solid #1b2a20;border-radius:50%;vertical-align:-1px;margin:0 3px 0 10px}
h3{font-size:11pt;color:#1A4731;margin:13px 0 4px;border-bottom:1.5px solid #A9D08E;padding-bottom:3px}
table.l{border-collapse:collapse;width:100%;font-size:8.5pt}
table.l th{background:#1A4731;color:#fff;text-align:left;padding:4px 6px;font-weight:600}
table.l td{padding:3px 6px;border-bottom:.5px solid #dce7df;vertical-align:top}
table.l tr:nth-child(even) td{background:#f4f8f2}
.mu{font-weight:700;color:#1A4731}
.pz{display:inline-block;padding:1px 6px;border-radius:9px;font-size:7.5pt;color:#1b2a20}
.pie{font-size:7.5pt;color:#5c6b61;margin-top:11px;border-top:1px solid #cfd8d2;padding-top:6px;line-height:1.45}
@media print{tr{page-break-inside:avoid}thead{display:table-header-group}}
</style></head><body>
<div class="cab"><h1>Plan de Control de Enfermedades Respiratorias</h1><h2>PRRS &middot; PROGAPORC, C.V.</h2></div>
<div class="sub"><b>${esc(emp)}</b> &nbsp;&middot;&nbsp; informe de situaci&oacute;n a ${hoy}</div>
<table class="c"><tr>
<td style="background:#E8F3EA"><div class="n" style="color:#1A4731">${nf(L.length)}</div><div class="t">granjas</div></td>
<td style="background:#E8F3EA"><div class="n" style="color:#1A4731">${nf(cen)}</div><div class="t">animales de censo</div></td>
<td style="background:${sd?'#FBE4E0':'#E8F3EA'}"><div class="n" style="color:${sd?'#B03A28':'#1A4731'}">${nf(sd)}</div><div class="t">sin estatus sanitario</div></td>
${geo?`<td style="background:${alt?'#FDEBDC':'#E8F3EA'}"><div class="n" style="color:${alt?'#C25A14':'#1A4731'}">${nf(alt)}</div><div class="t">en zona de alta presi&oacute;n</div></td>`:''}
<td style="background:#E8F3EA"><div class="n" style="color:#1A4731">${nf(hid)}</div><div class="t">con hidr&oacute;lisis propia</div></td>
</tr></table>
${svg?`<div class="mapa">${svg}</div>
${geo?`<p class="leg">Densidad porcina del entorno: <i style="background:#FFF0A8"></i>baja <i style="background:#FDBE6F"></i>media <i style="background:#E8663C"></i>alta <i style="background:#8C2D04"></i>muy alta</p>`:`<p class="leg">Cada punto es una granja. Fondo: t&eacute;rminos municipales.</p>`}`:''}
<h3>Granjas por municipio</h3>
<table class="l"><thead><tr><th>Municipio</th><th>REGA</th><th>Tipo</th><th style="text-align:right">Censo</th><th>Estatus</th>${geo?'<th style="text-align:right">Granjas a 3 km</th><th>Densidad entorno</th>':''}</tr></thead><tbody>
${muns.map(m=>porMun[m].map((f,i)=>`<tr><td class="mu">${i?'':esc(m)}</td><td>${esc(f.r)}</td><td>${esc(TI[f.tt]||'')}</td><td style="text-align:right">${nf(f.n||0)}</td><td>${esc(ST[est(f,FD)][0])}</td>${geo?`<td style="text-align:right">${f.v3||0}</td><td><span class="pz" style="background:${PRE(f)[1]};${PRE(f)[0]=='Muy alta'?'color:#fff':''}">${PRE(f)[0]}</span></td>`:''}</tr>`).join('')).join('')}
</tbody></table>
<p class="pie"><b>Qu&eacute; es la densidad porcina del entorno.</b> Resume cu&aacute;nto ganado porcino rodea a cada explotaci&oacute;n. Para cada granja se miran las dem&aacute;s granjas del censo situadas a menos de 3 kil&oacute;metros y se suma el ganado que tienen entre todas. Se usan 3 km porque a esa distancia el virus del PRRS puede transmitirse por v&iacute;a a&eacute;rea cuando las condiciones acompa&ntilde;an, sin que haya ning&uacute;n contacto directo entre granjas. La columna "Granjas a 3 km" indica cu&aacute;ntas explotaciones vecinas tiene; la clasificaci&oacute;n (baja, media, alta o muy alta) se hace sobre el <b>n&uacute;mero de animales</b> de esas vecinas, no sobre cu&aacute;ntas son, porque no supone el mismo riesgo tener diez granjas peque&ntilde;as al lado que dos muy grandes. Los cortes empleados son menos de 2.000 animales, menos de 10.000, menos de 30.000 y 30.000 o m&aacute;s. <b>Son un criterio de trabajo de PROGAPORC y no una clasificaci&oacute;n oficial.</b> Una granja con densidad alta en su entorno dif&iacute;cilmente podr&aacute; sanearse por s&iacute; sola: necesita que se trabaje de forma coordinada en toda su zona. <br><br>Las granjas "sin estatus sanitario" son aquellas de las que no consta ninguna anal&iacute;tica en el sistema. El mapa representa los t&eacute;rminos municipales y la posici&oacute;n de cada granja seg&uacute;n el censo oficial. Informe generado el ${hoy} por PROGAPORC, C.V.</p>
</body></html>`;
const fr=document.createElement('iframe');fr.setAttribute('aria-hidden','true');fr.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';document.body.appendChild(fr);
const d=fr.contentWindow.document;d.open();d.write(h);d.close();
setTimeout(()=>{try{fr.contentWindow.focus();fr.contentWindow.print()}catch(e){}setTimeout(()=>fr.remove(),1800)},450)}

function expCSV(){const L=F.filter(pasa);
if(!L.length){okv(0,'Sin granjas','<p>No hay ninguna granja con los filtros que tienes puestos.</p>');return}
const H=['REGA','Municipio','Comarca','Tipo','Clasificacion','Censo','Capacidad','Empresa','PROGAPORC','Estatus sanitario','Ultima analitica','Meses desde la ultima','Sin confirmar (mas de 6 meses)','Hidrolisis autorizada','A proteger','Granjas a 1 km','Granjas a 3 km','Censo porcino a 3 km','Densidad porcina del entorno','Municipio con jabali','Ubicacion corregida','REVISAR: datos correctos (S/N)','REVISAR: censo real','REVISAR: fecha ultima analitica','REVISAR: pendiente de muestrear (S/N)','REVISAR: observaciones'];
const q=t=>{t=t==null?'':String(t);return /[";\n\r]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t};
const fl=L.map(f=>{const e=est(f,FD),u=ultAn(f,FD);
return [f.r,mun(f),com(f),TI[f.tt]||'',f.z||'',f.n||'',f.c||'',f.e||'Sin asignar',AS[aso(f)][0],ST[e][0],u?fd(u):'',u?meses(u,FD):'',cadu(f,FD)?'Si':'No',f.h?'Si':'No',prot(f)?'Si':'No',f.v1||0,f.v3||0,f.w3||0,PRE(f)[0],jab(f)?'Si':'No',S.ed[f.r]&&S.ed[f.r].x?'Si':'No','','','','',''].map(q).join(';')});
const csv='\ufeff'+[H.map(q).join(';'),...fl].join('\r\n');
const emp=FI.e&&FI.e!='-'?'_'+String(FI.e).replace(/[^A-Za-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,30):'';
const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
const a=document.createElement('a');a.href=url;a.download='PCER_granjas'+emp+'_'+FD+'.csv';document.body.appendChild(a);a.click();
setTimeout(()=>{URL.revokeObjectURL(url);a.remove()},2000);
okv(1,'Listado generado',`<p>Se han exportado <b>${nf(L.length)}</b> granjas${emp?' de '+esc(FI.e):''}.</p><p class="m" style="font-size:12px">Se abre con Excel haciendo doble clic. Las cinco ultimas columnas van en blanco, para que la empresa te devuelva lo que falte o lo que este mal.</p>`)}
const MG=new Set();
function nmg(){const b=$("#infm");if(b){b.textContent="Informe por granja ("+MG.size+")";b.style.opacity=MG.size?"1":".55"}}
function li(){const a=F.filter(pasa);$('#li').innerHTML=`<p><b>${nf(a.length)}</b> granjas <button id="exp" type="button" title="Descargar la lista filtrada para Excel" style="background:#106A1B;color:#fff;border:0;border-radius:4px;padding:3px 9px;font:12px Arial,sans-serif;cursor:pointer;margin-left:6px">Exportar a Excel</button><button id="infe" type="button" title="Informe en PDF de las granjas filtradas" style="background:#1A4731;color:#fff;border:0;border-radius:4px;padding:3px 9px;font:12px Arial,sans-serif;cursor:pointer;margin-left:5px">Informe PDF</button><button id="infm" type="button" title="Informe completo de cada granja marcada" style="background:#44584a;color:#fff;border:0;border-radius:4px;padding:3px 9px;font:12px Arial,sans-serif;cursor:pointer;margin-left:5px">Informe por granja (0)</button><button id="vmap" type="button" title="Centrar el mapa en las granjas filtradas" style="background:#1F5FA8;color:#fff;border:0;border-radius:4px;padding:3px 9px;font:12px Arial,sans-serif;cursor:pointer;margin-left:5px">Ver en el mapa</button></p>`+a.slice(0,80).map(f=>`<div class="it" data-r="${f.r}"><input type="checkbox" class="mg" data-g="${f.r}" ${MG.has(f.r)?"checked":""} title="Marcar para el informe" style="margin:0 6px 0 0;vertical-align:0">${dot(est(f,FD))}<b>${f.r}</b> · ${TI[f.tt]}<br><span class="m">${esc(mun(f))} · ${esc(f.e||'Sin asignar')} · ${AS[aso(f)][0]}${prot(f)?` · <b style="color:${PC}">A proteger</b>`:''}${cadu(f,FD)?` · <b>sin confirmar</b>`:''}${S.ed[f.r]?.x?` · <b style="color:#2E7D4F">ubicación corregida</b>`:''}</span></div>`).join('')+(a.length>80?'<p class="m">Se muestran las 80 primeras. Afina la búsqueda.</p>':'');const be=$('#exp');if(be)be.onclick=expCSV;const bi=$('#infe');if(bi)bi.onclick=infEmp;
$('#li').querySelectorAll('.mg').forEach(c=>{c.onclick=e=>e.stopPropagation();c.onchange=e=>{e.stopPropagation();const r=e.target.dataset.g;e.target.checked?MG.add(r):MG.delete(r);nmg()}});
const bv=$('#vmap');if(bv)bv.onclick=()=>{const q=a.filter(f=>f.ll);if(!q.length)return okv(0,'Sin ubicacion','<p>Las granjas filtradas no tienen coordenadas.</p>');rl.clearLayers();ir('mapa');setTimeout(()=>{if(q.length==1){map.setView(q[0].ll,15);aro([q[0]],[2000],0)}else{const bb=L.latLngBounds(q.map(f=>f.ll));if(bb.isValid())map.fitBounds(bb,{padding:[40,40]})}},80)};
const bm=$('#infm');if(bm)bm.onclick=()=>{if(!MG.size)return okv(0,'Ninguna granja marcada','<p>Marca la casilla de las granjas que quieras incluir y vuelve a pulsar.</p>');infGranjas([...MG].map(r=>IX[r]).filter(Boolean))};nmg()}
T.granjas.d=()=>{li();$('#q').oninput=e=>{FI.q=e.target.value;li();pinta()};document.querySelectorAll('[data-f]').forEach(s=>s.onchange=()=>{FI[s.dataset.f]=s.value;li();pinta()})};
const ficha=f=>{SEL=f;pinta();ir('ficha',f)};
const zonasDe=f=>S.z.filter(z=>enZona(z,z.R).some(o=>o.f===f)).map(z=>z.n);
T.ficha=f=>{const s=est(f,FD),v=F.filter(o=>o!==f).map(o=>({o,d:dis(o,f)})).filter(o=>o.d<=5000).sort((a,b)=>a.d-b.d),c=S.co[f.r],n2=v.filter(o=>o.d<=2000);return`<button class="b s x" data-a="lista">← Granjas</button><h2>${f.r}</h2>${f.nueva?`<p class="av">Granja añadida a mano, no viene del censo oficial.${f.ap?' Ubicación aproximada (centro del municipio): corrígela con «Corregir ubicación».':''}</p>`:''}${(()=>{const c=cadu(f,FD),u=ultAn(f,FD);return `<p>${dot(s)}<b>${ST[s][0]}</b> a ${fd(FD)}`+(s?`<br><span class="m">${u?`Última analítica: ${fd(u)}, hace ${meses(u,FD)} meses.`:'Estatus del censo inicial, sin analítica registrada.'}</span>`:'')+(c?`<br><b>Estatus sin confirmar:</b> han pasado más de ${CAD} meses.`:'')})()}<p style="display:none">${prot(f)?`<br><b style="color:${PC}">Granja a proteger</b>`:''}</p><table><tr><td>Tipo</td><td><select id="et">${op(TI,f.tt)}</select><span class="m">REGA: ${esc(f.z)}</span></td></tr><tr><td>Municipio</td><td>${esc(mun(f))} (${esc(com(f))})</td></tr><tr><td>Empresa</td><td><input id="ee" list="le" value="${esc(f.e)}" placeholder="Sin asignar"><datalist id="le">${op(EMP())}</datalist></td></tr><tr><td>PROGAPORC</td><td><select id="eas">${op(nom0(AS),aso(f))}</select></td></tr><tr><td>Censo / capacidad</td><td>${nf(f.n)} / ${nf(f.c)}</td></tr><tr><td>Zonas</td><td>${esc(zonasDe(f).join(', ')||'Ninguna')}</td></tr><tr><td>Vecinas</td><td>${f.v1||0} a 1 km, ${n2.length} a 2 km, ${f.v3||0} a 3 km, ${v.length} a 5 km</td></tr><tr><td>Censo porcino alrededor</td><td>${nf(f.w1||0)} a 1 km &middot; <b>${nf(f.w3||0)} a 3 km</b> &middot; ${nf(f.w5||0)} a 5 km<br><span class="m">Densidad del entorno: <b>${PRE(f)[0]}</b></span></td></tr><tr><td>Municipio con sobreabundancia de jabalí</td><td>${jab(f)?'Sí':'No'}</td></tr><tr><td>Coto</td><td id="cot">${cotxt(c)}</td></tr></table><h3>Purines y medio ambiente</h3>${amb(f)?`<table>${filasA(amb(f)).map(x=>`<tr><td>${x[0]}</td><td>${esc(x[1])}</td></tr>`).join('')}</table>`:`<p class="m">${c?.am?'La granja ha cambiado de ubicación: vuelve a consultar.':'Sin consultar.'}</p>`}<button class="b s" data-a="coto">Consultar coto y entorno</button><button class="b s" data-a="infgr" style="background:#1A4731;color:#fff">Informe completo de la granja</button><br>
<button class="b" data-a="verr">Ver radios en el mapa</button><button class="b s" data-a="infg">Informe de su entorno</button><button class="b s" data-a="prot">${prot(f)?'Quitar de granjas a proteger':'Marcar como granja a proteger'}</button><button class="b s" data-a="mover">Corregir ubicación</button>${f.nueva?'<button class="b s" data-a="quitag">Quitar del censo</button>':''}${f.a.length?`<div class="av">El censo trae ${f.a.length+1} ubicaciones para este REGA.${f.a.map((p,i)=>`<br>Otra a ${km(Math.hypot(p[0]-f.x,p[1]-f.y))} <button class="b s x" data-a="alt" data-i="${i}">Usar</button>`).join('')}</div>`:''}
${S.ed[f.r]?.x?'<p class="av" style="background:#E8F3EA;border:1px solid #2E7D4F;color:#1A4731"><b>Ubicación corregida a mano</b>'+(S.ed[f.r].fx?' el '+fd(S.ed[f.r].fx):'')+'. No es la del censo oficial.</p><button class="b s x" data-a="orig">Volver a la ubicación del censo</button>':''}
<h3>Documentos${S.doc?` (${S.doc.filter(d=>d.r==f.r).length})`:''}</h3>${S.doc?`<p class="m">Fichas de logística, autorizaciones, planos, informes… Quedan guardados con la granja y los ve cualquier usuario de la app.</p><div class="g"><label>Tipo<select id="dt">${op(lista(['Ficha de logística','Autorización del titular','Plano o croquis','Informe','Censo oficial','Fotografía','Otro']))}</select></label><label>Fecha<input id="df" type="date" value="${HOY}" max="${HOY}"></label></div><label class="f">Nota<input id="dn" placeholder="Opcional"></label><label class="b s" style="display:inline-block">Subir documento<input type="file" id="du" accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.csv,.txt" hidden></label>
${S.doc.filter(d=>d.r==f.r).sort((a,b)=>(a.f||'')<(b.f||'')?1:-1).map(d=>`<p>${d.f?fd(d.f):''} · <b>${esc(d.t||'Documento')}</b> · ${esc(d.n)}${d.no?`<br><span class="m">${esc(d.no)}</span>`:''} <button class="b s x" data-a="vdoc" data-i="${d.id}">Abrir</button><button class="b s x" data-a="qdoc" data-i="${d.id}">Borrar</button></p>`).join('')||'<p class="m">Todavía ninguno.</p>'}`:'<p class="av">Para guardar documentos falta ejecutar en Supabase el archivo <b>PCER_DOCS.txt</b>.</p>'}
<h3>Cambiar estatus</h3><div class="g"><label>Nuevo estatus<select id="ns">${op(Object.fromEntries(Object.entries(ST).map(([k,x])=>[k,x[0]])),s)}</select></label><label>Desde<input type="date" id="nf" value="${HOY}" max="${HOY}"></label></div><label class="f">Motivo o boletín<input id="nm"></label><button class="b" data-a="cambia">Guardar cambio</button>
<h3>Historial</h3>${hist(f).map(e=>`<p>${dot(e.s)}${fd(e.f)} · ${ST[e.s][0]}<br><span class="m">${esc(e.m)}</span>${e.id?` <button class="b s x" data-a="qe" data-i="${e.id}">Borrar</button>`:''}</p>`).join('')||'<p class="m">Sin datos sanitarios.</p>'}<h3>Analíticas</h3>${S.an.filter(a=>a.r==f.r).map(a=>`<p>${anx(a)}</p>`).join('')||'<p class="m">Ninguna registrada.</p>'}<button class="b s" data-a="nan">Añadir analítica</button>`};
T.ficha.d=f=>{const du=$('#du');if(du)du.onchange=e=>subeDoc(f,e.target.files[0]);$('#et').onchange=e=>{S.ed[f.r]={...S.ed[f.r],t:e.target.value};fin()};$('#eas').onchange=e=>{S.ed[f.r]={...S.ed[f.r],as:e.target.value};fin()};$('#ee').onchange=e=>{const v=e.target.value.trim().toUpperCase(),q={...S.ed[f.r]};if(v)q.e=v;else delete q.e;S.ed[f.r]=q;fin()}};
const cotxt=c=>c&&'n' in c?(c.n?`${esc(c.m)} ${esc(c.n)}`+(c.sj?`<br><span class="m">${nf(c.sj)} ha aptas para jabalí de ${nf(c.ha)} ha</span>`:''):'Fuera de coto'):'Sin consultar';
const pide=async(u,k=1)=>{for(let i=0;;i++){try{const r=await fetch(u);if(!r.ok)throw Error(r.status);const j=JSON.parse(await r.text());return j.features||[]}catch(e){if(i>=k)throw e;await new Promise(q=>setTimeout(q,900))}}};
const gfi=(sv,l,f)=>{const h=10;return pide(`${TM}${sv}?service=WMS&version=1.3.0&request=GetFeatureInfo&layers=${l}&query_layers=${l}&styles=&crs=EPSG:25830&bbox=${f.x-h},${f.y-h},${f.x+h},${f.y+h}&width=101&height=101&i=50&j=50&info_format=geojson`)};
const wfs=(sv,l,f,R)=>pide(`${TM}${sv}?service=WFS&version=2.0.0&request=GetFeature&typename=${l}&srsname=EPSG:25830&outputformat=${encodeURIComponent('application/json; subtype=geojson')}`+(f?`&count=3000&bbox=${f.x-R},${f.y-R},${f.x+R},${f.y+R},EPSG:25830`:''));
const partes=g=>!g?[]:g.type=='LineString'?[g.coordinates]:g.type=='MultiLineString'||g.type=='Polygon'?g.coordinates:g.type=='MultiPolygon'?g.coordinates.flat():[];
const caja=F=>F.map(f=>{const P=partes(f.geometry);let a=1/0,b=1/0,c=-1/0,d=-1/0;P.forEach(r=>r.forEach(q=>{if(q[0]<a)a=q[0];if(q[0]>c)c=q[0];if(q[1]<b)b=q[1];if(q[1]>d)d=q[1]}));return{P,pol:/Polygon/.test(f.geometry?.type||''),B:[a,b,c,d],n:f.properties.nombre||f.properties.texto||''}});
function cerca(E,x,y,max){let m={d:max,n:'',hay:false};for(const e of E){const db=Math.hypot(Math.max(e.B[0]-x,0,x-e.B[2]),Math.max(e.B[1]-y,0,y-e.B[3]));if(db>=m.d)continue;let dn=false,md=m.d;for(const r of e.P)for(let i=1;i<r.length;i++){const[a,b]=r[i-1],[p,q]=r[i];if(e.pol&&(b>y)!=(q>y)&&x<(p-a)*(y-b)/(q-b)+a)dn=!dn;const u=p-a,v=q-b,t=Math.max(0,Math.min(1,((x-a)*u+(y-b)*v)/(u*u+v*v||1))),w=Math.hypot(a+t*u-x,b+t*v-y);if(w<md)md=w}if(dn)return{d:0,n:e.n,hay:true};if(md<m.d)m={d:md,n:e.n,hay:true}}return m}
const NAT=[['lic','0505_EEPP','RN2000.LIC'],['zepa','0505_EEPP','RN2000.ZEPA'],['pn','0505_EEPP','Parques.ParquesNaturales'],['zh','0505_EEPP','ZZHH.ZZHH']],RN=5000;let TODO=null;const ZV={};
async function coto(f){const[c,v,a,p,i,z,h,rr,...N]=await Promise.all([gfi('0504_CazaPesca','Caza.EECC',f),gfi('0704_ColeccionTematica','Riesgos.VulAcuiferos',f),gfi('0704_ColeccionTematica','Recursos.AcceAcuiferos',f),gfi('0507_AreasCriticas','Permeabilidad',f),gfi('0704_ColeccionTematica','Riesgos.Inundaciones',f),ZV[f.m]||(ZV[f.m]=gfi('0501_CalidadAguas','ZonasVulnerables.Subterraneas',f).catch(e=>{delete ZV[f.m];throw e})),wfs('0101_BCV05','HidrolinealBCV05',f,1500),wfs('0704_ColeccionTematica','Afecciones.Nat.Rios',f,RN),...NAT.map(([k,s,l])=>TODO?TODO[k]:wfs(s,l,f,RN).then(caja))]);
const q=c[0]?.properties,zp=z[0]?.properties,hh=cerca(caja(h),f.x,f.y,1500),r2=cerca(caja(rr),f.x,f.y,RN),am={x:Math.round(f.x),y:Math.round(f.y),v:v[0]?.properties.descripcio||'',a:a[0]?.properties.descripcio||'',p:p[0]?.properties.PERME||'',i:+i[0]?.properties.risc_inund?(i[0].properties.frecuencia||'Sí'):'',ns:+zp?.nitratos_vul_subterranea?1:0,np:+zp?.nitratos_vul_superficial?1:0,zq:zp?1:0,h:hh.hay?Math.round(hh.d):null,r:r2.hay?Math.round(r2.d):null};
NAT.forEach(([k],n)=>{const m=cerca(N[n],f.x,f.y,RN);am[k]=m.hay?[Math.round(m.d),m.n]:null});
S.co[f.r]={...(q?{m:q.matri_deno,n:q.denominacion||q.clase_ec||'Coto',ha:+q.sup_ha||0,sj:+q.sjab_ha||0}:{n:''}),am}}
const amb=f=>{const a=S.co[f.r]?.am;return a&&Math.hypot(a.x-f.x,a.y-f.y)<5?a:null};
const CD={nit:['Zona vulnerable a nitratos',a=>a.ns||a.np],acu:['Acuífero de vulnerabilidad alta o muy alta',a=>/alta/i.test(a.v)],cau:['Cauce a menos de 100 m',a=>a.h!==null&&a.h<100],nat:['Dentro de LIC o ZEPA',a=>(a.lic&&!a.lic[0])||(a.zepa&&!a.zepa[0])],pn:['Dentro de parque natural o zona húmeda',a=>(a.pn&&!a.pn[0])||(a.zh&&!a.zh[0])],inu:['Zona con riesgo de inundación',a=>a.i]};
const dm=d=>d===null?'':d<1000?nf(d)+' m':km(d),nt2=(a,k)=>a[k]?(a[k][0]?`a ${dm(a[k][0])} (${a[k][1]})`:`Dentro: ${a[k][1]}`):`A más de ${RN/1000} km`;
const filasA=a=>[['Zona vulnerable a nitratos (municipio)',a.zq?([a.ns&&'subterráneas',a.np&&'superficiales'].filter(Boolean).join(' y ')||'No'):'Sin dato'],['Vulnerabilidad del acuífero',a.v||'Sin dato'],['Accesibilidad del acuífero',a.a||'Sin dato'],['Permeabilidad del suelo',a.p||'Sin dato'],['Cauce, barranco o acequia más próximo',a.h===null?'A más de 1,5 km':'a '+dm(a.h)],['Río o rambla más próximo',a.r===null?`A más de ${RN/1000} km`:'a '+dm(a.r)],['LIC',nt2(a,'lic')],['ZEPA',nt2(a,'zepa')],['Parque natural',nt2(a,'pn')],['Zona húmeda',nt2(a,'zh')],['Riesgo de inundación',a.i||'No']];
// ---------- zonas
function dentro(ll,g){let c=false;for(let i=0,j=g.length-1;i<g.length;j=i++){const[a,b]=g[i],[p,q]=g[j];if((b>ll[1])!=(q>ll[1])&&ll[0]<(p-a)*(ll[1]-b)/(q-b)+a)c=!c}return c}
function enZona(z,R){if(z.k=='poli')return F.filter(f=>dentro(f.ll,z.g)).map(f=>({f,d:null}));const P=z.p.map(r=>IX[r]).filter(Boolean);return F.map(f=>({f,d:Math.min(...P.map(p=>dis(p,f)))})).filter(o=>o.d<=R).sort((a,b)=>a.d-b.d)}
T.zonas=()=>`<h2>Zonas</h2>${S.z.map(z=>{const a=enZona(z,z.R);return`<div class="it"><b>${esc(z.n)}</b><br><span class="m">${z.k=='poli'?'Zona dibujada':z.p.length+' granjas a proteger, radio '+km(z.R)} · ${a.length} granjas en total</span><br><button class="b x" data-a="zv" data-i="${z.id}">Ver</button><button class="b s x" data-a="zi" data-i="${z.id}">Informe</button><button class="b s x" data-a="zb" data-i="${z.id}">Borrar</button></div>`}).join('')}<h3>Nueva zona</h3><label class="f">Nombre<input id="zn"></label><label class="f">REGA de las granjas a proteger, separados por comas<textarea id="zp" rows="2"></textarea></label><label class="f">Radio en km<input id="zr" type="number" value="5" min="0.5" max="50" step="0.5"></label><button class="b" data-a="zc">Crear por radios</button><button class="b s" data-a="zd">Dibujar en el mapa</button>`;
// ---------- analíticas
const anx=a=>`<b>${fd(a.f)}</b> · ${esc(a.r)} · ${esc(a.t)} en ${esc(a.mu)}: ${a.pos} positivas de ${a.n}${a.cep?' · '+esc(a.cep):''}${a.b?' · '+esc(a.b):''} ${a.pos>0&&a.cep=='Sin tipificar'&&!/ELISA/.test(a.t)?`<button class="b s x" data-a="tip" data-i="c|${a.id}">Es de campo</button><button class="b s x" data-a="tip" data-i="v|${a.id}">Es vacunal</button>`:''}${a.pdf?`<button class="b s x" data-a="vpdf" data-i="${esc(a.pdf)}">Ver PDF</button>`:''} <button class="b s x" data-a="qa" data-i="${a.id}">Borrar</button>`;
T.analiticas=r=>{setTimeout(()=>{const i=$('#pdfs');if(i)i.onchange=e=>mete(e.target.files);const o=$('#tco');if(o){o.value=COLA[0]?.x||'';o.oninput=()=>{const v=o.value;if(!COLA.length){if(!v.trim())return;COLA=[{}]}COLA[0].x=v;if(!v.trim()&&!COLA[0].f)COLA.shift();analiza(COLA[0]);verPdf(1)}}if(COLA.length)verPdf()});return `<h2>Analíticas</h2><p class="m">La app propone un estatus y tú decides. Nada cambia de color sin tu confirmación.</p><label class="soltar" id="sol"><b>Arrastra aquí los PDF</b><br>o pulsa para elegirlos<input type="file" id="pdfs" accept="application/pdf,.pdf" multiple hidden></label><label class="f">Texto del correo (opcional)<textarea id="tco" rows="3" placeholder="Pega aquí lo que dice el correo: también sirve sin PDF"></textarea></label><div id="pd"></div><label class="f">REGA<input id="ar" list="lr" value="${esc(r||'')}"><datalist id="lr">${F.map(f=>`<option value="${f.r}">${esc(mun(f))}</option>`).join('')}</datalist></label><div class="g"><label>Fecha de muestra<input id="af" type="date" max="${HOY}"></label><label>Técnica<select id="at">${op({'':'Elige','RT-PCR PRRS':'RT-PCR PRRS','ELISA PRRS':'ELISA PRRS','Secuenciación ORF5':'Secuenciación ORF5','Otra':'Otra'})}</select></label><label>Muestra<select id="am">${op(lista(['Lenguas','Sangre','Fluidos orales','Otra']))}</select></label><label>N.º de boletín<input id="ab"></label><label>Determinaciones<input id="an" type="number" min="1"></label><label>Positivas<input id="ap" type="number" min="0"></label></div><label class="f">Si hay positivo, tipo de cepa<select id="ac">${op({'Sin tipificar':'Sin tipificar','Cepa de campo':'Cepa de campo','Cepa vacunal':'Cepa vacunal'})}</select></label><button class="b" data-a="aa">Registrar analítica</button><div id="pro"></div>${(()=>{const M=muestreos(),P=M.filter(x=>x.ret>0),E={};P.forEach(x=>{const e=x.f.e||'Sin empresa';E[e]=(E[e]||0)+1});
const fila=x=>`<div class="it" data-r="${x.f.r}">${dot(x.s)}<b>${x.f.r}</b> · ${TI[x.f.tt]}${x.ret>0?` <b style="color:#D32F2F">${x.ret>x.c?'muy retrasada':'toca ya'}</b>`:''}<br><span class="m">${esc(mun(x.f))} · ${esc(x.f.e||'Sin empresa')} · ${x.u?`última hace ${x.d} días`:'sin analítica registrada'}${x.n>=0?` · serie: ${Math.min(x.n,4)} de 4 meses`:''}</span></div>`;
return `<details id="dms" ${P.length?'open':''}><summary><b>Control de muestreos</b> · ${P.length} pendientes de ${M.length} granjas en seguimiento</summary>
<p class="m">El plan pide un muestreo al mes en reproductoras en estabilización, cada tres meses si están libres, y cada cuatro meses en cebo. Aquí salen las que se han pasado de plazo.</p>
${P.length?`${Object.entries(E).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([e,n])=>`${esc(e)}: ${n}`).join(' · ')}${P.slice(0,40).map(fila).join('')}${P.length>40?`<p class="m">Y ${P.length-40} más.</p>`:''}`:'<p>Todas las granjas en seguimiento están al día.</p>'}
<p class="m">«En seguimiento» son las granjas a proteger, las de alguna zona y las que ya tienen analíticas o estatus.</p></details>`})()}
<h3>Registradas (${S.an.length})</h3>${[...S.an].sort((a,b)=>a.f<b.f?1:-1).map(a=>`<p>${anx(a)}</p>`).join('')||'<p class="m">Todavía ninguna.</p>'}`};
let COLA=[],PJ;
async function leePdf(c){PJ??=import('./pdf.js').then(m=>{m.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.js',location.href).href;return m});const P=await PJ,d=await P.getDocument({data:await c.f.arrayBuffer(),isEvalSupported:false}).promise;let t='';c.it=[];for(let i=1;i<=Math.min(d.numPages,15);i++){const x=(await(await d.getPage(i)).getTextContent()).items;let y=null;c.it.push(x.filter(o=>o.str?.trim()).map(o=>({s:o.str.trim(),x:o.transform[4],y:o.transform[5],c:o.transform[4]+o.width/2,w:o.width})));for(const o of x){const yy=Math.round(o.transform?.[5]||0);if(y!==null&&Math.abs(yy-y)>3)t+='\n';t+=o.str+' ';y=yy}t+='\n'}
c.t=t}
// Lector de los informes del GSP de Lleida: usa la posición de cada texto en la página.
function gsp(pg){if(!pg?.length||!pg.some(p=>p.some(o=>/Grup de Sanejament Porc/i.test(o.s))))return null;
const G={rg:new Set(),av:[],ot:new Set()},T={},np={};let nm=0;const cap={};
for(const p of pg){const der=l=>{const e=p.find(o=>l.test(o.s));if(!e)return'';const v=p.filter(o=>o!==e&&Math.abs(o.y-e.y)<=2.5&&o.x>e.x+e.w-3).sort((a,b)=>a.x-b.x)[0];return v&&!/:$|^C\.?\s?Rega/i.test(v.s)?v.s:''};
for(const l of [/^C\.?\s?Rega/i,/^Marca oficial/i]){const m=der(l).replace(/[\s.\-]/g,'').match(/^(?:ES)?(\d{12})$/i);if(m){G.rg.add('ES'+m[1]);break}}
G.ug??=(der(/^Registro n/i).match(/[A-Z]{2}\d+/)||[])[0];G.fx||=feI(der(/^Fecha extrac/i).match(FE)&&[,...der(/^Fecha extrac/i).match(FE).slice(1)]);G.fe||=feI(der(/^Fecha entrad/i).match(FE)&&[,...der(/^Fecha entrad/i).match(FE).slice(1)]);nm=nm||+der(/^N[uú]m\.? muestras/i)||0;G.no||=der(/^Explotaci[oó]n:/i);
const id=p.find(o=>/^Identificaci/i.test(o.s));if(!id)continue;const fin=p.find(o=>/^Valores de referencia/i.test(o.s))?.y??90,cab=p.filter(o=>Math.abs(o.y-id.y)<=13),sub=cab.filter(o=>/^(Pool|Result)/i.test(o.s)).sort((a,b)=>a.x-b.x),H=cab.filter(o=>o.x>id.x+130&&!/^(Pool|Result|Tipo|Desc|muestra|Aptitud)/i.test(o.s)).map(o=>({c:o.c,s:o.s})),D=[];
for(let i=0;i<sub.length-1;i++)if(/^Pool/i.test(sub[i].s)&&/^Result/i.test(sub[i+1].s)&&H.length){const m=(sub[i].c+sub[i+1].c)/2,h=H.reduce((a,b)=>Math.abs(b.c-m)<Math.abs(a.c-m)?b:a);h.po=1;D.push({c:sub[i].c,k:'p',h},{c:sub[i+1].c,k:'r',h})}
H.filter(h=>!h.po).forEach(h=>D.push({c:h.c,k:'r',h}));
for(const o of p)if(o.x<120&&/PRRS/.test(o.s)&&o.y>id.y){const n=p.find(q=>Math.abs(q.y-o.y)<=2.5&&q.x>o.x+o.w&&/^\d+$/.test(q.s));const k=(o.s.match(/(ELISA|PCR).*/)||[])[0];if(n&&k)np[k]=+n.s}
const cu=p.filter(o=>o.y<id.y-10&&o.y>fin+3),izq=D.length?Math.min(...D.map(d=>d.c))-45:1e9,ti=cab.find(o=>/^Tipo/i.test(o.s)),ap=cab.find(o=>/^Aptitud/i.test(o.s));
const junta=(h,k)=>{const v=(h&&cu.filter(o=>Math.abs(o.c-h.c)<k&&!/^\d+$/.test(o.s)).map(o=>o.s))||[];return v};
junta(ti,24).forEach(v=>{(cap.t??={})[v]=(cap.t[v]||0)+1});junta(ap,30).forEach(v=>(cap.a??=new Set()).add(v));
const Q=new Map();for(const o of cu)if(o.c>izq&&D.length){const d=D.reduce((a,b)=>Math.abs(b.c-o.c)<Math.abs(a.c-o.c)?b:a),y=Math.round(o.y/4),k=d.h.s;let q=[...Q.values()].find(q=>q.k==k&&Math.abs(q.y-o.y)<=2.5);if(!q)Q.set(k+o.y,q={k,y:o.y,r:'',p:''});q[d.k]+=(q[d.k]?' ':'')+o.s}
for(const q of [...Q.values()].sort((a,b)=>b.y-a.y))if(q.r){(T[q.k]??=[]).push(q)}
H.forEach(h=>{if(!/PRRS/i.test(h.s))G.ot.add(h.s)})}
const val=(x,el)=>{if(/NEG/i.test(x))return 0;if(/POS/i.test(x))return 1;if(/DUD/i.test(x))return 2;const n=(x.match(/^<?\s*(\d+(?:[.,]\d+)?)/)||[])[1];if(n&&/^[<\d.,\s]+(?:Ct|Cq)?$/i.test(x)){const v=+n.replace(',','.');return el?(v>=.4?1:0):(v>0&&v<40?1:0)}return 3};
const base=[G.ug,nm&&nm+' muestras',cap.a&&[...cap.a].map(v=>/^Reposici[oó]n inte/i.test(v)?'Reposición interna':/^Reposici[oó]n exte/i.test(v)?'Reposición externa':v).join(', ')].filter(Boolean);G.rs=[];const pc={},pd=[];let pn=0;
for(const k in T)if(/PRRS/i.test(k)){const el=/ELISA/i.test(k),V=T[k].map(q=>val(q.r,el)),n=V.filter(v=>v<3).length,pos=V.filter(v=>v==1).length,du=V.filter(v=>v==2).length,mal=V.length-n;if(mal)G.av.push(`${k}: ${mal} sin resultado válido (${[...new Set(T[k].filter((q,i)=>V[i]==3).map(q=>q.r))].join(', ')}).`);if(du)G.av.push(`${k}: ${du} dudosas, contadas como no positivas.`);
if(el){if(!n)continue;const sp=T[k].map(q=>+(q.r.match(/\d+[.,]\d+/)||['NaN'])[0].replace(',','.')).filter(v=>!isNaN(v));if(nm&&V.length!=nm)G.av.push(`${k}: he leído ${V.length} resultados y el informe dice ${nm} muestras.`);G.rs.push({t:'ELISA PRRS',n,pos,b:[...base,sp.length?`s/p ${String(Math.min(...sp)).replace('.',',')} a ${String(Math.max(...sp)).replace('.',',')}`:'',du&&du+' dudosas'].filter(Boolean).join(' · ')})}
else{if(np[k]!=null&&np[k]>0&&V.length!=np[k])G.av.push(`${k}: he leído ${V.length} pools y el informe dice ${np[k]}.`);T[k].forEach((q,i)=>{const z=q.p||'f'+i;if(V[i]<3)pc[z]=Math.max(pc[z]||0,V[i]==1?1:0)});const ct=T[k].filter((q,i)=>V[i]==1).map(q=>(q.r.match(/\d+(?:[.,]\d+)?/)||[])[0]).filter(Boolean);if(T[k].some(q=>q.p))pn=1;pd.push(`${k.replace(/.*PRRS\s*/i,'')||'PCR'} ${pos}/${n}${ct.length?' (Ct '+ct.join(', ')+')':''}`)}}
const z=Object.values(pc);if(z.length)G.rs.push({t:'RT-PCR PRRS',n:z.length,pos:z.filter(v=>v).length,b:[...base,pn&&z.length+' pools',...pd].filter(Boolean).join(' · ')});
G.rs.sort((a,b)=>a.t<b.t?1:-1);const u=Object.entries(cap.t||{}).sort((a,b)=>b[1]-a[1]);if(u.length>1)G.av.push('Hay varios tipos de muestra: '+u.map(v=>v.join(' ')).join(', ')+'.');const m=u[0]?.[0]||'';G.mu=/lleng|lengu/i.test(m)?'Lenguas':/fluid|saliva|cuerda/i.test(m)?'Fluidos orales':/sang|suero|s[eè]rum/i.test(m)?'Sangre':m?'Otra':'';
if(!G.fx&&G.fe)G.av.push('El informe no trae fecha de extracción. He puesto la de entrada en el laboratorio: corrígela si la sabes.');if(G.rg.size>1){G.rs=[];G.av.push('El PDF trae varias granjas: regístralas una a una a mano.')}
return G}
const FE=/(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})(?!\d)/,feI=m=>{if(!m)return'';const a=m[3].length==2?'20'+m[3]:m[3],x=`${a}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;return x<=HOY&&x>'2015'&&!isNaN(new Date(x))?x:''};
// Orden de confianza: texto del correo, nombre del archivo y contenido del PDF.
const VAC=/^(lelystad|porcilis|pyrsvac|unistrain|prrsflex|suvaxyn|amervac|ingelvac|reprocyc|prime ?pac|vacun)/i;
// Informes de secuenciación ORF5 del control regional: cabecera, fecha de la PCR y tabla de similitud con las vacunas.
function seq(pg,P){if(!/Informe de secuenciaci[oó]n ORF5/i.test(P))return null;const G={av:[],gr:[]};
const m=P.match(/Secuencia(?:\s+ORF5)?\s+de\s+PCR\s+de\s+(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4})\s*([A-Z]{2}[\d.]+)?/i);
if(m){G.d=feI(['',...m[1].match(FE).slice(1)]);G.ug=m[2]||''}
const t=P.replace(/\s+/g,' '),r=(t.match(/ES[\s.\-]*((?:\d[\s.\-]*){12})/i)||[])[1];if(r)G.r='ES'+r.replace(/\D/g,'');
const nb=(t.match(/(?:^|[^\d])(\d{3,7})[_\s]ES\s?\d{12}/)||[])[1];if(nb)G.nb=nb;
for(const p of pg){const et=p.find(o=>/^Similitud a las secuencias vacunales/i.test(o.s));if(et){const fil=p.filter(o=>o.y<et.y&&o.x<et.x+40&&/^[A-Za-zÀ-ÿ][\w.\-]*(?:_[\w.\-]+)+$/.test(o.s)&&!VAC.test(o.s));
for(const f of fil){const v=p.filter(o=>Math.abs(o.y-f.y)<=2.5&&o.x>f.x+f.w).flatMap(o=>o.s.split(/\s+/)).map(x=>+x.replace(',','.')).filter(x=>x>50&&x<=100);if(v.length>=3){G.mv=Math.max(...v);G.cep=f.s;break}}}
const eg=p.find(o=>/^Similitud\s*>?\s*9?8?\s*%?\s*a otras granjas/i.test(o.s));if(eg){const fin=p.filter(o=>o.y<eg.y-6&&o.y>eg.y-120&&/^\d{2}(?:[.,]\d+)?$/.test(o.s)).sort((a,b)=>b.y-a.y);
for(const f of fin){const li=p.filter(o=>Math.abs(o.y-f.y)<=2.5&&o.x>f.x+f.w).sort((a,b)=>a.x-b.x);if(li.length)G.gr.push(`${f.s} % ${li.map(o=>o.s).join(' ')}`)}}}
const cam=(P.match(/cepas de campo referencia[\s\S]{0,400}?(\d{2},\d)/)||[])[1];if(cam)G.mc=+cam.replace(',','.');
if(G.mv==null)G.av.push('No he podido leer la tabla de similitud con las vacunas: decide tú el tipo de cepa.');
return G}
function analiza(c){if(!c)return;const X=(c.x||'').replace(/\s+/g,' '),N=(c.f?.name||'').replace(/\.pdf$/i,''),P=c.t||'',U=[X,N.replace(/_/g,' '),P];
const reg=t=>{const R=new Set();for(const m of t.matchAll(/ES[\s.\-]*((?:\d[\s.\-]*){12})/gi))R.add('ES'+m[1].replace(/\D/g,''));for(const m of t.matchAll(/(?<!\d)(?:03|12|46)\d{10}(?!\d)/g))R.add('ES'+m[0]);return[...R]};c.r=[...new Set(U.flatMap(reg))];c.ok=c.r.filter(x=>IX[x]);
const pri=(f)=>{for(const t of U){const v=t&&f(t);if(v)return v}return''};
c.d=pri(t=>{const k=t.match(new RegExp('(?:muestra|toma|extracci|recogida|sangre|lenguas|fluidos?)[^\\d]{0,70}?'+FE.source,'i'));return k?feI(k.slice(-3).reduce((a,q,n)=>(a[n+1]=q,a),[''])):''});
c.sec=/secuenci|ORF[\s-]?5/i.test(X+' '+N)||(!/PCR|ELISA/i.test(X+' '+N)&&/informe de secuenciaci/i.test(P));const xt=X+' '+N,e=/ELISA/i.test(xt),p=/PCR/i.test(xt),e2=/ELISA/i.test(P),p2=/PCR/i.test(P);c.te=c.sec?'Secuenciación ORF5':e!=p?(e?'ELISA PRRS':'RT-PCR PRRS'):!e&&e2!=p2?(e2?'ELISA PRRS':'RT-PCR PRRS'):'';
c.mu=pri(t=>/lenguas?/i.test(t)?'Lenguas':/fluidos? oral|cuerdas?/i.test(t)?'Fluidos orales':/sangres?|sueros?/i.test(t)?'Sangre':'');
c.ug=pri(t=>(t.match(/\bUG\s?\d{5,}/i)||[''])[0].replace(/\s/,'').toUpperCase());c.nb=(N.match(/^(\d{2,7})[_\s-]/)||[])[1]||'';
const si=pri(t=>(t.match(/(\d{2,3}(?:[.,]\d+)?)\s*%\s*(?:de\s+)?(?:similar|similitud|homolog|identidad|id[eé]ntic)/i)||[])[1])||'';c.si=si&&+si.replace(',','.')<=100?si.replace('.',','):'';c.de=c.si?pri(t=>{const k=t.match(new RegExp('(?:similar|similitud|homolog|identidad|id[eé]ntic).{0,90}?(?:desde|del?|el)\\s+(?:el\\s+|d[ií]a\\s+)*'+FE.source,'i'));return k?feI(['',...k.slice(-3)]):''}):'';
const q=pri(t=>{const k=t.match(/(\d+)\s*(?:muestras?\s*|pools?\s*)?positiv\w*\s*(?:de|\/)\s*(\d+)/i);return k&&+k[1]<=+k[2]?[k[1],k[2]]:''});c.q=q||(c.sec&&/positiv/i.test(X+' '+P)?['1','1']:null);
c.ce=pri(t=>/(?:cepa|virus|secuencia|origen)[^.\n]{0,25}\bvacunal|\bvacunal\b[^.\n]{0,15}(?:cepa|virus)/i.test(t)&&!/\bno (?:es )?vacunal/i.test(t)?'?v':/(?:cepa|virus)\s+(?:de\s+)?campo/i.test(t)?'?c':'');
if(/Informe de secuenciaci[oó]n ORF5/i.test(P))c.x=(c.x||'').replace(/./g,m=>m);
c.g=null;c.q2=null;try{c.g=gsp(c.it)}catch(e){console.error(e)}
try{c.q2=seq(c.it,P)}catch(e){console.error(e)}
if(c.q2){const g=c.q2;if(g.r){c.r=[...new Set([g.r,...c.r])];c.ok=IX[g.r]?[g.r]:c.r.filter(x=>IX[x])}if(g.d)c.d=g.d;c.ug=g.ug||c.ug;c.nb=g.nb||c.nb;c.sec=true;c.te='Secuenciación ORF5';c.q=['1','1'];c.ce=g.mv==null?'':g.mv>=98?'?v':g.mv<95?'?c':'?d';c.mu='';c.l=null}
c.rs=null;if(c.g){const g=c.g,R=[...g.rg];if(R.length){c.r=[...new Set([...R,...c.r])];c.ok=R.length==1&&IX[R[0]]?R:c.r.filter(x=>IX[x])}c.d=g.fx||g.fe||c.d;if(g.mu)c.mu=g.mu;c.ug=g.ug||c.ug;if(g.rs.length)c.rs=g.rs;else if(/secuenciaci|ORF[\s-]?5/i.test(P)){c.sec=true;c.te='Secuenciación ORF5'}}
c.l=P.split('\n').map(x=>x.replace(/\s+/g,' ').trim()).filter(x=>/PRRS|positi|negati|\bCt\b|similar|vacun|campo/i.test(x)).slice(0,14)}
const mete=fs=>{const a=[...fs].filter(f=>/\.pdf$/i.test(f.name)||f.type=='application/pdf');if(!a.length)return alert('Solo se pueden soltar archivos PDF. Si lo arrastras desde el correo y no funciona, guárdalo antes en Descargas.');const x=COLA.length&&!COLA[0].f?COLA[0].x:'';COLA=a.map(f=>({f}));if(x)COLA[0].x=x;lote()};
async function lote(){$('#pd').innerHTML='<p class="m">Leyendo…</p>';for(const c of COLA){if(c.f.size>10485760){c.er='Pesa más de 10 MB.';continue}try{await leePdf(c)}catch(e){console.error(e);c.er='No se ha podido leer el texto del PDF.'}}COLA.forEach(analiza);const o=$('#tco');if(o)o.value=COLA[0]?.x||'';verPdf(1)}
const tabla=c=>`<table class="rs"><tr><th>Prueba</th><th>Total</th><th>Positivas</th></tr>${c.rs.map((q,i)=>`<tr><td><b>${esc(q.t)}</b></td><td><input id="n${i}" type="number" min="1" value="${q.n}" aria-label="Total ${esc(q.t)}"></td><td><input id="p${i}" type="number" min="0" value="${q.pos}" aria-label="Positivas ${esc(q.t)}"></td></tr><tr><td colspan="3" class="m">${esc(q.b)}${/PCR/.test(q.t)&&q.pos?`<br><select id="k${i}" aria-label="Tipo de cepa">${['Sin tipificar','Cepa de campo','Cepa vacunal'].map(v=>`<option>${v}</option>`).join('')}</select>`:''}</td></tr>`).join('')}</table>`;
const modo2=m=>{for(const q of ['#at','#ab','#an','#ap','#ac'])$(q).closest('label').style.display=m?'none':'';$('[data-a=aa]').textContent=m?(m.length>1?`Registrar las ${m.length} pruebas`:'Registrar analítica'):'Registrar analítica'};
function yaEsta(c){if(!c)return[];const u=c.ug||'';return S.an.filter(a=>u&&a.b&&a.b.includes(u)||!u&&c.d&&a.f==c.d&&(c.ok||[]).includes(a.r))}
function verPdf(nuevo){modo2(COLA[0]?.rs);const c=COLA[0],x=$('#pd');if(!x)return;if(!c){x.innerHTML='';return}
const YA=yaEsta(c);const q=c.q2;const bo=q?[c.nb,c.ug,q.mv!=null&&`vacuna más próxima ${String(q.mv).replace('.',',')} %`,q.mc!=null&&`campo más próxima ${String(q.mc).replace('.',',')} %`,q.gr.length&&`similar a ${q.gr.length} granja${q.gr.length>1?'s':''}`].filter(Boolean).join(' · '):[c.nb,c.ug,c.si&&`${c.si} % similar${c.de?' a la detectada desde '+fd(c.de):''}`].filter(Boolean).join(' · ');
x.innerHTML=`<div class="av"><b>${esc(c.f?.name||'Texto del correo')}</b>${COLA.length>1?` (quedan ${COLA.length-1} más)`:''} ${c.f?'<button class="b s x" data-a="apdf">Abrir</button> ':''}<button class="b s x" data-a="npdf">${COLA.length>1?'Siguiente PDF':'Cerrar'}</button><br>${c.er?esc(c.er)+' ':c.f&&!c.t?.trim()?'El PDF es una imagen, sin texto. ':''}${YA.length?`<div class="ok2"><b>Ya está registrada</b> (${esc([...new Set(YA.map(a=>a.t))].join(' y '))} de ${fd(YA[0].f)} en ${esc(YA[0].r)}). No hace falta volver a subirla: ya puedes borrar el correo.</div>`:''}${c.ok?.length?`Granjas: ${c.ok.map(q=>`<button class="b s x" data-a="rpdf" data-i="${q}">${q}${(c.h||[]).includes(q)?' ✓':''}</button>`).join('')}`:'No aparece ningún REGA del censo. Escríbelo a mano.'}${(c.r||[]).filter(q=>!IX[q]).map(q=>`<br>${esc(q)} no está en el censo. <button class="b s x" data-a="nueva" data-i="${q}">Añadirla</button>`).join('')}${c.ok?.length?`<br>${c.ok.slice(0,1).map(q=>`${TI[IX[q].tt]}, ${esc(mun(IX[q]))}. Estatus actual: ${dot(est(IX[q],HOY))}${ST[est(IX[q],HOY)][0]}`)}`:''}${q?`<br><b>Secuenciación ORF5</b> de la PCR del ${fd(c.d)}.${q.mv!=null?`<br>Similitud con las vacunas: <b>${String(q.mv).replace('.',',')} %</b> como máximo. ${q.mv>=98?'Compatible con <b>cepa vacunal</b>.':q.mv<95?'Lejos de las vacunas: <b>virus de campo</b>.':'Zona dudosa (95-98 %): decídelo tú.'}`:''}${q.mc!=null?`<br>Cepa de campo de referencia más próxima: ${String(q.mc).replace('.',',')} %.`:''}${q.gr.length?`<br>Similitud >98 % con otras granjas:<br><span class="m">${esc(q.gr.join(' · '))}</span>`:''}`:''}${c.g?.no?`<br>En el informe: ${esc(c.g.no)}`:''}${bo&&!c.rs?`<br>${esc(bo)}`:''}${c.g?.ot.size?`<br>También trae ${esc([...c.g.ot].join(', '))}, que no se registra.`:''}${(c.g?.av||[]).map(v=>`<br><b>Revisa:</b> ${esc(v)}`).join('')}${c.rs?tabla(c):''}${c.rs?'':c.ce?`<br>El texto menciona ${c.ce=='?v'?'cepa vacunal':c.ce=='?c'?'virus de campo':'una cepa en zona dudosa'}: confírmalo y elígelo abajo.`:c.sec?'<br><b>Falta saber si es cepa de campo o vacunal.</b> Míralo en el informe y elígelo abajo.':''}${c.l?.length?`<details><summary>Líneas del PDF</summary><span class="m">${c.l.map(esc).join('<br>')}</span></details>`:''}<b>Comprueba los datos antes de registrar.</b></div>`;
if(nuevo||!$('#pro').innerHTML){$('#ar').value=c.ok?.find(q=>!(c.h||[]).includes(q))||'';$('#at').value=c.te||'';$('#am').value=c.mu||'Otra';$('#af').value=c.d||'';$('#ab').value=bo;$('#an').value=c.q?.[1]||'';$('#ap').value=c.q?.[0]||(/negativ/i.test((c.x||'')+' '+(c.t||''))&&!/positiv/i.test((c.x||'')+' '+(c.t||''))?'0':'');$('#ac').value=c.ce=='?v'?'Cepa vacunal':c.ce=='?c'?'Cepa de campo':'Sin tipificar';$('#am').value=c.mu||(c.q2?'Otra':'Otra')}}
function propone(f,a){const A=S.an.filter(x=>x.r==f.r&&x.f<=a.f),rep='MURX'.includes(f.tt),campo=a.pos>0&&a.cep=='Cepa de campo';
if(a.t=='Otra')return['','No es una prueba de PRRS: no afecta al color.'];
if(a.t=='ELISA PRRS'&&a.pos>0)return['','ELISA positiva: indica exposición o vacuna, no excreción. No basta para cambiar el estatus.'];
if(campo)return['I','Virus de campo confirmado.'];
if(a.pos>0&&a.cep=='Cepa vacunal')return['','Cepa vacunal: no justifica pasar a inestable.'];
if(a.pos>0&&a.t=='Secuenciación ORF5')return['','Falta indicar si la cepa es de campo o vacunal. Sin ese dato no se propone cambio de color.'];if(a.pos>0)return['','Positivo sin tipificar: secuenciar ORF5 antes de cambiar el color.'];
const mal=A.filter(x=>x.pos>0&&x.t!='ELISA PRRS'&&x.t!='Otra'&&x.cep!='Cepa vacunal').map(x=>x.f).sort().pop()||'';
const neg=[...new Set(A.filter(x=>x.t=='RT-PCR PRRS'&&x.pos==0&&x.f>mal).map(x=>x.f))].sort(),el=A.some(x=>x.t=='ELISA PRRS'&&x.pos==0&&x.f>mal)&&!A.some(x=>x.t=='ELISA PRRS'&&x.pos>0),dias=neg.length?(new Date(neg.at(-1))-new Date(neg[0]))/864e5:0,meses=new Set(neg.map(x=>x.slice(0,7))).size;
if(rep){if(meses>=4&&dias>=90)return['E',`PCR negativa en ${meses} meses distintos durante ${Math.round(dias)} días.`+(el?' Con ELISA también negativa, valora si procede «Libre».':'')];return['',`Van ${meses} meses con PCR negativa. El plan pide cuatro muestreos mensuales consecutivos.`]}
if(!neg.length)return['','ELISA negativa sin PCR: falta la PCR para valorar.'];
return el?['L','PCR y ELISA negativas. Comprueba que el origen de los lechones también sea negativo.']:['E','PCR negativa. Comprueba el estatus de la granja de origen.']}
// ---------- informes
const AMB={cv:'Toda la Comunitat Valenciana',prov:'Provincia',com:'Comarca',mun:'Municipio',emp:'Empresa',zona:'Zona',granja:'Granja y su entorno',filtro:'Lo que está filtrado en Granjas'};
const SEC={res:'Resumen de estatus',map:'Mapa',nuc:'Granjas a proteger',cmp:'Comparativa',emp:'Empresas y cobertura',evo:'Evolución entre fechas',jab:'Jabalí y cotos',amb:'Purines y medio ambiente',an:'Analíticas del periodo',lis:'Listado de granjas',avi:'Datos por revisar'};
let RQ={a:'cv',v:'',R:5,d1:'',tit:'',tx:'',sec:['res','map','cmp','emp','jab','lis'],anon:false,cp:'aso'},REP=null;
const CP={aso:'Asociadas y no asociadas',prov:'Provincias',com:'Comarcas',emp:'Empresas',tipo:'Tipos de granja',zona:'Zonas del PCER'};
T.informes=()=>`<div id="cfg"><h2>Informes</h2><div style="background:#F1F8F1;border:1.5px solid #2E7D4F;border-radius:6px;padding:9px 11px;margin:0 0 13px"><b style="color:#1A4731">Informe individual de explotación</b><div class="m" style="font-size:12px;margin:2px 0 7px">Ficha completa de una granja: ubicación, estatus, entorno con anillos de 1, 3 y 5 km, granjas vecinas, instalaciones próximas, purines y medio ambiente, y las ortofotos desde 1956 para ver cuándo se construyó.</div><input id="igr" list="lgr" placeholder="REGA de la granja" style="min-width:200px"><datalist id="lgr">${F.map(f=>`<option value="${f.r}">${esc(mun(f))}${f.e?' · '+esc(f.e):''}</option>`).join('')}</datalist> <button class="b s" id="bigr" style="background:#1A4731;color:#fff">Generar</button></div><button class="b s x" data-a="pre" data-i="sit">Situación actual</button><button class="b s x" data-a="pre" data-i="zon">Zona</button><button class="b s x" data-a="pre" data-i="evo">Evolución</button><button class="b s x" data-a="pre" data-i="cmp">Comparativa</button><button class="b s x" data-a="pre" data-i="jab">Jabalí y cotos</button><button class="b s x" data-a="pre" data-i="amb">Purines y medio ambiente</button><button class="b s x" id="bvec">Densidad del entorno</button><div class="g"><label>Ámbito<select id="ia">${op(AMB,RQ.a)}</select></label><label id="ivl"></label><label>Situación a fecha<input type="date" id="id" value="${FD}" max="${HOY}"></label><label>Comparar con (opcional)<input type="date" id="i1" value="${RQ.d1}" max="${HOY}"></label><label>Comparativa por<select id="icp">${op(CP,RQ.cp||'aso')}</select></label></div><label class="f">Título (opcional)<input id="it" value="${esc(RQ.tit)}"></label><label class="f">Comentario del técnico (opcional)<textarea id="ix" rows="3">${esc(RQ.tx)}</textarea></label><h3>Apartados</h3><div class="ck">${Object.entries(SEC).map(([k,n])=>`<label><input type="checkbox" data-s="${k}" ${RQ.sec.includes(k)?'checked':''}>${n}</label>`).join('')}<label><input type="checkbox" id="ian" ${RQ.anon?'checked':''}><b>Versión para compartir:</b> solo cifras agregadas, sin mapa ni REGA</label></div><button class="b" data-a="gen">Generar informe</button></div><div id="rep"></div>`;
function ival(){const o={prov:PR,com:COM,mun:MUL,emp:EMP(),zona:Object.fromEntries(S.z.map(z=>[z.id,z.n]))}[RQ.a];$('#ivl').innerHTML=o?`${AMB[RQ.a]}<select id="iv">${op(o,RQ.v)}</select>`+(RQ.a=='zona'?` Radio (km)<input id="ir" type="number" min="0.5" max="50" step="0.5" value="${RQ.R}">`:''):RQ.a=='granja'?`REGA<input id="iv" list="l2" value="${esc(RQ.v)}"><datalist id="l2">${F.map(f=>`<option value="${f.r}">`).join('')}</datalist> Radio (km)<input id="ir" type="number" min="0.5" max="50" step="0.5" value="${RQ.R}">`:''}
T.informes.d=()=>{ival();const bv=$('#bvec');if(bv)bv.onclick=infVec;const bg=$('#bigr');if(bg)bg.onclick=()=>{const r=($('#igr').value||'').replace(/[\s.\-]/g,'').toUpperCase();const f=IX[r];if(!f)return okv(0,'REGA no encontrado','<p>Escribe o elige el REGA de una granja del censo.</p>');infGranjas([f])};$('#ia').onchange=e=>{RQ.a=e.target.value;RQ.v='';ival()};if(REP)verRep()};
function lee(){RQ={a:$('#ia').value,v:$('#iv')?.value||'',R:Math.min(50,Math.max(.5,+($('#ir')?.value||5))),d1:$('#i1').value,tit:$('#it').value,tx:$('#ix').value,cp:$('#icp').value,anon:$('#ian').checked,sec:[...document.querySelectorAll('[data-s]:checked')].map(x=>x.dataset.s)};const d=$('#id').value||HOY;if(d!=FD){FD=d;$('#fd').value=d;pinta()}}
const cuenta=(A,d)=>{const c={L:0,E:0,I:0,'':0};A.forEach(f=>c[est(f,d)]++);return c};
function informe(){const R=RQ.R*1000,v=RQ.v;let O,nom=AMB[RQ.a],P=[],Rs=[];
if(RQ.a=='zona'){const z=S.z.find(z=>z.id==v);if(!z)throw'Elige una zona.';O=enZona(z,R);nom='Zona de '+z.n;P=(z.p||[]).map(r=>IX[r]).filter(Boolean);if(z.k!='poli'){Rs=[...new Set([2000,R])].filter(q=>q<=R).sort((a,b)=>a-b);nom+=` (radio de ${km(R)})`}}
else if(RQ.a=='granja'){const f=IX[v.trim().toUpperCase()];if(!f)throw'Ese REGA no está en el censo.';P=[f];O=enZona({k:'radio',p:[f.r]},R);Rs=[...new Set([2000,R])].filter(q=>q<=R).sort((a,b)=>a-b);nom=RQ.anon?`Entorno de una granja (radio de ${km(R)})`:`Entorno de ${f.r} (radio de ${km(R)})`}
else{const q={cv:()=>1,prov:f=>f.m.startsWith(v),com:f=>com(f)==v,mun:f=>f.m==v,emp:f=>f.e==v,filtro:pasa}[RQ.a];O=F.filter(q).map(f=>({f,d:null}));if(v)nom={prov:PR,mun:MUL}[RQ.a]?.[v]||v}
const A=O.map(o=>o.f),n=A.length,c=cuenta(A,FD),B=[],has=k=>RQ.sec.includes(k),con=n-c[''];if(!n)throw'No hay granjas en ese ámbito.';
B.push({k:'t',x:RQ.tit||('PCER. '+(RQ.d1?'Evolución sanitaria: ':'Situación sanitaria: ')+nom)},{k:'p',x:`${nom}. Situación a ${fd(FD)}. PROGAPORC, C.V. Plan de Control de Enfermedades Respiratorias.`});
if(RQ.tx.trim())RQ.tx.trim().split(/\n+/).forEach(x=>B.push({k:'p',x}));
if(has('res')){B.push({k:'h',x:'Resumen'},{k:'p',x:`El ámbito reúne ${nf(n)} granjas y un censo de ${nf(A.reduce((s,f)=>s+f.n,0))} animales. Hay estatus conocido en ${con} (${pc(con,n)}): libres, ${c.L}; estables, ${c.E}; inestables, ${c.I}.`+(con<n*.8?' Con esta cobertura, los porcentajes no deben extrapolarse al conjunto de granjas.':'')});
B.push({k:'tb',h:['Tipo','Granjas','Censo','Libre','Estable','Inestable','Sin datos'],r:Object.entries(TI).map(([t,nn])=>{const q=A.filter(f=>f.tt==t),w=cuenta(q,FD);return[nn,q.length,nf(q.reduce((s,f)=>s+f.n,0)),w.L,w.E,w.I,w['']]}).filter(r=>r[1])})}
if(has('map')&&!RQ.anon)B.push({k:'h',x:'Mapa'},{k:'im',x:lamina(O,P,Rs)},{k:'p',x:'Color: verde, libre; naranja, estable; rojo, inestable; gris, sin datos. Forma: triángulo, madres; estrella, multiplicación; rombo, recría; cuadrado, transición; círculo, cebo; hexágono, ciclo cerrado o mixto. El borde azul señala las asociadas a PROGAPORC y el círculo rosa, las granjas a proteger.'+(Rs.length?` Radios de ${Rs.map(km).join(' y ')}.`:'')});
const PN=P.length?P:A.filter(prot);if(has('nuc')&&PN.length&&!RQ.anon)B.push({k:'h',x:'Granjas a proteger'},{k:'tb',h:['REGA','Municipio','Tipo','Empresa','Estatus','A 2 km','A 5 km','Inestables a 5 km'],r:PN.map(p=>{const q=F.filter(f=>f!==p).map(f=>[f,dis(f,p)]);return[p.r,mun(p),TI[p.tt],p.e||'Sin asignar',ST[est(p,FD)][0],q.filter(o=>o[1]<=2000).length,q.filter(o=>o[1]<=5000).length,q.filter(o=>o[1]<=5000&&est(o[0],FD)=='I').length]})});
if(has('cmp')){const cp=RQ.cp||'aso',G={};if(cp=='zona')S.z.forEach(z=>{const q=enZona(z,z.R).map(o=>o.f).filter(f=>A.includes(f));if(q.length)G[z.n]=q});else A.forEach(f=>(G[{aso:()=>AS[aso(f)][0],prov:()=>PR[f.m.slice(0,2)],com:()=>com(f),emp:()=>f.e||'Sin asignar',tipo:()=>TI[f.tt]}[cp]()]??=[]).push(f));const E=Object.entries(G).sort((a,b)=>b[1].length-a[1].length);
B.push({k:'h',x:'Comparativa: '+CP[cp][0].toLowerCase()+CP[cp].slice(1)});if(RQ.anon&&cp=='emp')B.push({k:'p',x:'La comparativa por empresas no se incluye en la versión para compartir.'});else if(!E.length)B.push({k:'p',x:'No hay zonas con granjas en este ámbito.'});else{B.push({k:'tb',h:['Grupo','Granjas','Censo','Madres','Con estatus','Libre','Estable','Inestable','Municipio con jabalí'],r:E.map(([k,q])=>{const w=cuenta(q,FD),t=q.length-w[''];return[k,q.length,nf(q.reduce((s,f)=>s+f.n,0)),q.filter(f=>f.tt=='M').length,`${t} (${pc(t,q.length)})`,w.L,w.E,w.I,pc(q.filter(jab).length,q.length)]})});
B.push({k:'p',x:'La columna de jabalí indica el porcentaje de granjas en municipios con sobreabundancia declarada.'+(cp=='zona'?' Una granja puede contar en más de una zona.':cp=='aso'?' «Por confirmar» reúne las granjas sin empresa identificada y las de empresas cuya pertenencia a PROGAPORC no consta.':'')})}}
if(has('emp')){const e={};A.forEach(f=>(e[f.e||'Sin asignar']??=[]).push(f));const as=A.filter(f=>f.e).length;B.push({k:'h',x:'Empresas y cobertura'},{k:'p',x:`Tienen empresa identificada ${as} de ${n} granjas (${pc(as,n)}). «Sin asignar» significa que el censo no recoge la empresa.`});if(!RQ.anon)B.push({k:'tb',h:['Empresa','PROGAPORC','Granjas','Censo','Con estatus'],r:Object.entries(e).sort((a,b)=>b[1].length-a[1].length).map(([k,q])=>[k,[...new Set(q.map(aso))].map(x=>AS[x][0]).join(' / '),q.length,nf(q.reduce((s,f)=>s+f.n,0)),q.filter(f=>est(f,FD)).length])})}
if(has('evo')){B.push({k:'h',x:'Evolución'});if(!RQ.d1||RQ.d1>=FD)B.push({k:'p',x:'Falta una fecha de comparación anterior a la del informe.'});else{const c1=cuenta(A,RQ.d1),ch=A.filter(f=>est(f,RQ.d1)!=est(f,FD));B.push({k:'tb',h:['Estatus',fd(RQ.d1),fd(FD),'Diferencia'],r:Object.keys(ST).map(s=>[ST[s][0],c1[s],c[s],(c[s]>c1[s]?'+':'')+(c[s]-c1[s])])});if(RQ.d1<INI)B.push({k:'p',x:`La carga inicial del censo es de ${fd(INI)}. Antes de esa fecha las granjas aparecen sin datos, y eso no refleja un cambio sanitario real.`});if(!ch.length)B.push({k:'p',x:'Ninguna granja ha cambiado de estatus entre las dos fechas.'});else if(!RQ.anon)B.push({k:'tb',h:['REGA','Municipio','Tipo','Antes','Ahora','Fecha','Motivo'],r:ch.map(f=>{const h=hist(f).filter(e=>e.f<=FD).at(-1);return[f.r,mun(f),TI[f.tt],ST[est(f,RQ.d1)][0],ST[est(f,FD)][0],fd(h?.f),h?.m||'']})});else B.push({k:'p',x:`Han cambiado de estatus ${ch.length} granjas.`})}}
if(has('jab')){const j=A.filter(jab),q=A.filter(f=>S.co[f.r]),d=q.filter(f=>S.co[f.r].n);B.push({k:'h',x:'Jabalí y cotos de caza'},{k:'p',x:`${j.length} de ${n} granjas (${pc(j.length,n)}) están en municipios calificados con sobreabundancia de jabalí (Resolución de 2 de mayo de 2025, DOGV 10107). El dato es municipal y no mide el contacto real con cada granja.`},{k:'p',x:q.length?`Cotos consultados en ${q.length} de ${n} granjas: ${d.length} están dentro de un coto. Cartografía del ICV, de carácter informativo.`:'Los cotos de estas granjas aún no se han consultado.'});if(!RQ.anon&&d.length)B.push({k:'tb',h:['Coto','Granjas','Ha del coto','Ha aptas para jabalí'],r:Object.values(d.reduce((o,f)=>{const k=S.co[f.r];(o[k.m]??=[`${k.m} ${k.n}`,0,nf(k.ha),nf(k.sj)])[1]++;return o},{})).sort((a,b)=>b[1]-a[1])})}
if(has('amb')){const q=A.filter(amb);B.push({k:'h',x:'Purines y medio ambiente'},{k:'p',x:q.length?`Datos consultados en ${q.length} de ${n} granjas. Los porcentajes se refieren a esas granjas.`:'Estas granjas aún no se han consultado. Hazlo en Datos, «Consultar las que faltan».'});if(q.length){B.push({k:'tb',h:['Condicionante','Granjas','%','Censo'],r:Object.values(CD).map(([t,c])=>{const z=q.filter(f=>c(amb(f)));return[t,z.length,pc(z.length,q.length),nf(z.reduce((s,f)=>s+f.n,0))]})});const T=q.map(f=>[f,Object.values(CD).filter(c=>c[1](amb(f))).length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]||b[0].n-a[0].n);if(!RQ.anon&&T.length)B.push({k:'tb',h:['REGA','Municipio','Censo','Nitratos','Acuífero','Cauce','Espacio protegido','Inundable'],r:T.map(([f])=>{const a=amb(f),e=['lic','zepa','pn','zh'].filter(k=>a[k]&&!a[k][0]).map(k=>({lic:'LIC',zepa:'ZEPA',pn:'Parque',zh:'Z. húmeda'})[k]);return[f.r,mun(f),nf(f.n),a.ns||a.np?'Sí':'No',a.v||'Sin dato',a.h===null?'> 1,5 km':dm(a.h),e.join(', ')||'No',a.i||'No']})});
B.push({k:'p',x:'Fuente: servicios cartográficos del Institut Cartogràfic Valencià, de carácter informativo. La zona vulnerable se asigna por municipio. Las distancias se miden desde el punto de ubicación de la granja, no desde sus balsas ni desde las parcelas donde se aplican los purines. El límite de 100 m a cauce es un criterio de cribado y no una distancia legal.'})}}
if(has('an')){const q=S.an.filter(a=>A.includes(IX[a.r])&&a.f<=FD&&(!RQ.d1||a.f>=RQ.d1)).sort((a,b)=>a.f<b.f?-1:1);B.push({k:'h',x:'Analíticas'},{k:'p',x:q.length?`${q.length} registros de ${new Set(q.map(a=>a.r)).size} granjas, con ${nf(q.reduce((s,a)=>s+a.n,0))} determinaciones y ${nf(q.reduce((s,a)=>s+a.pos,0))} positivas.`:'No hay analíticas registradas en este ámbito y periodo.'});if(q.length&&!RQ.anon)B.push({k:'tb',h:['Fecha','REGA','Técnica','Muestra','Positivas','Cepa','Boletín y detalle'],r:q.map(a=>[fd(a.f),a.r,a.t,a.mu,a.pos+' de '+a.n,a.cep||'',a.b||''])})}
if(has('lis')&&!RQ.anon){const q=O[0].d!==null;B.push({k:'h',x:'Listado de granjas'},{k:'tb',h:['REGA','Municipio','Tipo','Censo','Empresa','PROGAPORC','Estatus',...(q?['Distancia']:[])],r:O.map(o=>[o.f.r,mun(o.f),TI[o.f.tt],nf(o.f.n),o.f.e||'Sin asignar',AS[aso(o.f)][0],ST[est(o.f,FD)][0],...(q?[P.includes(o.f)?'A proteger':km(o.d)]:[])])})}
if(has('avi')&&!RQ.anon){const CC=A.filter(f=>cadu(f,FD));if(CC.length){B.push({k:'h',x:'Estatus sin confirmar'});B.push({k:'p',x:`${CC.length} ${CC.length==1?'granja lleva':'granjas llevan'} más de ${CAD} meses sin analítica, así que su color refleja la última situación conocida y no una comprobación reciente.`});if(!RQ.anon)B.push({k:'tb',h:['REGA','Municipio','Estatus','Última analítica'],r:CC.sort((a,b)=>(ultAn(a,FD)||'')<(ultAn(b,FD)||'')?-1:1).slice(0,60).map(f=>[f.r,mun(f),ST[est(f,FD)][0],ultAn(f,FD)?fd(ultAn(f,FD)):'Sin analítica'])})}
const q=dud(A);B.push({k:'h',x:'Datos por revisar'},{k:'p',x:q.length?`${q.length} granjas tienen en el censo ubicaciones separadas más de 500 m. Sus distancias son provisionales.`:'Ninguna granja del ámbito tiene ubicaciones separadas más de 500 m.'});if(q.length)B.push({k:'tb',h:['REGA','Municipio','Separación'],r:q.map(f=>[f.r,mun(f),km(sep(f))])})}
B.push({k:'p',x:'Fuente: censo REGA facilitado por la Administración (octubre de 2026) y datos sanitarios registrados en el PCER. '+(RQ.anon?'':'Documento de uso interno: contiene información sanitaria de explotaciones concretas.')});return{B,O}}
const sep=f=>Math.max(0,...f.a.map(p=>Math.hypot(p[0]-f.x0,p[1]-f.y0))),dud=A=>A.filter(f=>sep(f)>500&&!S.ed[f.r]?.x&&!S.ed[f.r]?.okk).sort((a,b)=>sep(b)-sep(a));
function lamina(O,P,Rs){const W=1400,H=1000,cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d');let xs=O.map(o=>o.f.x),ys=O.map(o=>o.f.y);if(Rs.length){const m=Rs.at(-1);P.forEach(p=>{xs.push(p.x-m,p.x+m);ys.push(p.y-m,p.y+m)})}
let x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);const g=Math.max((x1-x0)/(W-120),(y1-y0)/(H-120),3),cx=(x0+x1)/2,cy=(y0+y1)/2,X=x=>W/2+(x-cx)/g,Y=y=>H/2-(y-cy)/g;c.fillStyle='#fff';c.fillRect(0,0,W,H);c.lineJoin='round';
for(const m of MUN){c.beginPath();let sx=0,sy=0,k=0,vis=false;m.g.forEach((p,pi)=>p.forEach((r,ri)=>r.forEach((q,i)=>{const u=utm(q[1],q[0]),a=X(u.x),b=Y(u.y);if(a>-50&&a<W+50&&b>-50&&b<H+50)vis=true;if(!pi&&!ri){sx+=a;sy+=b;k++}c[i?'lineTo':'moveTo'](a,b)})));c.fillStyle='#eef4f0';c.fill('evenodd');c.strokeStyle='#a9bcaf';c.lineWidth=1.2;c.stroke();m._c=vis&&[sx/k,sy/k]}
if(g<90){c.fillStyle='#6b7d71';c.font='26px Arial';c.textAlign='center';MUN.forEach(m=>{if(m._c)c.fillText(m.n.split('/')[0],...m._c)})}
P.forEach(p=>Rs.forEach((R,i)=>{c.beginPath();c.arc(X(p.x),Y(p.y),R/g,0,7);c.setLineDash(i?[14,9]:[]);c.strokeStyle=PC;c.lineWidth=3;c.stroke();c.setLineDash([])}));
const z=g<30?12:g<90?9:6;[...O].sort((a,b)=>(a.f.tt!='C')-(b.f.tt!='C')).forEach(({f})=>{c.beginPath();forma(c,f.tt,X(f.x),Y(f.y),f.tt=='C'?z*.85:z*1.3);c.fillStyle=ST[est(f,FD)][1];c.fill();const q=aso(f)=='S';c.strokeStyle=q?AS.S[1]:'#222';c.lineWidth=q?3:1.3;c.stroke();if(prot(f)){c.beginPath();c.arc(X(f.x),Y(f.y),z*2.1,0,7);c.strokeStyle=PC;c.lineWidth=4;c.stroke();if(!P.includes(f)&&g<400)[2000,5000].forEach((R,i)=>{c.beginPath();c.arc(X(f.x),Y(f.y),R/g,0,7);c.setLineDash(i?[14,9]:[]);c.lineWidth=2;c.stroke();c.setLineDash([])})}});
const L0=[1,2,5,10,20,50].find(k=>k*1000/g>110)||50,l=L0*1000/g;c.fillStyle='#fff';c.fillRect(20,H-68,l+40,50);c.fillStyle='#222';c.fillRect(40,H-34,l,5);c.font='20px Arial';c.textAlign='left';c.fillText(L0+' km',40,H-42);return cv.toDataURL('image/png')}
function verRep(){$('#rep').innerHTML='<div class="noimp"></div><button class="b" data-a="word">Descargar Word</button><button class="b s" data-a="pdf">PDF o imprimir</button><button class="b s" data-a="csv">Tabla para Excel</button>'+REP.B.map(b=>b.k=='t'?`<h2>${esc(b.x)}</h2>`:b.k=='h'?`<h3>${esc(b.x)}</h3>`:b.k=='p'?`<p>${esc(b.x)}</p>`:b.k=='im'?`<img alt="Mapa de granjas" src="${b.x}">`:`<div class="tw"><table><tr>${b.h.map(x=>`<th>${x}</th>`).join('')}</tr>${b.r.map(r=>`<tr>${r.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</table></div>`).join('')}
const baja=(b,n)=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),9e3)};
async function word(){const D=docx,run=(x,o={})=>new D.TextRun({text:String(x),font:'Arial',size:21,...o}),CO={Libre:'CDEBD5',Estable:'FCE0BD',Inestable:'F6C9C9'},par=(x,o={},r={})=>new D.Paragraph({spacing:{after:120},...o,children:[run(x,r)]}),W=9638;
const ch=REP.B.map(b=>{if(b.k=='t')return par(b.x,{heading:D.HeadingLevel.HEADING_1,spacing:{after:160}},{bold:true,size:34,color:'1A4D2E'});if(b.k=='h')return par(b.x,{heading:D.HeadingLevel.HEADING_2,keepNext:true,spacing:{before:260,after:100}},{bold:true,size:25,color:'2E7D4F'});if(b.k=='p')return par(b.x);
if(b.k=='im')return new D.Paragraph({spacing:{after:80},children:[new D.ImageRun({type:'png',data:Uint8Array.from(atob(b.x.split(',')[1]),c=>c.charCodeAt(0)),transformation:{width:640,height:457}})]});
const an=b.h.map((h,i)=>{const P=[h,...b.r.map(r=>r[i]??'')].map(String),anc=x=>[...x].reduce((q,c)=>q+(/[A-ZÁÉÍÓÚÑ]/.test(c)?1.4:1.05),0);return Math.max(6,...P.flatMap(x=>x.split(' ')).map(anc),Math.min(15,Math.max(...P.map(anc))))+(h=='REGA'?6:2)}),t=an.reduce((a,x)=>a+x,0),w=an.map(x=>Math.floor(x/t*W)),cel=(x,i,o,f)=>new D.TableCell({width:{size:w[i],type:'dxa'},margins:{top:50,bottom:50,left:70,right:70},shading:f?{type:'clear',fill:f,color:'auto'}:undefined,children:[new D.Paragraph({children:[run(x??'',{size:17,...o})]})]});
return new D.Table({width:{size:W,type:'dxa'},columnWidths:w,layout:'fixed',rows:[new D.TableRow({tableHeader:true,cantSplit:true,children:b.h.map((x,i)=>cel(x,i,{bold:true,color:'FFFFFF'},'1A4D2E'))}),...b.r.map(r=>new D.TableRow({cantSplit:true,children:r.map((x,i)=>cel(x,i,{},CO[x]))}))]})});
const doc=new D.Document({styles:{default:{document:{run:{font:'Arial',size:21}}}},sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:1134,bottom:1134,left:1134,right:1134}}},footers:{default:new D.Footer({children:[new D.Paragraph({alignment:'center',children:[new D.TextRun({font:'Arial',size:16,color:'55665B',children:['PROGAPORC, C.V. · PCER · Página ',D.PageNumber.CURRENT]})]})]})},children:ch}]});baja(await D.Packer.toBlob(doc),`Informe_PCER_${FD}.docx`)}
const cc=x=>{x=String(x??'');if(/^[=+\-@]/.test(x))x="'"+x;return'"'+x.replace(/"/g,'""')+'"'};
// ---------- datos
T.datos=()=>{const q=dud(F),nc=F.filter(amb).length;return`<h2>Datos</h2>
<h3 style="margin-top:4px">Contar un problema a Claude</h3>
<p class="m">Si algo falla o sale un aviso que no entiendes, escribe aqui que estabas haciendo y pulsa el boton. Se copia todo, con los datos tecnicos, y solo tienes que pegarlo en el chat. No se envia nada solo.</p>
<textarea id="pbq" rows="3" placeholder="Por ejemplo: he soltado el PDF de la analitica de Guadasseques y me sale un aviso que no entiendo"></textarea>
<button class="b" data-a="parte">Copiar el informe para Claude</button>
<h3 style="margin-top:4px">Documentos de las granjas</h3>
<p class="m">Suelta aquí los PDF, de uno en uno o todos a la vez, y la app los coloca sola en la ficha de cada granja: busca el REGA dentro del documento y detecta de qué tipo es. Los que no pueda identificar te los dice al terminar.</p>
<label class="soltar" id="dlote">Soltar aquí los documentos o pulsar para elegirlos<input type="file" id="dlf" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.csv" style="display:none"></label>
<p>Los cambios se guardan solos en Supabase. Descarga una copia cada cierto tiempo y guárdala en Drive: el plan gratuito de Supabase no hace copias de seguridad.</p><button class="b" data-a="exp">Descargar copia</button><label class="b s" style="display:inline-block">Restaurar copia<input type="file" id="imp" accept=".json,application/json" hidden></label><button class="b s" data-a="sal">Cerrar sesión</button><details id="dng" ${NG?'open':''}><summary><b>Añadir una granja al censo</b></summary><p class="m">Solo para granjas que no estén en el censo oficial. Quedan marcadas como añadidas a mano y puedes quitarlas luego.</p><label class="f">REGA<input id="gr" value="${esc(NG||'')}" placeholder="ES460000000000"></label><div class="g"><label>Municipio<select id="gm">${op(OPM(),'')}</select></label><label>Tipo<select id="gt">${op(TI,'C')}</select></label><label>Censo de animales<input id="gn" type="number" min="0" placeholder="Si lo sabes"></label><label>Empresa<input id="ge" list="le3" placeholder="Si la sabes"><datalist id="le3">${op(EMP())}</datalist></label><label>PROGAPORC<select id="ga">${op(nom0(AS),'')}</select></label><label>Coordenadas<input id="gc" placeholder="Latitud, longitud o X, Y UTM"></label></div><p class="m">Sin coordenadas la coloco en el centro del municipio y la marco como aproximada. Si está fuera de la Comunitat Valenciana son obligatorias.</p><div class="g"><label>Municipio nuevo: nombre<input id="gmn" placeholder="Solo si no sale en la lista"></label><label>Municipio nuevo: comarca<select id="gcom">${op(COMS(),'')}</select></label><label>Municipio nuevo: jabalí<select id="gj">${op({0:'Sin sobreabundancia o sin dato',1:'Con sobreabundancia'},'0')}</select></label></div><button class="b" data-a="addg">Añadir al censo</button></details>
${F.filter(f=>f.nueva).length?`<h3>Granjas añadidas a mano (${F.filter(f=>f.nueva).length})</h3>${F.filter(f=>f.nueva).map(f=>`<div class="it" data-r="${f.r}"><b>${f.r}</b> · ${TI[f.tt]}<br><span class="m">${esc(mun(f))}${f.ap?' · ubicación aproximada':''}</span></div>`).join('')}`:''}
<h3>Empresas asociadas a PROGAPORC</h3><p>Marca cada empresa una vez y se aplica a todas sus granjas. De inicio figuran como asociadas las que asistieron a la reunión técnica del 16/11/2026.</p><table>${Object.keys(EMP()).map(e=>`<tr><td>${esc(e)}<br><span class="m">${F.filter(f=>f.e==e).length} granjas</span></td><td><select data-as="${esc(e)}">${op(nom0(AS),(S.as||{})[e]??'')}</select></td></tr>`).join('')}</table><p class="m">Las granjas sin empresa quedan «por confirmar». Puedes cambiarlas una a una en su ficha.</p><h3>Cotos, agua y espacios protegidos</h3><p>${nc} de ${F.length} granjas consultadas. Se hace una vez y queda guardado; puede tardar bastante.</p><button class="b s" data-a="cotos">Consultar las que faltan</button><p id="cp" class="m"></p><h3>Ubicaciones por revisar</h3><p>${q.length} granjas tienen ubicaciones separadas más de 500 m en el censo.</p>${q.map(f=>`<div class="it" data-r="${f.r}"><b>${f.r}</b> · ${TI[f.tt]}<br><span class="m">${esc(mun(f))} · ${km(sep(f))} de separación</span></div>`).join('')}`};
T.datos.d=()=>{const dl=$('#dlf');if(dl)dl.onchange=e=>{const fs=[...e.target.files];e.target.value='';loteDoc(fs)};
const dz=$('#dlote');if(dz){dz.ondragover=e=>{e.preventDefault();e.stopPropagation()};dz.ondrop=e=>{e.preventDefault();e.stopPropagation();document.body.classList.remove('dr');loteDoc([...e.dataTransfer.files])}}
document.querySelectorAll('[data-as]').forEach(x=>x.onchange=()=>{S.as={...S.as,[x.dataset.as]:x.value};save();pinta()});$('#imp').onchange=async e=>{try{const s=JSON.parse(await e.target.files[0].text());if(!ok(s))throw 0;if(!confirm(`La copia sustituye, para todos los usuarios, lo que hay ahora en Supabase: ${s.ev.length} cambios de estatus y ${s.an.length} analíticas. ¿Cargarla?`))return;const lim=a=>a.filter(o=>IX[o.r]&&/^\d{4}-\d\d-\d\d$/.test(o.f)).map(o=>({...o,id:String(o.id).replace(/\W/g,'')}));S={...s,as:Object.fromEntries(Object.entries(s.as||{}).filter(x=>x[1] in AS)),ed:Object.fromEntries(Object.entries(s.ed).filter(([k])=>IX[k]).map(([k,v])=>{v={...v};if('as' in v&&!(v.as in AS))delete v.as;if('t' in v&&!(v.t in TI))delete v.t;return[k,v]})),ev:lim(s.ev).filter(o=>o.s in ST),an:lim(s.an).map(a=>({...a,n:+a.n||0,pos:+a.pos||0})),z:s.z.map(z=>({...z,id:String(z.id).replace(/\W/g,'')}))};fin();ir('datos')}catch(x){alert('Ese archivo no es una copia válida de la app.')}}};
// ---------- acciones
function parte(){const q=$('#pbq'),L=[];
L.push('PROBLEMA EN LA APP PCER');L.push('');
L.push('Que estaba haciendo: '+((q&&q.value.trim())||'(no lo ha escrito)'));L.push('');
L.push('Version '+VER+' del '+VERF);
L.push('Momento: '+new Date().toLocaleString('es-ES'));
L.push('Pestana: '+TAB);
if(typeof SEL!=='undefined'&&SEL)L.push('Granja abierta: '+SEL.r+' - '+mun(SEL)+' ('+(TI[SEL.tt]||SEL.tt)+')');
L.push('Granjas cargadas: '+F.length+' | analiticas: '+S.an.length+' | estatus: '+S.ev.length+' | zonas: '+S.z.length);
L.push('Documentos activos: '+(S.doc?'si ('+S.doc.length+')':'no'));
L.push('Guardado: '+(($('#sync')||{}).textContent||'?'));
L.push('Conexion: '+(navigator.onLine?'en linea':'sin conexion'));
L.push('Ventana: '+innerWidth+'x'+innerHeight+' | '+navigator.userAgent);
L.push('');L.push('ULTIMOS AVISOS Y ERRORES DE LA APP');
L.push(LOGE.length?LOGE.join('\n'):'(ninguno registrado)');
const t=L.join('\n');
const fin=g=>okv(g,g?'Informe copiado':'No se ha podido copiar',g?'<p>Pegalo en el chat con Claude con Ctrl+V. Lleva la version, la pantalla en la que estabas y los ultimos errores.</p>':'<p>Copia el texto a mano desde aqui:</p><textarea rows="10" style="width:100%;font:11px monospace" readonly>'+esc(t)+'</textarea>');
try{navigator.clipboard.writeText(t).then(()=>fin(1),()=>fin(0))}catch(e){fin(0)}}
const id=()=>'i'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const okEst=async(g,f,s,d)=>{const b=await g;okv(b,b?'Estatus actualizado':'Todavía no se ha guardado',`<p><b>${f.r}</b> · ${esc(mun(f))}<br>${dot(s)}${ST[s][0]} desde el ${fd(d)}</p>`+(b?'':'<p>No cierres la app. Comprueba la conexión y pulsa <b>Sin guardar</b>, arriba, para reintentarlo.</p>'))};
const TIPOSD=['Ficha de logística','Autorización del titular','Plano o croquis','Informe','Censo oficial','Fotografía','Otro'];
function tipoDoc(n,t){const s=((n||'')+' '+(t||'')).toLowerCase();
if(/log[i\u00ed]stica/.test(s))return 'Ficha de logística';
if(/autorizaci[o\u00f3]n/.test(s))return 'Autorización del titular';
if(/plano|croquis|emplazamiento/.test(s))return 'Plano o croquis';
if(/censo/.test(s))return 'Censo oficial';
if(/informe|memoria/.test(s))return 'Informe';
return 'Otro'}
async function textoDoc(x){let t=' '+x.name+' ';
if(!/\.pdf$/i.test(x.name))return t;
try{PJ??=import('./pdf.js').then(m=>{m.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.js',location.href).href;return m});
const P=await PJ,d=await P.getDocument({data:await x.arrayBuffer(),isEvalSupported:false}).promise;
for(let i=1;i<=Math.min(d.numPages,8);i++){const pg=await d.getPage(i);
t+=' '+(await pg.getTextContent()).items.map(o=>o.str||'').join(' ');
try{for(const a of (await pg.getAnnotations()))if(a.fieldValue)t+=' '+a.fieldValue}catch(e){}}try{const fo=await d.getFieldObjects();if(fo)for(const k in fo)for(const o of (fo[k]||[]))if(o&&o.value)t+=' '+o.value}catch(e){}}catch(e){}
return t}
function regasDe(t){const R=[],v=t.toUpperCase();
(v.match(/ES\s*\d{12}/g)||[]).forEach(q=>R.push(q.replace(/\s/g,'')));
(v.replace(/[\s.\-\/]/g,'').match(/ES\d{12}/g)||[]).forEach(q=>R.push(q));
return [...new Set(R)]}
async function guardaDoc(f,x,tp,fe,no){
const ext=(x.name.match(/\.[a-z0-9]+$/i)||[''])[0].toLowerCase(),id0=id(),ruta=`${f.r}/${id0}${ext}`;
const{error}=await SB.storage.from('documentos').upload(ruta,x,{contentType:x.type||'application/octet-stream'});if(error)throw error;
const d={id:id0,rega:f.r,nombre:x.name,tipo:tp||'Otro',fecha:fe||null,nota:no||'',archivo:ruta};
const{error:e2}=await SB.from('documentos').insert([d]);if(e2)throw e2;
S.doc.push({id:d.id,r:d.rega,n:d.nombre,t:d.tipo,f:d.fecha,no:d.nota,a:d.archivo});return true}
async function loteDoc(L){
if(!S.doc)return okv(0,'Falta activar los documentos','<p>Para guardar documentos hay que ejecutar una sola vez en Supabase el archivo <b>PCER_DOCS.txt</b>.</p>');
const X=[...L].filter(x=>x&&x.size);if(!X.length)return;
if(X.some(x=>x.size>20971520))return okv(0,'Archivo demasiado grande','<p>Alguno pasa de 20 MB. Quítalo y vuelve a intentarlo.</p>');
if(AC.sb)return;AC.sb=1;
const bien=[],mal=[];
for(let i=0;i<X.length;i++){const x=X[i];nota(`Leyendo ${i+1} de ${X.length}: ${x.name}`);
let t='';try{t=await textoDoc(x)}catch(e){t=' '+x.name+' '}
const rr=regasDe(t),f=rr.map(r=>IX[r]).find(Boolean);
if(!f){mal.push([x.name,rr.length?'el REGA '+rr[0]+' no está en el censo':'no se ha encontrado ningún REGA']);continue}
const tp=tipoDoc(x.name,t);
nota(`Subiendo ${i+1} de ${X.length}: ${x.name}`);
try{await guardaDoc(f,x,tp,HOY,'');bien.push([x.name,f,tp])}
catch(e){mal.push([x.name,/bucket|not found|relation|row-level|permission/i.test(e.message||'')?'falta ejecutar PCER_DOCS.txt en Supabase':(e.message||'no se ha podido subir')])}}
AC.sb=0;const nz=$('#nota');if(nz)nz.style.display='none';
pinta();if(SEL)ficha(SEL);
okv(mal.length?(bien.length?1:0):1,mal.length?(bien.length?`Colocados ${bien.length} de ${X.length}`:'No se ha colocado ninguno'):(X.length>1?`OK · los ${X.length} documentos colocados`:'OK · documento colocado'),
(bien.length?`<table class="l" style="width:100%;font-size:12px;border-collapse:collapse"><tr><th style="text-align:left">Documento</th><th style="text-align:left">Granja</th></tr>${bien.map(b=>`<tr><td style="padding:2px 4px">${esc(b[0])}</td><td style="padding:2px 4px"><b>${esc(b[1].r)}</b><br><span class="m">${esc(mun(b[1]))} · ${esc(b[2])}</span></td></tr>`).join('')}</table>`:'')
+(mal.length?`<p style="margin-top:8px"><b>Sin colocar (${mal.length}):</b></p>${mal.map(m=>`<p class="m" style="margin:2px 0">${esc(m[0])} — ${esc(m[1])}</p>`).join('')}<p class="m">Esos súbelos a mano desde la ficha de su granja.</p>`:''))}
async function subeDoc(f,x){if(!x||AC.sb)return;if(x.size>20971520)return alert('El archivo pasa de 20 MB.');
const ext=(x.name.match(/\.[a-z0-9]+$/i)||[''])[0].toLowerCase(),id0=id(),ruta=`${f.r}/${id0}${ext}`;AC.sb=1;nota('Subiendo el documento…');
try{const{error}=await SB.storage.from('documentos').upload(ruta,x,{contentType:x.type||'application/octet-stream'});if(error)throw error;
const d={id:id0,rega:f.r,nombre:x.name,tipo:$('#dt').value,fecha:$('#df').value||null,nota:$('#dn').value.trim(),archivo:ruta};
const{error:e2}=await SB.from('documentos').insert([d]);if(e2)throw e2;
S.doc.push({id:d.id,r:d.rega,n:d.nombre,t:d.tipo,f:d.fecha,no:d.nota,a:d.archivo});AC.sb=0;ficha(f);
okv(1,'Documento guardado',`<p><b>${esc(x.name)}</b><br>${esc(d.tipo)} · ${esc(f.r)}</p><p>Lo ven todos los usuarios de la app desde la ficha de la granja.</p>`)}
catch(e){AC.sb=0;okv(0,'No se ha podido subir',/bucket|not found|relation|does not exist|row-level|permission/i.test(e.message||'')?`<p>Falta ejecutar en Supabase el archivo <b>PCER_DOCS.txt</b>, una sola vez. No se ha guardado nada.</p><p class="m">${esc(e.message)}</p>`:`<p>${esc(e.message||'Comprueba la conexión.')}</p>`)}}
const AC={vdoc:async i=>{const d=S.doc.find(q=>q.id==i);if(!d)return;const w=window.open('');const{data,error}=await SB.storage.from('documentos').download(d.a);if(error){w?.close();return alert('No se ha podido abrir el documento.')}const u=URL.createObjectURL(data);if(w)w.location=u;else location.href=u},
qdoc:async i=>{const d=S.doc.find(q=>q.id==i);if(!d||!confirm(`¿Borrar «${d.n}»?`))return;if(AC.sb)return;AC.sb=1;const{error}=await SB.from('documentos').delete().eq('id',i);AC.sb=0;if(error)return alert('No se ha podido borrar: '+error.message);await SB.storage.from('documentos').remove([d.a]).catch(()=>{});S.doc=S.doc.filter(q=>q.id!=i);ficha(SEL)},
medir:()=>{modo={k:'medir',p:[]};rl.clearLayers();ir('mapa');aviso('<b>Medir</b><br>Toca el mapa en dos o más puntos. <button class="b s x" data-a="can">Terminar</button>')},nueva:i=>{NG=i;ir('datos');setTimeout(()=>{const d=$('#dng');if(d){d.open=true;d.scrollIntoView({block:'center'})}})},
quitag:async()=>{const f=SEL,n=S.an.filter(a=>a.r==f.r).length+S.ev.filter(e=>e.r==f.r).length;if(n)return alert(`No se puede quitar: tiene ${n} registros. Bórralos primero.`);if(!confirm(`¿Quitar ${f.r} del censo? Lo verán todos los usuarios.`))return;if(AC.sb)return;AC.sb=1;if(S.ed[f.r]){delete S.ed[f.r];await save()}const{error}=await SB.from('granjas').delete().eq('rega',f.r);AC.sb=0;if(error)return okv(0,'No se ha podido quitar',`<p>${esc(error.message)}</p>`);F.splice(F.indexOf(f),1);delete IX[f.r];fin();ir('granjas')},
addg:async()=>{const r=REGA($('#gr').value);if(!r)return alert('El REGA debe tener ES y 12 cifras, como ES460000000000.');if(IX[r]){alert('Esa granja ya está en el censo.');return ficha(IX[r])}
const sel=$('#gm').value,m=sel=='x'?r.slice(2,7):(sel||r.slice(2,7)),t=$('#gt').value;let u=PARC($('#gc').value);
if(!u&&sel!='x')u=CEN(m);
if(!u)return alert(sel=='x'?'Para una granja de fuera de la Comunitat Valenciana hace falta la ubicación: escribe la latitud y la longitud, o las coordenadas UTM.':'No encuentro ese municipio. Elígelo en la lista o escribe las coordenadas.');
const nom=$('#gmn').value.trim();if(!MU[m]&&!MUN.some(x=>x.i==m)&&!nom)return alert('Escribe el nombre del municipio.');
if(AC.sb)return;AC.sb=1;nota('Añadiendo la granja…');
const mu=MU[m]?null:{codigo:m,nombre:nom||MUN.find(x=>x.i==m)?.n||m,comarca:$('#gcom').value||'Sin asignar',jabali:$('#gj').value=='1'},
g={rega:r,tipo:t,clasificacion:TI[t],censo:+$('#gn').value||0,capacidad:+$('#gn').value||0,x:Math.round(u.x),y:Math.round(u.y),otras_ubicaciones:[],empresa:$('#ge').value.trim().toUpperCase(),estatus_censo:'',municipio:m,anadida:true,aprox:!PARC($('#gc').value)};
try{if(mu){const{error}=await SB.from('municipios').insert([mu]);if(error)throw error}
const{error}=await SB.from('granjas').insert([g]);if(error)throw error}
catch(e){AC.sb=0;return okv(0,'No se ha podido añadir',/row-level|permission|denied|42501|column|no existe|does not exist/i.test(e.message||'')?`<p>La base de datos todavía no permite tocar el censo. Falta ejecutar en Supabase el archivo <b>PCER_CENSO.txt</b>, una sola vez. No se ha guardado nada.</p><p class="m">${esc(e.message)}</p>`:`<p>${esc(e.message||'Comprueba la conexión.')}</p>`)}
AC.sb=0;const f=creaF(r,{t,z:TI[t],n:g.censo,c:g.capacidad,x:g.x,y:g.y,m,e:g.empresa,ap:g.aprox},mu);NG='';
const a=$('#ga').value;if(a){S.ed[r]={...S.ed[r],as:a};save()}
aplica();pinta();ficha(f);aro([f],[2000,5000],1);okv(1,'Granja añadida al censo',`<p><b>${r}</b> · ${esc(TI[t])} · ${esc(mun(f))}</p><p>${g.aprox?'La he puesto en el centro del municipio. Corrige la ubicación con «Corregir ubicación» cuando sepas dónde está.':'Situada con las coordenadas que has puesto.'}</p><p>Ya la ven todos los usuarios de la app.</p>`)},
tip:i=>{const[k,q]=i.split('|'),a=S.an.find(a=>a.id==q),f=IX[a.r];a.cep=k=='c'?'Cepa de campo':'Cepa vacunal';save();const[s]=propone(f,a),ya=est(f,HOY);if(s&&s!=ya&&confirm(`${f.r}: con cepa de campo le correspondería «${ST[s][0]}» desde el ${fd(a.f)}. Ahora está «${ST[ya][0]}». ¿Cambiar el estatus?`)){S.ev.push({id:id(),r:a.r,f:a.f,s,m:`${a.t} de ${fd(a.f)}, cepa de campo${a.b?'. '+a.b:''}`});okEst(fin(),f,s,a.f)}TAB=='ficha'?ficha(SEL):ir('analiticas')},prot:()=>{S.ed[SEL.r]={...S.ed[SEL.r],prot:prot(SEL)?0:1};fin();ficha(SEL)},npdf:()=>{COLA.shift();ir('analiticas')},apdf:()=>window.open(URL.createObjectURL(COLA[0].f)),rpdf:i=>{$('#ar').value=i},vpdf:async i=>{const w=window.open('');const{data,error}=await SB.storage.from('analiticas').download(i);if(error){w?.close();return alert('No se ha podido abrir el PDF.')}const u=URL.createObjectURL(data);if(w)w.location=u;else location.href=u},sal:()=>salir(),lista:()=>ir('granjas'),verr:()=>{aro([SEL],[2000,5000],1);ir('mapa')},infg:()=>{REP=null;RQ={...RQ,a:'granja',v:SEL.r,sec:['res','map','nuc','emp','jab','an','lis','avi']};ir('informes')},mover:()=>{modo={k:'mover',f:SEL};ir('mapa');map.setView(SEL.ll,16);aviso(`Toca la nave de ${SEL.r}. <button class="b s x" data-a="can">Cancelar</button>`)},can:()=>{rl.clearLayers();fin()},
alt:i=>{const p=SEL.a[+i];S.ed[SEL.r]={...S.ed[SEL.r],x:p[0],y:p[1]};fin();ficha(SEL)},orig:()=>{delete S.ed[SEL.r].x;delete S.ed[SEL.r].y;fin();ficha(SEL)},
cambia:()=>{const f=$('#nf').value;if(!f||f>HOY)return alert('Pon una fecha válida, no posterior a hoy.');S.ev.push({id:id(),r:SEL.r,f,s:$('#ns').value,m:$('#nm').value||'Sin motivo indicado'});fin();ficha(SEL)},qe:i=>{if(confirm('¿Borrar este cambio de estatus?')){S.ev=S.ev.filter(e=>e.id!=i);fin();ficha(SEL)}},nan:()=>ir('analiticas',SEL.r),
infgr:()=>{infGranja(SEL)},
coto:async()=>{const f=SEL;nota('Consultando los servicios oficiales…');try{await coto(f);save();ficha(f)}catch(e){alert('No se ha podido completar la consulta. Prueba otra vez en unos minutos.')}},
cotos:async()=>{const q=F.filter(f=>!amb(f)),P=t=>{const p=$('#cp');if(p)p.textContent=t};if(AC.oc)return;AC.oc=1;let h=0,m=0,sg=0;try{P('Descargando espacios protegidos (unos 40 MB)…');const c=await Promise.all(NAT.map(([k,s,l])=>wfs(s,l).then(caja)));TODO=Object.fromEntries(NAT.map(([k],i)=>[k,c[i]]));const w=async()=>{while(q.length&&sg<8){const f=q.shift();try{await coto(f);h++;sg=0;if(h%25==0)save()}catch(e){m++;sg++}P(`${h} consultadas, quedan ${q.length}. No cierres la app.`)}};await Promise.all([w(),w(),w()]);P(sg>=8?`El servicio ha dejado de responder. Se han guardado ${h}; pulsa otra vez más tarde.`:`Terminado: ${h} consultadas${m?`, ${m} con error (pulsa otra vez para repetirlas)`:''}.`)}catch(e){P('No se han podido descargar los espacios protegidos. Prueba más tarde.')}save();AC.oc=0},
zv:i=>{const z=S.z.find(z=>z.id==i);if(z.k=='poli'){rl.clearLayers();map.fitBounds(L.polygon(z.g,{color:'#1A4D2E',fill:false,renderer:rn}).addTo(rl).getBounds())}else aro(z.p.map(r=>IX[r]).filter(Boolean),[...new Set([2000,z.R])],1);ir(innerWidth<801?'mapa':'zonas')},zi:i=>{REP=null;const z=S.z.find(z=>z.id==i);RQ={...RQ,a:'zona',v:i,R:(z.R||5000)/1000,sec:['res','map','nuc','emp','jab','an','lis','avi']};ir('informes')},zb:i=>{if(confirm('¿Borrar esta zona?')){S.z=S.z.filter(z=>z.id!=i);save();pinta();ir('zonas')}},
zc:()=>{const n=$('#zn').value.trim(),p=$('#zp').value.toUpperCase().split(/[\s,;]+/).filter(Boolean),R=+$('#zr').value*1000,x=p.filter(r=>!IX[r]);if(!n||!p.length||!(R>=500&&R<=50000))return alert('Faltan el nombre, algún REGA o un radio entre 0,5 y 50 km.');if(x.length)return alert('No están en el censo: '+x.join(', '));S.z.push({id:id(),n,k:'radio',p,R});save();pinta();ir('zonas')},
zd:()=>{const n=$('#zn').value.trim();if(!n)return alert('Pon antes un nombre a la zona.');poli=[];modo={k:'poli',n};ir('mapa');aviso('Toca los vértices de la zona. <button class="b x" data-a="zf">Terminar</button><button class="b s x" data-a="can">Cancelar</button>')},zf:()=>{if(poli.length<3)return alert('Marca al menos tres puntos.');S.z.push({id:id(),n:modo.n,k:'poli',g:poli,R:0});fin();ir('zonas')},
aa:async()=>{const c=COLA[0],f=IX[$('#ar').value.replace(/[\s.\-]/g,'').toUpperCase()],fe=$('#af').value,mu=$('#am').value;if(AC.sb)return;if(!f)return alert('Ese REGA no está en el censo.');
const M=c?.rs?c.rs.map((q,i)=>({t:q.t,b:q.b,n:$('#n'+i).value,p:$('#p'+i).value,k:$('#k'+i)?.value})):[{t:$('#at').value,b:$('#ab').value,n:$('#an').value,p:$('#ap').value,k:$('#ac').value}];
if(!fe||fe>HOY||M.some(q=>!q.t||!(+q.n>0)||q.p===''||+q.p<0||+q.p>+q.n))return alert('Revisa la técnica, la fecha, las determinaciones y las positivas.');
const L=M.map(q=>({id:id(),r:f.r,f:fe,t:q.t,mu,b:q.b,n:+q.n,pos:+q.p,cep:+q.p&&!/ELISA/.test(q.t)?q.k||'Sin tipificar':''})),ya=L.filter(a=>S.an.some(q=>q.r==a.r&&q.f==a.f&&q.t==a.t));
if(ya.length&&!confirm(`${f.r} ya tiene registrada con fecha ${fd(fe)}: ${ya.map(a=>a.t).join(' y ')}. ¿Registrar otra vez?`))return;
if(c?.f&&!(c.f.size>10485760)){if(!c.u){AC.sb=1;nota('Subiendo el PDF…');let e;const u=`${HOY.slice(0,4)}/${id()}.pdf`;try{e=(await SB.storage.from('analiticas').upload(u,c.f,{contentType:'application/pdf'})).error}catch(x){e=x}AC.sb=0;if(e){if(/bucket/i.test(e.message)&&/not found/i.test(e.message))return alert('Falta ejecutar en Supabase el archivo PCER_PDF.txt. No se ha guardado nada.');if(!confirm('No se ha podido subir el PDF ('+e.message+'). ¿Guardar la analítica sin él?'))return}else c.u=u}if(c.u)L.forEach(a=>a.pdf=c.u)}
if(c)(c.h??=[]).push(f.r);S.an.push(...L);const gu=save();SEL=f;ir('analiticas',f.r);const R=L.map(a=>[a,...propone(f,a)]),v=R.find(x=>x[1]&&x[1]!=est(f,HOY)),nu=L.length;
$('#pro').innerHTML=`<div class="av"><b>${nu>1?nu+' pruebas guardadas':'Analítica guardada'} de ${f.r}.</b>${R.map(x=>`<br>${nu>1?esc(x[0].t)+': ':''}${esc(x[2])}`).join('')}`+(v?`<br>Propuesta: ${dot(v[1])}${ST[v[1]][0]} (ahora ${ST[est(f,HOY)][0]}).<br><button class="b x" data-a="ace" data-i="${v[1]}|${v[0].id}">Aceptar</button>`:'')+'</div>';
for(const q of ['#ar','#af','#at','#ab','#an','#ap'])$(q).value='';const hecho=c&&c.ok?.every(q=>c.h.includes(q));modo2(0);if(hecho){const k=$('#pd');if(k)k.innerHTML=`<div class="av">${esc(c.f?.name||'Texto del correo')}: registrada. <button class="b s x" data-a="npdf">${COLA.length>1?'Siguiente PDF':'Cerrar'}</button></div>`}else if(c)verPdf(1);
if(f.ll){aro([f],[2000,5000],1);if(innerWidth<801)nota('La granja está marcada en el mapa.')}
const bien=await gu;okv(bien,bien?(nu>1?`${nu} pruebas registradas`:'Analítica registrada'):'Todavía no se ha guardado',`<p><b>${f.r}</b> · ${esc(mun(f))}<br>${esc(mu)} · ${fd(fe)}${L.map(a=>`<br>${esc(a.t)}: <b>${a.pos}</b> positivas de ${a.n}${a.cep?' · '+esc(a.cep):''}`).join('')}<br>${L[0].pdf?'PDF guardado':'Sin PDF'}</p>`+(bien?`<p>${v?`Hay una propuesta de cambio de estatus a <b>${ST[v[1]][0]}</b>. Pulsa OK y decide en el panel.`:`${R.map(x=>esc(x[2])).join('<br>')}<br>El estatus de la granja no cambia.`}</p><p>Guardada en la base de datos: ya puedes borrar el correo.<br>La tienes centrada en el mapa con sus radios de 2 y 5 km.</p>`:'<p>No cierres la app. Comprueba la conexión y pulsa <b>Sin guardar</b>, arriba, para reintentarlo. No la registres otra vez.</p>'),()=>{if(bien&&hecho&&!v&&COLA[0]===c){COLA.shift();ir('analiticas')}})},
ace:i=>{const[s,k]=i.split('|'),a=S.an.find(a=>a.id==k);S.ev.push({id:id(),r:a.r,f:a.f,s,m:`${a.t} de ${fd(a.f)}${a.cep?', '+a.cep.toLowerCase():''}${a.b?'. '+a.b:''}`});const g=fin();ficha(IX[a.r]);if(IX[a.r].ll)aro([IX[a.r]],[2000,5000],1);okEst(g,IX[a.r],s,a.f)},qa:i=>{if(confirm('¿Borrar esta analítica? El estatus no cambia.')){S.an=S.an.filter(a=>a.id!=i);save();TAB=='ficha'?ficha(SEL):ir('analiticas')}},
pre:i=>{lee();REP=null;const p={sit:{a:'cv',v:'',d1:'',sec:['res','map','nuc','cmp','emp','jab','avi']},zon:{a:'zona',v:S.z[0]?.id,R:5,sec:['res','map','nuc','emp','jab','an','lis','avi']},evo:{d1:RQ.d1||INI,sec:['res','map','evo','an']},jab:{sec:['res','map','jab','lis']},amb:{sec:['res','map','amb']},cmp:{sec:['res','map','cmp']}}[i];RQ={...RQ,...p};ir('informes')},
gen:()=>{lee();try{REP=informe()}catch(e){if(typeof e!='string')throw e;return alert(e)}verRep();$('#rep').scrollIntoView()},word:()=>word().catch(e=>alert('No se ha podido crear el Word.')),pdf:()=>print(),csv:()=>{if(RQ.anon)return alert('La versión para compartir no incluye el listado de granjas.');const r=[['REGA','Provincia','Comarca','Municipio','Tipo','Censo','Capacidad','Empresa','PROGAPORC','A proteger','Estatus','Sobreabundancia jabalí','Coto','Zona vulnerable nitratos','Vulnerabilidad acuífero','Permeabilidad','Cauce más próximo (m)','LIC','ZEPA','Riesgo de inundación','X UTM30','Y UTM30'],...REP.O.map(({f})=>[f.r,PR[f.m.slice(0,2)],com(f),mun(f),TI[f.tt],f.n,f.c,f.e,AS[aso(f)][0],prot(f)?'Sí':'No',ST[est(f,FD)][0],jab(f)?'Sí':'No',S.co[f.r]?(S.co[f.r].m||'Fuera de coto'):'',...(a=>a?[a.ns||a.np?'Sí':'No',a.v,a.p,a.h===null?'>1500':a.h,nt2(a,'lic'),nt2(a,'zepa'),a.i||'No']:Array(7).fill(''))(amb(f)),Math.round(f.x),Math.round(f.y)])];baja(new Blob(['\ufeff'+r.map(l=>l.map(cc).join(';')).join('\r\n')],{type:'text/csv'}),`Granjas_PCER_${FD}.csv`)},
parte:()=>parte(),exp:()=>baja(new Blob([JSON.stringify(S)],{type:'application/json'}),`Copia_PCER_${HOY}.json`)};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)return AC[b.dataset.a](b.dataset.i);const r=e.target.closest('.it[data-r]');if(r){const f=IX[r.dataset.r];if(f&&f.ll)map.setView(f.ll,15);ficha(f)}const t=e.target.closest('nav button');if(t)ir(t.dataset.t)});
let dg=0;const hp=e=>[...(e.dataTransfer?.types||[])].includes('Files');addEventListener('dragenter',e=>{if(hp(e)){dg++;document.body.classList.add('dr')}});addEventListener('dragleave',e=>{if(hp(e)&&--dg<=0){dg=0;document.body.classList.remove('dr')}});addEventListener('dragover',e=>{if(hp(e)){e.preventDefault();e.dataTransfer.dropEffect='copy'}});addEventListener('drop',e=>{dg=0;document.body.classList.remove('dr');if(!hp(e)&&!e.dataTransfer?.files.length)return;e.preventDefault();const fs=[...e.dataTransfer.files];apunta('Sueltos '+fs.length+' archivo(s) en "'+TAB+'": '+fs.map(f=>f.name).join(', ').slice(0,200));if(TAB=='datos')return loteDoc(fs);if(TAB!='analiticas')ir('analiticas');mete(fs)});
$('#fd').value=FD;$('#fd').max=HOY;$('#fd').onchange=e=>{FD=e.target.value||HOY;pinta();if(TAB=='ficha')ficha(SEL);if(TAB=='granjas')li()};
map.fitBounds(L.latLngBounds(F.map(f=>f.ll)));leyenda();pinta();pintaIns();ir(innerWidth<801?'mapa':'granjas');

window.reintenta=()=>sincroniza(S);el('#sync').onclick=()=>{if(pend)sincroniza(S)};
if(PRUEBA)window.T={prot,F,amb,coto,get S(){return S},enZona,cuenta,HOY,aso,IX};
}
const VER='44',VERF='22/12/2026';el('header b').insertAdjacentHTML('afterend',`<span class="ver">Versión ${VER}</span>`);
const PRUEBA=location.hostname=='127.0.0.1';
if('serviceWorker' in navigator&&location.protocol=='https:')navigator.serviceWorker.register('sw.js');
inicio();
