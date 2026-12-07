import './style.css';
import { sb, configurado } from './supabase.js';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const dk=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const addD=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const fromK=k=>{const [y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const NOW=()=>new Date();
const DOWL=['dom','lun','mar','mié','jue','vie','sáb'],MES=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const MESL=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const fdate=k=>{const d=fromK(k);return `${DOWL[d.getDay()]} ${d.getDate()} de ${MES[d.getMonth()]}`};
const uid=()=>(crypto.randomUUID?crypto.randomUUID():Math.random().toString(36).slice(2)+Date.now().toString(36));
const lab={carta:'Unas palabras',recuerdo:'Un recuerdo',vale:'Un vale',audio:'Un audio',pista:'Una pista',especial:'Fecha especial'};
const RIVER='M-10 268C60 240 110 300 180 280S300 200 380 236';

/* ---------- Datos ---------- */
const D={me:null,role:'ella',nombre:'',cajitas:[],ap:{},esp:[],lug:[],sal:null,guard:[],vales:[],avisos:[],turnos:[],grid:{},
  cfg:{comidas:['Pizza','Sushi','Milanesas','Empanadas','Hamburguesas','Pastas','Asado','Cocina Marcos'],sin_ganas:[],golpes:{},humor:0,record_aplasta:0},urls:{}};
let tab='hoy',ADD=false,NEWP=null,VT='me',VBLOB=null,BUSY=false;const MM={};
const otro=()=>D.role==='ella'?'marcos':'ella';
const quien=()=>D.role==='ella'?(D.nombre||'Ella'):'Marcos';

function fail(e,msg){console.error(e);toast(msg||'No se pudo guardar. Revisá la conexión.')}
async function q(p){const r=await p;if(r.error)throw r.error;return r.data}
async function loadAll(){
  const [c,a,e,l,s,g,v,av,t,gr,cf]=await Promise.all([
    q(sb.from('cajitas').select('*').eq('usada',false).order('orden')),
    q(sb.from('aperturas').select('*')),
    q(sb.from('especiales').select('*')),
    q(sb.from('lugares').select('*').order('created_at')),
    q(sb.from('salidas').select('*').eq('activa',true).order('created_at',{ascending:false}).limit(1)),
    q(sb.from('guardia').select('*').order('desbloqueo',{ascending:false})),
    q(sb.from('vales').select('*').order('created_at')),
    q(sb.from('avisos').select('*').order('created_at',{ascending:false}).limit(60)),
    q(sb.from('turnos').select('*').order('n',{ascending:false})),
    q(sb.from('grilla').select('*')),
    q(sb.from('config').select('*'))]);
  D.cajitas=c;D.ap=Object.fromEntries(a.map(r=>[r.fecha,r.cajita]));D.esp=e;D.lug=l;D.sal=s[0]||null;D.guard=g;D.vales=v;D.avisos=av;D.turnos=t;
  D.grid=Object.fromEntries(gr.map(r=>[r.fecha,r.tipo]));cf.forEach(r=>{D.cfg[r.clave]=r.valor});
  await signAll()}
async function signAll(){const paths=[...D.lug.map(p=>p.foto_path),...Object.values(D.ap).map(x=>x.audio),...D.cajitas.map(x=>x.audio_path)].filter(p=>p&&!D.urls[p]);
  if(!paths.length)return;const {data}=await sb.storage.from('medios').createSignedUrls([...new Set(paths)],60*60*24);(data||[]).forEach(r=>{if(r.signedUrl)D.urls[r.path]=r.signedUrl})}
const photo=p=>p&&p.foto_path?D.urls[p.foto_path]||'':'';
async function setCfg(k,v){D.cfg[k]=v;const {error}=await sb.from('config').upsert({clave:k,valor:v});if(error)console.error(error)}
async function aviso(para,texto){const {error}=await sb.from('avisos').insert({para,texto});if(error)console.error(error)}
function ago(ts){const m=Math.round((Date.now()-new Date(ts))/6e4);return m<1?'recién':m<60?`hace ${m} min`:m<1440?`hace ${Math.round(m/60)} h`:`hace ${Math.round(m/1440)} d`}
function nextUnlock(){const d=NOW(),u=new Date(d);u.setHours(7,0,0,0);return (u<=d?addD(u,1):u).toISOString()}
async function upload(path,blob,type){const {error}=await sb.storage.from('medios').upload(path,blob,{contentType:type,upsert:true});if(error)throw error;return path}
function shrink(f){return new Promise((res,rej)=>{const u=URL.createObjectURL(f),im=new Image();im.onload=()=>{const m=900,s=Math.min(1,m/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(b=>b?res(b):rej(),'image/jpeg',.82)};im.onerror=()=>{URL.revokeObjectURL(u);rej()};im.src=u})}
async function reload(){try{await loadAll()}catch(e){fail(e,'No pude actualizar los datos')}render();if($('panel').classList.contains('on')&&CURP==='turnos')tuDraw()}

/* ---------- Cajitas ---------- */
async function abrir(){if(BUSY)return;BUSY=true;const k=dk(NOW());
  try{
    if(D.ap[k])return;
    let it,src=null;const sp=D.esp.find(x=>x.md===k.slice(5));
    if(sp)it={t:'especial',ti:sp.titulo,tx:sp.texto};
    else if(D.cajitas.length){src=D.cajitas[0];it={id:src.id,t:src.tipo,ti:src.titulo,tx:src.texto,x:src.x,y:src.y,lat:src.lat,lng:src.lng,audio:src.audio_path||null};
      if(src.tipo==='pista'){const s=D.sal;if(s&&!s.revelada&&s.mostradas<s.pistas.length){it.tx=s.pistas[s.mostradas];it.ti=`Pista ${s.mostradas+1} de la próxima salida`}else{it.t='carta';it.ti='Pista en pausa';it.tx='No hay ninguna salida sorpresa en camino... por ahora.'}}}
    else{const arch=Object.values(D.ap).filter(x=>['carta','recuerdo','audio','especial'].includes(x.t)&&!x.arch);
      it=arch.length?{...arch[Math.floor(Math.random()*arch.length)],arch:true}:{t:'carta',ti:'Hoy no hay cajita nueva',tx:'Marcos se quedó sin ideas por hoy. Reclamale.'}}
    const {error}=await sb.from('aperturas').insert({fecha:k,cajita:it});
    if(error){if(error.code!=='23505')throw error}
    else{
      const jobs=[];
      if(src)jobs.push(sb.from('cajitas').update({usada:true}).eq('id',src.id));
      if(it.t==='recuerdo'&&!it.arch&&(it.x!=null||it.lat!=null))jobs.push(sb.from('lugares').insert({nombre:it.ti,nota:it.tx,x:it.x??null,y:it.y??null,lat:it.lat??null,lng:it.lng??null,fecha:k,cajita_id:it.id||null}));
      if(it.t==='vale'&&!it.arch)jobs.push(sb.from('vales').insert({para:'ella',titulo:it.ti,texto:it.tx}));
      if(src&&src.tipo==='pista'&&it.t==='pista')jobs.push(sb.from('salidas').update({mostradas:D.sal.mostradas+1}).eq('id',D.sal.id));
      jobs.push(sb.from('avisos').insert({para:'marcos',texto:`Abrió la cajita de hoy: ${it.ti}`}));
      await Promise.all(jobs)}
    await loadAll()
  }catch(e){fail(e,'No pude abrir la cajita. Probá de nuevo.')}
  finally{BUSY=false;render()}}

const env=k=>`<svg viewBox="0 0 260 190" aria-hidden="true"><rect x="10" y="30" width="240" height="150" rx="16" fill="var(--acc)"/><path d="M10 46 130 120 250 46V30H10Z" fill="#000" opacity=".12"/><path d="M14 36 130 112 246 36" fill="none" stroke="#fff" stroke-width="3" opacity=".55" stroke-linejoin="round"/><path d="M10 180 100 108M250 180 160 108" stroke="#000" stroke-width="2" opacity=".12"/><circle cx="130" cy="114" r="22" fill="var(--sup)"/><path d="M130 124c-7-5-10-9-10-13a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 8-10 13Z" fill="var(--blk)"/><rect x="190" y="0" width="44" height="54" rx="6" fill="#fff" stroke="var(--blk)" stroke-width="1.5" transform="rotate(8 212 27)"/><text x="212" y="36" text-anchor="middle" font-family="Young Serif" font-size="22" fill="var(--acc)" transform="rotate(8 212 27)">${fromK(k).getDate()}</text></svg>`;
const moon='<svg width="90" height="90" viewBox="0 0 90 90" aria-hidden="true"><path d="M60 10a34 34 0 1 0 22 50A28 28 0 0 1 60 10Z" fill="#fff"/></svg>';
const guardCard=(g,l)=>`<div class="guard">${moon}<small>${l}</small><div class="hand">${esc(g.texto)}</div></div>`;
const angryBtn=`<button class="angry" id="enojo"><svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="var(--sup)" stroke="var(--blk)" stroke-width="2"/><path d="M11 13l6 3M29 13l-6 3M13 28q7-5 14 0" stroke="var(--blk)" stroke-width="2.4" stroke-linecap="round" fill="none"/></svg><span><b>¿Te enojaste conmigo?</b><small>Desquitate acá, sin culpa</small></span></button>`;

function body(it,k){let x=`<span class="tag">${lab[it.t]||''}${it.arch?' · del archivo':''} · ${fdate(k)}</span><h2>${esc(it.ti)}</h2><p class="hand">${esc(it.tx)}</p>`;
  if(it.t==='audio')x+=it.audio&&D.urls[it.audio]?`<audio class="aud" controls preload="none" src="${esc(D.urls[it.audio])}"></audio>`:`<p class="hint">Este audio todavía no tiene archivo.</p>`;
  if(it.t==='recuerdo')x+=`<div class="row"><button class="ghost" data-go="mapa">Ver en nuestro mapa →</button></div>`;
  if(it.t==='pista')x+=`<div class="row"><button class="ghost" data-go="mapa">Ver la zona en el mapa →</button></div>`;
  if(it.t==='vale'&&!it.arch)x+=`<div class="row"><button class="ghost" data-go="vales">Está en tus vales →</button></div>`;
  return x}
function archList(k){const past=Object.keys(D.ap).filter(x=>x<k).sort().reverse();
  return `<div class="sec"><h2>Cajitas anteriores</h2><small>${past.length}</small></div><div class="list">${past.length?past.slice(0,20).map(x=>{const o=D.ap[x];return `<button class="item" data-arch="${x}"><span class="dot">${fromK(x).getDate()}</span><div>${esc(o.ti)}<small>${fdate(x)} · ${lab[o.t]||''}${o.arch?' · del archivo':''}</small></div></button>`}).join(''):'<p class="empty">Acá se van guardando las cajitas que se abren.</p>'}</div>`}
function hoy(){if(D.role==='marcos')return panel();
  const k=dk(NOW()),it=D.ap[k],n=Date.now();let h='';
  const L=D.avisos.filter(l=>l.para==='ella'&&n-new Date(l.created_at)<3*864e5).slice(0,3);
  if(L.length)h+=`<div class="card news"><span class="tag">Novedades</span>${L.map(l=>`<p>${esc(l.texto)} <small>${ago(l.created_at)}</small></p>`).join('')}</div>`;
  const un=D.guard.filter(g=>new Date(g.desbloqueo)<=n);
  if(un[0]&&n-new Date(un[0].desbloqueo)<18*36e5)h+=guardCard(un[0],'Mientras dormías · desde la guardia');
  h+=it?`<div class="card open">${body(it,k)}</div>`:`<div class="card env"><small style="color:var(--soft)">La cajita de hoy · ${fdate(k)}</small>${env(k)}<button class="cta" id="abrir">Abrir</button></div>`;
  return h+angryBtn+archList(k)}

/* ---------- Mapa ---------- */
function mapBase(){let b='';for(let r=0;r<7;r++)for(let c=0;c<6;c++){if((c===1&&r===2)||(c===4&&r===1)||(c===2&&r===5))continue;b+=`<rect x="${14+c*58}" y="${20+r*62}" width="46" height="48" rx="8" fill="var(--block)"/>`}
  return `<defs><filter id="bl"><feGaussianBlur stdDeviation="9"/></filter></defs><rect width="360" height="460" fill="var(--land)"/>${b}<ellipse cx="96" cy="164" rx="40" ry="30" fill="var(--park)"/><circle cx="84" cy="158" r="7" fill="var(--block)"/><circle cx="106" cy="170" r="9" fill="var(--block)"/><path d="${RIVER}" fill="none" stroke="var(--water)" stroke-width="26" stroke-linecap="round"/><path d="${RIVER}" fill="none" stroke="#fff" stroke-width="2" opacity=".35" stroke-dasharray="2 12"/>`}
function miniMap(f){const m=MM[f];return `<div class="mini-map" data-mm="${f}"><svg viewBox="0 0 360 460" aria-label="Tocá para marcar el lugar">${mapBase()}<g class="mm-mark">${m?`<circle cx="${m.x}" cy="${m.y}" r="10" fill="var(--acc)" stroke="#fff" stroke-width="3"/>`:''}</g></svg></div>`}
function salidaSvg(){const s=D.sal;if(!s)return '';
  if(s.revelada)return `<g><circle cx="${s.x}" cy="${s.y}" r="30" fill="var(--sup)" opacity=".35"/><path d="M${s.x} ${s.y-24}l7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2Z" fill="var(--sup)" stroke="var(--blk)" stroke-width="2"/></g>`;
  if(D.role==='marcos')return `<g opacity=".55"><circle cx="${s.x}" cy="${s.y}" r="14" fill="none" stroke="var(--blk)" stroke-width="2" stroke-dasharray="4 4"/><path d="M${s.x} ${s.y-10}l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" fill="var(--sup)" stroke="var(--blk)"/></g>`;
  const n=s.pistas.length||1;let z='';for(let i=0;i<s.mostradas;i++){const r=Math.round(100-i*(78/n)),ox=Math.round(Math.sin(i*2.1)*r*.25),oy=Math.round(Math.cos(i*1.7)*r*.25);
    z+=`<circle cx="${s.x+ox}" cy="${s.y+oy}" r="${r}" fill="var(--sup)" opacity="${(.14+i*.04).toFixed(2)}" filter="url(#bl)"/><circle cx="${s.x+ox}" cy="${s.y+oy}" r="${r}" fill="none" stroke="var(--acc)" stroke-width="2" stroke-dasharray="5 6" opacity=".7"/>`}
  return z}
function pinsSvg(){return D.lug.map(p=>{const im=photo(p),X=p.x,Y=p.y,id=p.id.replace(/[^a-z0-9]/gi,'');
  return im?`<g class="pin" data-pin="${p.id}" role="button" aria-label="${esc(p.nombre)}"><clipPath id="cp${id}"><circle cx="${X}" cy="${Y-30}" r="18"/></clipPath><ellipse cx="${X}" cy="${Y+2}" rx="9" ry="3" fill="#000" opacity=".18"/><path d="M${X} ${Y}l-8-13h16Z" fill="var(--acc)"/><circle cx="${X}" cy="${Y-30}" r="21.5" fill="var(--acc)"/><image href="${esc(im)}" x="${X-18}" y="${Y-48}" width="36" height="36" preserveAspectRatio="xMidYMid slice" clip-path="url(#cp${id})"/></g>`
   :`<g class="pin" data-pin="${p.id}" role="button" aria-label="${esc(p.nombre)}"><ellipse cx="${X}" cy="${Y+3}" rx="9" ry="3" fill="#000" opacity=".18"/><path d="M${X} ${Y}c-9-12-13-18-13-24a13 13 0 0 1 26 0c0 6-4 12-13 24Z" fill="var(--acc)"/><circle cx="${X}" cy="${Y-24}" r="5" fill="#fff"/></g>`}).join('')}
function mapa(){if(MT)return mapaReal();const s=D.sal;let h=`<div class="top" style="margin-bottom:12px"><div><small>${D.lug.length} ${D.lug.length===1?'lugar':'lugares'} juntos</small><h1>Nuestro mapa</h1></div></div>`;
  if(ADD)h+=`<div class="addhint"><span>Tocá el mapa donde querés el lugar nuevo</span><button class="ghost" id="addcancel">Cancelar</button></div>`;
  h+=`<div class="map${ADD?' adding':''}"><svg viewBox="0 0 360 460" id="msvg" role="img" aria-label="Mapa con nuestros lugares">${mapBase()}${salidaSvg()}${pinsSvg()}</svg></div>`;
  h+=`<div class="row" style="margin-top:12px"><button class="cta" id="addplace">+ Agregar lugar</button><button class="ghost" id="mkvideo" ${D.lug.length?'':'disabled'}>Video resumen</button></div>`;
  if(s&&s.revelada)h+=`<div class="card" style="margin-top:16px"><span class="tag">Próxima salida · revelada</span><h2>${esc(s.titulo)}</h2><p class="hand">${esc(s.texto)}</p><button class="cta" id="yafuimos">Ya fuimos: sumarlo al mapa</button></div>`;
  else if(s&&s.mostradas&&D.role==='ella')h+=`<div class="card" style="margin-top:16px"><span class="tag">Próxima salida sorpresa · ${s.mostradas} de ${s.pistas.length} pistas</span><ul class="clues">${s.pistas.slice(0,s.mostradas).map(c=>`<li class="hand">${esc(c)}</li>`).join('')}</ul><small style="color:var(--soft)">Cada pista achica la zona amarilla del mapa.</small></div>`;
  const P=[...D.lug].reverse();
  h+=`<div class="list">${P.length?P.map(p=>{const im=photo(p);return `<button class="item" data-pin="${p.id}">${im?`<img class="thumb" src="${esc(im)}" alt="">`:'<span class="dot">♥</span>'}<div>${esc(p.nombre)}<small>${fdate(p.fecha)}${im?'':' · sin foto'}</small></div></button>`}).join(''):'<p class="empty">Todavía no hay lugares. Agregá el primero.</p>'}</div>`;
  return h}
function mapaReal(){const s=D.sal,n=D.lug.length;let h=`<div class="top" style="margin-bottom:12px"><div><small>${n} ${n===1?'lugar':'lugares'} juntos</small><h1>Nuestro mapa</h1></div></div>`;
  if(ADD)h+=`<div class="addhint"><span>Tocá el mapa donde fue</span><button class="ghost" id="addcancel">Cancelar</button></div>`;
  h+=`<div id="mapslot" class="rmap"></div><div class="row" style="margin-top:12px"><button class="cta" id="addplace">+ Agregar lugar</button><button class="ghost" id="mkvideo" ${n?'':'disabled'}>Video resumen</button></div>`;
  if(s&&s.revelada)h+=`<div class="card" style="margin-top:16px"><span class="tag">Próxima salida · revelada</span><h2>${esc(s.titulo)}</h2><p class="hand">${esc(s.texto)}</p><button class="cta" id="yafuimos">Ya fuimos: sumarlo al mapa</button></div>`;
  else if(s&&s.mostradas&&D.role==='ella')h+=`<div class="card" style="margin-top:16px"><span class="tag">Próxima salida sorpresa · ${s.mostradas} de ${s.pistas.length} pistas</span><ul class="clues">${s.pistas.slice(0,s.mostradas).map(c=>`<li class="hand">${esc(c)}</li>`).join('')}</ul><small style="color:var(--soft)">Cada pista achica la zona amarilla del mapa.</small></div>`;
  const P=[...D.lug].reverse();
  h+=`<div class="list">${P.length?P.map(p=>{const im=photo(p);return `<button class="item" data-pin="${p.id}">${im?`<img class="thumb" src="${esc(im)}" alt="">`:'<span class="dot">♥</span>'}<div>${esc(p.nombre)}<small>${fdate(p.fecha)}${hasLL(p)?'':' · sin ubicar'}${im?'':' · sin foto'}</small></div></button>`}).join(''):'<p class="empty">Todavía no hay lugares. Agregá el primero.</p>'}</div>`;
  return h}
function placeForm(){if(MT)return placeFormReal();return `<form id="fpl" class="frm"><h2>Lugar nuevo</h2><label>Nombre<input name="name" required maxlength="60" placeholder="Ej: La pizzería de la esquina"></label><label>Qué pasó acá<textarea name="note" rows="3" maxlength="300"></textarea></label><label class="filebtn ghost">Adjuntar foto<input type="file" accept="image/*" name="ph" hidden></label><small id="phname" style="color:var(--soft)"></small><button class="cta">Guardar lugar</button></form>`}
function placeFormReal(){const ok=NEWP&&NEWP.lat!=null;return `<form id="fpl" class="frm"><h2>Lugar nuevo</h2>${ok?`<p class="hint">Ubicación: ${esc(NEWP.label||'elegida')}</p>`:`<label>¿Dónde fue?${picker('fpl')}</label><div class="row"><button type="button" class="ghost" id="markmap">Marcar en el mapa</button><button type="button" class="ghost" id="geome">Estoy acá</button></div>`}<label>Nombre<input name="name" required maxlength="60" placeholder="Ej: La pizzería de la esquina"></label><label>Qué pasó acá<textarea name="note" rows="3" maxlength="300"></textarea></label><label class="filebtn ghost">Adjuntar foto<input type="file" accept="image/*" name="ph" hidden></label><small id="phname" style="color:var(--soft)"></small><button class="cta">Guardar lugar</button></form>`}
function pinSheet(id){const p=D.lug.find(x=>x.id===id);if(!p)return;const im=photo(p);
  sheet(`${im?`<img class="phbig" src="${esc(im)}" alt="">`:''}<span class="tag">${fdate(p.fecha)}</span><h2>${esc(p.nombre)}</h2><p class="hand">${esc(p.nota)}</p><div class="row"><label class="ghost filebtn">${im?'Cambiar foto':'Agregar foto'}<input type="file" accept="image/*" data-phfor="${p.id}" hidden></label>${MT?`<button class="ghost" data-ubicar="${p.id}">${hasLL(p)?'Cambiar ubicación':'Ubicar en el mapa'}</button>`:''}<button class="ghost" data-phdel="${p.id}">Borrar lugar</button></div>`)}


/* ---------- Mapa real (MapTiler + MapLibre) ---------- */
const MT=import.meta.env.VITE_MAPTILER_KEY||'';
const MTS=import.meta.env.VITE_MAPTILER_STYLE||'pastel';
const STYLE=`https://api.maptiler.com/maps/${MTS}/style.json?key=${MT}`;
const CENTER=[-58.44,-34.61];
let MAP=null,MAPEL=null,MARKS=[],MAPFIT=false;const GEO={};
const hasLL=p=>p&&p.lat!=null&&p.lng!=null;
function ensureMap(){if(MAPEL)return;MAPEL=document.createElement('div');MAPEL.className='rmap';
  MAP=new maplibregl.Map({container:MAPEL,style:STYLE,center:CENTER,zoom:11,attributionControl:{compact:true}});
  MAP.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-right');
  const logo=document.createElement('a');logo.href='https://www.maptiler.com';logo.target='_blank';logo.rel='noopener';logo.className='mtlogo';logo.innerHTML='<img src="https://api.maptiler.com/resources/logo.svg" alt="MapTiler">';MAPEL.appendChild(logo);
  MAP.on('load',()=>{MAP.addSource('zona',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
    MAP.addLayer({id:'zona-f',type:'fill',source:'zona',paint:{'fill-color':'#ffd23f','fill-opacity':0.22}});
    MAP.addLayer({id:'zona-l',type:'line',source:'zona',paint:{'line-color':'#d23a6f','line-width':2,'line-dasharray':[2,2]}});
    drawMapData(!MAPFIT);MAPFIT=true});
  MAP.on('click',e=>{if(!ADD)return;NEWP={lat:e.lngLat.lat,lng:e.lngLat.lng,label:'Punto marcado en el mapa'};ADD=false;MAPEL.classList.remove('adding');render();sheet(placeForm())})}
function mountMap(){ensureMap();const slot=$('mapslot');if(!slot)return;slot.replaceWith(MAPEL);MAPEL.classList.toggle('adding',ADD);requestAnimationFrame(()=>{MAP.resize();if(MAP.loaded()){drawMapData(!MAPFIT);MAPFIT=true}})}
function circle(lng,lat,r,n=56){const c=[],dLat=r/111320,dLng=r/(111320*Math.cos(lat*Math.PI/180));for(let i=0;i<=n;i++){const t=i/n*2*Math.PI;c.push([lng+dLng*Math.cos(t),lat+dLat*Math.sin(t)])}return c}
function zonas(s){const out=[];for(let i=0;i<s.mostradas;i++){const r=Math.max(250,3000*Math.pow(.55,i)),ang=i*2.1,off=r*.35;out.push({lng:s.lng+off*Math.cos(ang)/(111320*Math.cos(s.lat*Math.PI/180)),lat:s.lat+off*Math.sin(ang)/111320,r})}return out}
function pinEl(p){const el=document.createElement('button');el.className='rpin';el.type='button';el.setAttribute('aria-label',p.nombre);const im=photo(p);
  if(im){const s=document.createElement('span');s.className='rph';s.style.backgroundImage=`url("${im}")`;el.appendChild(s)}
  else el.innerHTML='<svg viewBox="-14 -40 28 42" width="30" height="44" aria-hidden="true"><path d="M0 0c-9-12-13-18-13-24a13 13 0 0 1 26 0c0 6-4 12-13 24Z" fill="#d23a6f" stroke="#fff" stroke-width="2"/><circle cx="0" cy="-24" r="5" fill="#fff"/></svg>';
  el.addEventListener('click',ev=>{ev.stopPropagation();pinSheet(p.id)});return el}
function drawMapData(fit){if(!MAP)return;MARKS.forEach(m=>m.remove());MARKS=[];
  D.lug.filter(hasLL).forEach(p=>MARKS.push(new maplibregl.Marker({element:pinEl(p),anchor:'bottom'}).setLngLat([p.lng,p.lat]).addTo(MAP)));
  const s=D.sal,feats=[],pts=D.lug.filter(hasLL).map(p=>[p.lng,p.lat]);
  if(s&&hasLL(s)){
    if(s.revelada||D.role==='marcos'){const st=document.createElement('div');st.className='rstar'+(s.revelada?'':' dim');st.innerHTML='<svg viewBox="-16 -16 32 32" width="34" height="34" aria-hidden="true"><path d="M0-14l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1Z" fill="#ffd23f" stroke="#121212" stroke-width="1.5"/></svg>';MARKS.push(new maplibregl.Marker({element:st}).setLngLat([s.lng,s.lat]).addTo(MAP));pts.push([s.lng,s.lat])}
    else{const z=zonas(s);z.forEach(c=>feats.push({type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[circle(c.lng,c.lat,c.r)]}}));if(z[0])circle(z[0].lng,z[0].lat,z[0].r,8).forEach(q=>pts.push(q))}}
  const src=MAP.getSource('zona');if(src)src.setData({type:'FeatureCollection',features:feats});
  if(fit&&pts.length){if(pts.length===1)MAP.jumpTo({center:pts[0],zoom:14});else{const b=pts.reduce((b,p)=>b.extend(p),new maplibregl.LngLatBounds(pts[0],pts[0]));MAP.fitBounds(b,{padding:60,maxZoom:15,duration:0})}}}
async function geocode(qs){const c=MAP?MAP.getCenter():{lng:CENTER[0],lat:CENTER[1]};
  const r=await fetch(`https://api.maptiler.com/geocoding/${encodeURIComponent(qs)}.json?key=${MT}&language=es&country=ar&limit=6&proximity=${c.lng},${c.lat}`);if(!r.ok)throw new Error('geocoding '+r.status);
  const j=await r.json();return (j.features||[]).map(f=>({name:f.text||f.place_name,full:f.place_name||f.text,lng:f.center[0],lat:f.center[1]}))}
function picker(f,ph){const m=MM[f];return `<div class="picker"><input class="geoq" data-geoq="${f}" placeholder="${ph||'Buscá una dirección, un barrio o un lugar'}" autocomplete="off"><div class="georesults" id="gr-${f}"></div><p class="hint" id="gl-${f}">${m&&m.label?'Elegido: '+esc(m.label):''}</p></div>`}
const where=f=>MT?picker(f):miniMap(f);
document.addEventListener('input',e=>{const i=e.target;if(!i.dataset||!i.dataset.geoq)return;const f=i.dataset.geoq,v=i.value.trim();clearTimeout(GEO.t);
  if(v.length<3){const b=$('gr-'+f);if(b)b.innerHTML='';return}
  GEO.t=setTimeout(async()=>{try{const r=await geocode(v);GEO[f]=r;const box=$('gr-'+f);if(box)box.innerHTML=r.length?r.map((x,k)=>`<button type="button" class="georow" data-geopick="${f}~${k}"><b>${esc(x.name)}</b><small>${esc(x.full)}</small></button>`).join(''):'<p class="hint">No encontré nada. Probá con calle y altura, o el barrio.</p>'}catch(err){console.error(err);toast('No pude buscar la dirección')}},350)});
async function geoPick(f,x){MM[f]={lat:x.lat,lng:x.lng,label:x.full,name:x.name};const box=$('gr-'+f);if(box)box.innerHTML='';const l=$('gl-'+f);if(l)l.textContent='Elegido: '+x.full;
  const inp=document.querySelector(`[data-geoq="${f}"]`);if(inp)inp.value=x.name;
  if(f==='fpl'){NEWP={lat:x.lat,lng:x.lng,label:x.full};const nm=document.querySelector('#fpl input[name=name]');if(nm&&!nm.value)nm.value=x.name}
  if(f.startsWith('ub-')){const id=f.slice(3);await q(sb.from('lugares').update({lat:x.lat,lng:x.lng}).eq('id',id));closeSheet();MAPFIT=false;await reload();if(MAP)MAP.flyTo({center:[x.lng,x.lat],zoom:15});toast('Ubicado en el mapa')}}
async function realBg(P){return new Promise(res=>{const el=document.createElement('div');el.style.cssText='position:fixed;left:-10000px;top:0;width:648px;height:828px';document.body.appendChild(el);let done=false;
  const end=v=>{if(done)return;done=true;res(v)};
  const m=new maplibregl.Map({container:el,style:STYLE,interactive:false,attributionControl:false,preserveDrawingBuffer:true,center:CENTER,zoom:11});
  m.on('load',()=>{const pts=P.map(p=>[p.lng,p.lat]);if(pts.length===1)m.jumpTo({center:pts[0],zoom:14});else{const b=pts.reduce((b,p)=>b.extend(p),new maplibregl.LngLatBounds(pts[0],pts[0]));m.fitBounds(b,{padding:110,maxZoom:15,duration:0})}
    m.once('idle',()=>{try{const c=document.createElement('canvas');c.width=648;c.height=828;c.getContext('2d').drawImage(m.getCanvas(),0,0,648,828);const pos=Object.fromEntries(P.map(p=>{const q=m.project([p.lng,p.lat]);return [p.id,{x:q.x,y:q.y}]}));end({img:c,pos})}catch(err){console.error(err);end(null)}finally{m.remove();el.remove()}})});
  setTimeout(()=>{end(null)},20000)})}

/* ---------- Video resumen ---------- */
const ease=x=>1-Math.pow(1-Math.max(0,Math.min(1,x)),3);
function rrPath(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function cover(c,im,x,y,w,h){const r=Math.max(w/im.width,h/im.height),sw=w/r,sh=h/r;c.drawImage(im,(im.width-sw)/2,(im.height-sh)/2,sw,sh,x,y,w,h)}
function lines(c,txt,x,y,maxW,lh,maxL){const w=String(txt).split(/\s+/).filter(Boolean),L=[];let cur='';for(const word of w){const t=cur?cur+' '+word:word;if(c.measureText(t).width>maxW&&cur){L.push(cur);cur=word}else cur=t}if(cur)L.push(cur);
  L.slice(0,maxL).forEach((l,i)=>{if(i===maxL-1&&L.length>maxL)l=l.replace(/\s*\S*$/,'')+'…';c.fillText(l,x,y+i*lh)});return Math.min(L.length,maxL)}
function drawMapC(c){c.fillStyle='#e8f4fd';c.fillRect(0,0,360,460);c.fillStyle='#cfe6f8';for(let r=0;r<7;r++)for(let k=0;k<6;k++){if((k===1&&r===2)||(k===4&&r===1)||(k===2&&r===5))continue;rrPath(c,14+k*58,20+r*62,46,48,8);c.fill()}
  c.fillStyle='#ffe58a';c.beginPath();c.ellipse(96,164,40,30,0,0,7);c.fill();c.strokeStyle='#a9d4f5';c.lineWidth=26;c.lineCap='round';c.stroke(new Path2D(RIVER))}
function drawPinC(c,p,im,s){c.save();c.translate(p.x,p.y);c.scale(s,s);c.fillStyle='#d23a6f';
  if(im){c.beginPath();c.moveTo(-8,-13);c.lineTo(8,-13);c.lineTo(0,0);c.fill();c.beginPath();c.arc(0,-30,21.5,0,7);c.fill();c.save();c.beginPath();c.arc(0,-30,18,0,7);c.clip();cover(c,im,-18,-48,36,36);c.restore()}
  else{c.fill(new Path2D('M0 0c-9-12-13-18-13-24a13 13 0 0 1 26 0c0 6-4 12-13 24Z'));c.fillStyle='#fff';c.beginPath();c.arc(0,-24,5,0,7);c.fill()}c.restore()}
function vframe(c,t,P,imgs,T0,PER,BG){const W=720,H=1280,SER='"Young Serif", Georgia, serif',SAN='Nunito, system-ui, sans-serif';
  c.textAlign='center';c.fillStyle='#dbeefe';c.fillRect(0,0,W,H);c.fillStyle='rgba(255,210,63,.45)';c.beginPath();c.arc(W/2,660,330,0,7);c.fill();
  c.globalAlpha=ease(t/.7);c.fillStyle='#121212';c.font='96px '+SER;c.fillText('AMARGI',W/2,150);c.font='700 38px '+SAN;c.fillStyle='#4a5a6a';c.fillText('Nuestro mapa',W/2,206);
  c.globalAlpha=ease((t-.5)/.8);c.save();c.translate(36,250);c.scale(1.8,1.8);rrPath(c,0,0,360,460,14);c.clip();if(BG)c.drawImage(BG.img,0,0,360,460);else drawMapC(c);
  const sh=P.filter((p,i)=>t>=T0+i*PER);
  if(sh.length>1){c.strokeStyle='#121212';c.lineWidth=2;c.setLineDash([5,6]);c.beginPath();sh.forEach((p,i)=>i?c.lineTo(p.x,p.y-18):c.moveTo(p.x,p.y-18));c.stroke();c.setLineDash([])}
  P.forEach((p,i)=>{const st=T0+i*PER;if(t>=st)drawPinC(c,p,imgs[p.id],ease((t-st)/.35))});
  c.restore();if(BG){c.textAlign='left';c.fillStyle='#4a5a6a';c.font='600 17px Nunito, sans-serif';c.fillText('© MapTiler © OpenStreetMap contributors',40,1102);c.textAlign='center'}c.globalAlpha=1;
  const i=Math.floor((t-T0)/PER);if(i>=0&&i<P.length){const p=P[i],lt=t-T0-i*PER,y=1300-ease(lt/.35)*310+(lt>PER-.25?ease((lt-PER+.25)/.25)*310:0),im=imgs[p.id];
    c.save();c.shadowColor='rgba(0,0,0,.2)';c.shadowBlur=30;c.fillStyle='#fff';rrPath(c,30,y,660,260,28);c.fill();c.restore();let tx=64;
    if(im){c.save();rrPath(c,50,y+20,220,220,20);c.clip();cover(c,im,50,y+20,220,220);c.restore();tx=300}
    c.textAlign='left';c.fillStyle='#121212';c.font='42px '+SER;const nl=lines(c,p.nombre,tx,y+78,690-tx-30,48,2);c.font='600 27px '+SAN;c.fillStyle='#4a5a6a';lines(c,p.nota||'',tx,y+92+nl*48,690-tx-30,34,3);c.textAlign='center'}
  const te=t-(T0+P.length*PER);if(te>0){const e=ease(te/.6);c.fillStyle=`rgba(219,238,254,${(.88*e).toFixed(3)})`;c.fillRect(0,0,W,H);c.globalAlpha=e;c.fillStyle='#121212';c.font='70px '+SER;c.fillText(`${P.length} ${P.length===1?'lugar':'lugares'} juntos`,W/2,610);
    c.fillStyle='#d23a6f';c.font='800 40px '+SAN;c.fillText('y todos los que faltan ♥',W/2,680);c.fillStyle='#121212';c.font='52px '+SER;c.fillText('AMARGI',W/2,1180);c.globalAlpha=1}}
async function makeVideo(){const ov=$('vid'),vb=$('vbody');ov.classList.add('on');
  const cv=document.createElement('canvas');cv.width=720;cv.height=1280;
  if(!cv.captureStream||!window.MediaRecorder){vb.innerHTML='<p class="empty">Este navegador no puede armar videos. Probá desde Chrome o Safari actualizado.</p>';return}
  vb.innerHTML='';const info=document.createElement('p');info.className='hint';info.textContent='Armando el video... dejá la pantalla abierta.';const bar=document.createElement('div');bar.className='bar';bar.innerHTML='<i></i>';cv.className='vcanvas';vb.append(info,bar,cv);
  let P=MT?D.lug.filter(hasLL).slice(-14):D.lug.slice(-14),imgs={},BG=null;
  if(!P.length){vb.innerHTML='<p class="empty">Para el video, ubicá al menos un lugar en el mapa.</p>';return}
  if(MT){info.textContent='Preparando el mapa...';BG=await realBg(P);if(!BG){vb.innerHTML='<p class="empty">No pude cargar el mapa para el video. Probá de nuevo.</p>';return}P=P.map(p=>({...p,x:BG.pos[p.id].x/1.8,y:BG.pos[p.id].y/1.8}));info.textContent='Armando el video... dejá la pantalla abierta.'}
  await Promise.all(P.map(p=>new Promise(r=>{const u=photo(p);if(!u)return r();const im=new Image();im.crossOrigin='anonymous';im.onload=()=>{imgs[p.id]=im;r()};im.onerror=r;im.src=u})));
  try{await document.fonts.ready}catch(e){}
  const mime=['video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9','video/webm'].find(m=>{try{return MediaRecorder.isTypeSupported(m)}catch(e){return false}})||'';
  const ext=mime.includes('mp4')?'mp4':'webm';
  const ctx=cv.getContext('2d'),T0=1.6,PER=1.6,TOT=T0+P.length*PER+2.6;
  let rec;try{rec=new MediaRecorder(cv.captureStream(30),mime?{mimeType:mime,videoBitsPerSecond:5e6}:{})}catch(e){vb.innerHTML='<p class="empty">No se pudo grabar el video en este navegador.</p>';return}
  const chunks=[];rec.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};
  vframe(ctx,0,P,imgs,T0,PER,BG);rec.start(250);const st=performance.now();
  await new Promise(res=>{const f=()=>{if(!ov.classList.contains('on'))return res();const t=(performance.now()-st)/1000;vframe(ctx,Math.min(t,TOT),P,imgs,T0,PER,BG);bar.firstChild.style.width=Math.min(100,t/TOT*100)+'%';t<TOT?requestAnimationFrame(f):res()};f()});
  const stopped=new Promise(r=>rec.onstop=r);rec.stop();await stopped;
  if(!ov.classList.contains('on'))return;
  const blob=new Blob(chunks,{type:mime||'video/webm'}),url=URL.createObjectURL(blob);VBLOB={blob,ext,url};
  const file=new File([blob],`amargi-nuestro-mapa.${ext}`,{type:blob.type});const canShare=!!(navigator.canShare&&navigator.canShare({files:[file]}));VBLOB.file=file;
  vb.innerHTML=`<video class="vcanvas" src="${url}" controls playsinline loop autoplay muted></video><div class="row" style="justify-content:center;margin-top:14px">${canShare?'<button class="cta" id="vshare">Compartir</button>':''}<a class="${canShare?'ghost':'cta'}" id="vsave" href="${url}" download="amargi-nuestro-mapa.${ext}">Guardar video</a><button class="ghost" id="vagain">Armar de nuevo</button></div>`}

/* ---------- Vales y guardia ---------- */
function vales(){const me=D.role,o=otro(),on=o==='ella'?(D.nombre||'ella'):'Marcos';const forMe=D.vales.filter(v=>v.para===me),mine=D.vales.filter(v=>v.para===o);
  let h=`<div class="top" style="margin-bottom:12px"><div><small>${forMe.filter(v=>!v.usado).length} para usar cuando quieras</small><h1>Vales</h1></div></div><div class="seg"><button data-vt="me" aria-pressed="${VT==='me'}">Para mí</button><button data-vt="other" aria-pressed="${VT==='other'}">Para ${esc(on)}</button></div>`;
  if(VT==='me')h+=`<div class="list">${forMe.length?[...forMe].reverse().map(v=>`<div class="item ${v.usado?'done':''}"><span class="dot">♥</span><div>${esc(v.titulo)}<small>${esc(v.texto)}</small></div>${v.usado?'<small>Usado</small>':`<button class="ghost" data-vuse="${v.id}">Canjear</button>`}</div>`).join(''):'<p class="empty">Todavía no tenés vales.</p>'}</div>`;
  else h+=`<form class="card frm" id="fv" style="margin-top:14px"><span class="tag">Regalale un vale a ${esc(on)}</span><label>Vale por...<input name="ti" required maxlength="60" placeholder="Ej: Un mate en la cama"></label><label>Detalle<textarea name="tx" rows="2" maxlength="200"></textarea></label><button class="cta">Regalar vale</button></form><div class="list">${mine.length?[...mine].reverse().map(v=>`<div class="item ${v.usado?'done':''}"><span class="dot">♥</span><div>${esc(v.titulo)}<small>${esc(v.texto)}</small></div><small>${v.usado?'Ya lo usó':'Sin usar'}</small></div>`).join(''):''}</div>`;
  return h}
function guardia(){const n=Date.now(),M=D.role==='marcos',un=D.guard.filter(g=>new Date(g.desbloqueo)<=n),pend=D.guard.filter(g=>new Date(g.desbloqueo)>n);
  let h=`<div class="top" style="margin-bottom:12px"><div><small>${M?'Lo que le dejás de noche':'Lo que te dejé de noche'}</small><h1>Desde la guardia</h1></div></div>`;
  if(M)h+=`<form class="card frm" id="fg"><span class="tag">Mensaje nuevo</span><textarea name="tx" rows="3" maxlength="500" required placeholder="Escribile algo mientras duerme"></textarea><button class="cta">Dejárselo para las 07:00</button></form>${pend.length?`<div class="sec"><h2>Esperando</h2><small>${pend.length}</small></div><div class="list">${pend.map(g=>`<div class="item done"><div>${esc(g.texto)}<small>Se abre ${fdate(dk(new Date(g.desbloqueo)))} a las 07:00</small></div><button class="ghost" data-gdel="${g.id}">Borrar</button></div>`).join('')}</div>`:''}`;
  h+=`<div class="list">${un.length?un.map(g=>guardCard(g,`${fdate(dk(new Date(g.desbloqueo)))} · llegó mientras dormías`)).join(''):'<p class="empty">Todavía no hay mensajes nocturnos.</p>'}</div>`;
  return h}

/* ---------- Panel de Marcos ---------- */
function panel(){const L=D.avisos.filter(l=>l.para==='marcos').slice(0,10),pend=D.turnos.filter(t=>t.estado==='pendiente'),s=D.sal,k=dk(NOW()),hoyIt=D.ap[k];
  let h=`<div class="top" style="margin-bottom:12px"><div><small>Solo lo ves vos</small><h1>Panel de Marcos</h1></div></div>`;
  h+=`<div class="card news"><span class="tag">La cajita de hoy</span><p>${hoyIt?`Ya la abrió: <b>${esc(hoyIt.ti)}</b>`:`Todavía no la abrió. ${D.cajitas.length?`Le toca: <b>${esc(D.cajitas[0].tipo==='pista'?'una pista de la salida':D.cajitas[0].titulo)}</b>`:'La cola está vacía: le va a tocar un recuerdo al azar.'}`}</p></div>`;
  h+=`<div class="sec" style="margin-top:6px"><h2>Avisos</h2><small>${L.length}</small></div><div class="list">${L.length?L.map(l=>`<div class="item"><span class="dot" style="background:var(--sup);color:var(--blk)">!</span><div>${esc(l.texto)}<small>${ago(l.created_at)}</small></div></div>`).join(''):'<p class="empty">Sin avisos. Todo tranqui.</p>'}</div>`;
  if(pend.length)h+=`<div class="sec"><h2>Turnos para confirmar</h2></div><div class="list">${pend.map(t=>`<div class="ticket"><b>${esc(SV[t.servicio])}</b><span>${fdate(t.fecha)} · ${esc(t.franja)}</span><div class="row" style="margin-top:8px"><button class="cta" data-tok="${t.n}">Confirmar</button><button class="ghost" data-tprop="${t.n}">Proponer otro</button></div>${TU.prop===t.n?propList(t):''}</div>`).join('')}</div>`;
  h+=`<div class="sec"><h2>Cargar cajita</h2><small>${D.cajitas.length} en cola</small></div><form class="card frm" id="fq"><label>Tipo<select name="t">${['carta','recuerdo','vale','audio'].map(t=>`<option value="${t}">${lab[t]}</option>`).join('')}</select></label><label>Título<input name="ti" required maxlength="80"></label><label>Texto<textarea name="tx" rows="3" maxlength="500"></textarea></label><label class="filebtn ghost">Si es un audio: adjuntar archivo<input type="file" accept="audio/*" name="au" hidden></label><small id="auname" class="hint"></small><p class="hint">Si es un recuerdo, ${MT?'buscá dónde fue':'tocá el mapa para marcar el lugar'}.</p>${where('fq')}<button class="cta">Sumar a la cola</button></form>`;
  h+=`<div class="list">${D.cajitas.slice(0,10).map((c,i)=>`<div class="item"><span class="dot">${i+1}</span><div>${esc(c.tipo==='pista'?'Pista de la salida':c.titulo)}<small>${lab[c.tipo]}${c.tipo==='audio'&&!c.audio_path?' · sin archivo':''}</small></div>${c.tipo==='pista'?'':`<button class="ghost" data-qdel="${c.id}">Sacar</button>`}</div>`).join('')}${D.cajitas.length>10?`<p class="hint">y ${D.cajitas.length-10} más...</p>`:''}</div>`;
  h+=`<div class="sec"><h2>Fechas especiales</h2></div><div class="list">${D.esp.map(x=>`<div class="item"><span class="dot" style="font-size:11px">${x.md.slice(3)}/${x.md.slice(0,2)}</span><div>${esc(x.titulo)}<small>${esc(x.texto)}</small></div><button class="ghost" data-spdel="${x.id}">Borrar</button></div>`).join('')}</div><form class="card frm" id="fsp" style="margin-top:10px"><label>Fecha<input type="date" name="d" required></label><label>Título<input name="ti" required maxlength="60" placeholder="Ej: Su cumple"></label><label>Mensaje<textarea name="tx" rows="2" maxlength="400"></textarea></label><button class="cta">Agregar fecha</button></form>`;
  h+=`<div class="sec"><h2>Próxima salida</h2></div>${s?`<div class="card"><b>${esc(s.titulo)}</b><p class="hint">${s.revelada?'Ya revelada: está en el mapa.':`${s.mostradas} de ${s.pistas.length} pistas mostradas. Las pistas salen en las cajitas.`}</p>${s.revelada?'':'<button class="ghost" id="reveal">Revelar ya</button>'}</div>`:'<p class="hint">No hay ninguna en camino.</p>'}<form class="card frm" id="fsa" style="margin-top:10px"><label>Qué es (ella lo ve recién al final)<input name="ti" required maxlength="60"></label><label>Mensaje de la revelación<textarea name="tx" rows="2" maxlength="400"></textarea></label><label>Pistas, una por renglón<textarea name="cl" rows="4" maxlength="800"></textarea></label><p class="hint">${MT?'Buscá dónde es':'Tocá el mapa para marcar dónde es'}.</p>${where('fsa')}<button class="cta">${s&&!s.revelada?'Reemplazar salida':'Crear salida'}</button></form>`;
  h+=`<div class="sec"><h2>Tu grilla</h2></div><button class="ghost" data-open="turnos">Editar grilla y ver turnos →</button>`;
  return h+archList(k)}
function propList(t){const out=[];const today=dk(NOW());let d=fromK(t.fecha<today?today:t.fecha);for(let i=0;i<14&&out.length<3;i++,d=addD(d,1)){const k=dk(d);slots(k).forEach((s,j)=>{if(s[1]===1&&out.length<3&&!(k===t.fecha&&s[0]===t.franja))out.push([k,j,s[0]])})}
  return `<div class="list" style="margin-top:8px">${out.length?out.map(o=>`<button class="item" data-tpick="${t.n}~${o[0]}~${o[1]}"><div>${fdate(o[0])}<small>${esc(o[2])}</small></div><span class="tag" style="margin:0">Proponer</span></button>`).join(''):'<p class="hint">No encontré horarios libres en tu grilla.</p>'}</div>`}

/* ---------- Render y navegación ---------- */
const ic={hoy:'<path d="M4 9h16v11H4zM2 5h20v4H2zM12 5v15M12 5c-2-4-7-3-5 0M12 5c2-4 7-3 5 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
mapa:'<path d="M12 21c-5-6-7-9-7-12a7 7 0 0 1 14 0c0 3-2 6-7 12Z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="9" r="2.5" fill="currentColor"/>',
vales:'<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M14 7v10" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2"/>',
jugar:'<rect x="2.5" y="7" width="19" height="11" rx="5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 10v5M5.5 12.5h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="15.5" cy="11" r="1.3" fill="currentColor"/><circle cx="17.8" cy="14" r="1.3" fill="currentColor"/>',
guardia:'<path d="M15 3a9 9 0 1 0 6 13A7 7 0 0 1 15 3Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'};
function render(){if(!D.me)return;
  const names={hoy:D.role==='marcos'?'Panel':'Hoy',mapa:'Mapa',vales:'Vales',jugar:'Jugar',guardia:'Guardia'};
  $('view').innerHTML={hoy,mapa,vales,jugar,guardia}[tab]();
  if(MT&&tab==='mapa')mountMap();
  $('nav').innerHTML=Object.keys(names).map(k=>`<button data-tab="${k}" aria-current="${k===tab}"><svg viewBox="0 0 24 24" aria-hidden="true">${ic[k]}</svg>${names[k]}</button>`).join('')}
function sheet(html){$('sheetc').innerHTML=html+`<div class="row" style="margin-top:14px"><button class="ghost" data-close>Cerrar</button></div>`;$('sheet').classList.add('on')}
const closeSheet=()=>$('sheet').classList.remove('on');
function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>e.classList.remove('on'),2600)}
function svgPt(sv,e){const pt=sv.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const r=pt.matrixTransform(sv.getScreenCTM().inverse());return {x:Math.round(Math.max(16,Math.min(344,r.x))),y:Math.round(Math.max(52,Math.min(452,r.y)))}}
const act=fn=>async(...a)=>{try{await fn(...a)}catch(e){fail(e)}};

document.addEventListener('click',act(async e=>{
  if(!D.me)return;
  if(ADD&&e.target.closest('#msvg')){NEWP=svgPt($('msvg'),e);sheet(placeForm());return}
  const mm=e.target.closest('.mini-map');if(mm){const q=svgPt(mm.querySelector('svg'),e);MM[mm.dataset.mm]=q;mm.querySelector('.mm-mark').innerHTML=`<circle cx="${q.x}" cy="${q.y}" r="10" fill="var(--acc)" stroke="#fff" stroke-width="3"/>`;return}
  const t=e.target.closest('button,[data-pin]');if(!t)return;const d=t.dataset;
  if(t.id==='abrir'){t.disabled=true;await abrir();return}
  if(t.id==='menu'){sheet(`<span class="tag">Sesión</span><h2>${esc(quien())}</h2><p class="hint">${esc(D.me.email||'')}</p><div class="row" style="margin-top:12px"><button class="ghost" id="logout">Cerrar sesión</button></div>`);return}
  if(t.id==='logout'){await sb.auth.signOut();location.reload();return}
  if(d.tab){tab=d.tab;ADD=false;render();scrollTo(0,0);return}
  if(d.go){closeSheet();tab=d.go;render();scrollTo(0,0);return}
  if(d.arch){sheet(body(D.ap[d.arch],d.arch));return}
  if(d.pin){pinSheet(d.pin);return}
  if(d.close!==undefined){closeSheet();return}
  if(d.geopick){const [f,k]=d.geopick.split('~');await geoPick(f,GEO[f][+k]);return}
  if(t.id==='addplace'){if(MT){NEWP=null;MM.fpl=null;sheet(placeForm())}else{ADD=true;render()}return}
  if(t.id==='markmap'){closeSheet();ADD=true;render();toast('Tocá el mapa donde fue');return}
  if(t.id==='geome'){if(!navigator.geolocation){toast('Este celu no comparte la ubicación');return}navigator.geolocation.getCurrentPosition(pos=>{NEWP={lat:pos.coords.latitude,lng:pos.coords.longitude,label:'Donde estás ahora'};sheet(placeForm())},()=>toast('No pude obtener tu ubicación'),{enableHighAccuracy:true,timeout:10000});return}
  if(d.ubicar){MM['ub-'+d.ubicar]=null;sheet(`<h2>¿Dónde fue?</h2>${picker('ub-'+d.ubicar)}`);return}
  if(t.id==='addcancel'){ADD=false;if(MAPEL)MAPEL.classList.remove('adding');render();return}
  if(t.id==='mkvideo'){makeVideo();return}
  if(t.id==='vclose'){$('vid').classList.remove('on');return}
  if(t.id==='vagain'){makeVideo();return}
  if(t.id==='vshare'&&VBLOB){try{await navigator.share({files:[VBLOB.file],title:'Nuestro mapa · AMARGI'})}catch(err){}return}
  if(t.id==='yafuimos'){const s=D.sal;const r=await q(sb.from('lugares').insert({nombre:s.titulo,nota:s.texto,x:s.x??null,y:s.y??null,lat:s.lat??null,lng:s.lng??null,fecha:dk(NOW())}).select().single());await q(sb.from('salidas').update({activa:false}).eq('id',s.id));await aviso(otro(),`Sumó "${s.titulo}" al mapa`);await reload();pinSheet(r.id);toast('Sumado al mapa. ¿Le ponemos foto?');return}
  if(d.phdel){if(!d.sure){d.sure='1';t.textContent='¿Seguro? Tocá de nuevo';return}const p=D.lug.find(x=>x.id===d.phdel);await q(sb.from('lugares').delete().eq('id',d.phdel));if(p&&p.foto_path)await sb.storage.from('medios').remove([p.foto_path]);closeSheet();await reload();toast('Lugar borrado');return}
  if(d.vt){VT=d.vt;render();return}
  if(d.vuse){const v=D.vales.find(x=>x.id===d.vuse);await q(sb.from('vales').update({usado:true}).eq('id',v.id));await aviso(otro(),`${quien()} canjeó el vale: ${v.titulo}`);await reload();toast(D.role==='ella'?'Listo: le avisamos a Marcos':'Listo: le avisamos a ella');return}
  if(d.qdel){const c=D.cajitas.find(x=>x.id===d.qdel);await q(sb.from('cajitas').delete().eq('id',d.qdel));if(c&&c.audio_path)await sb.storage.from('medios').remove([c.audio_path]);await reload();return}
  if(d.spdel){await q(sb.from('especiales').delete().eq('id',d.spdel));await reload();return}
  if(d.gdel){await q(sb.from('guardia').delete().eq('id',d.gdel));await reload();return}
  if(t.id==='reveal'){await q(sb.from('salidas').update({revelada:true}).eq('id',D.sal.id));await aviso('ella','¡Se reveló la próxima salida! Mirá el mapa.');await reload();toast('Revelada');return}
  if(d.tok){const x=D.turnos.find(z=>z.n===+d.tok);await q(sb.from('turnos').update({estado:'confirmado'}).eq('n',x.n));await aviso('ella',`Marcos confirmó tu turno: ${SV[x.servicio]} · ${fdate(x.fecha)} · ${x.franja}`);await reload();toast('Turno confirmado');return}
  if(d.tprop){TU.prop=TU.prop===+d.tprop?null:+d.tprop;render();return}
  if(d.tpick){const [n,k,j]=d.tpick.split('~'),x=D.turnos.find(z=>z.n===+n),pl=slots(k)[+j][0];await q(sb.from('turnos').update({estado:'propuesto',prop_fecha:k,prop_franja:pl}).eq('n',x.n));TU.prop=null;await aviso('ella',`Marcos te propone otro horario para ${SV[x.servicio]}: ${fdate(k)} · ${pl}`);await reload();toast('Propuesta enviada');return}
}));
document.addEventListener('change',act(async e=>{const i=e.target;
  if(i.dataset&&i.dataset.phfor){const f=i.files[0];if(!f)return;toast('Subiendo foto...');const path=`fotos/${uid()}.jpg`;await upload(path,await shrink(f),'image/jpeg');const p=D.lug.find(x=>x.id===i.dataset.phfor);await q(sb.from('lugares').update({foto_path:path}).eq('id',p.id));if(p.foto_path)await sb.storage.from('medios').remove([p.foto_path]);await reload();pinSheet(p.id);toast('Foto agregada');return}
  if(i.name==='ph'&&i.closest('#fpl')){const n=$('phname');if(n)n.textContent=i.files[0]?'Foto: '+i.files[0].name:''}
  if(i.name==='au'&&i.closest('#fq')){const n=$('auname');if(n)n.textContent=i.files[0]?'Audio: '+i.files[0].name:''}}));
document.addEventListener('submit',act(async e=>{e.preventDefault();const f=e.target,fd=new FormData(f),v=k=>String(fd.get(k)||'').trim();if(f.dataset.busy)return;f.dataset.busy='1';
  try{
  if(f.id==='login'){const {error}=await sb.auth.signInWithPassword({email:v('email'),password:String(fd.get('pass')||'')});if(error){$('lerr').textContent='Mail o contraseña incorrectos.';return}await start();return}
  if(f.id==='fq'){const t=v('t'),row={tipo:t,titulo:v('ti'),texto:v('tx'),orden:Date.now()/1000};if(t==='recuerdo'){const m=MM.fq;if(!m){toast(MT?'Elegí dónde fue':'Marcá el lugar en el mapa');return}if(m.lat!=null){row.lat=m.lat;row.lng=m.lng}else{row.x=m.x;row.y=m.y}}
    const au=f.querySelector('input[name=au]').files[0];if(t==='audio'&&au){toast('Subiendo audio...');row.audio_path=await upload(`audios/${uid()}.${(au.name.split('.').pop()||'m4a').toLowerCase()}`,au,au.type||'audio/mpeg')}
    await q(sb.from('cajitas').insert(row));MM.fq=null;await reload();toast('Sumada a la cola');return}
  if(f.id==='fsp'){await q(sb.from('especiales').insert({md:v('d').slice(5),titulo:v('ti'),texto:v('tx')}));await reload();toast('Fecha guardada');return}
  if(f.id==='fsa'){const m=MM.fsa;if(!m){toast(MT?'Elegí dónde es':'Marcá en el mapa dónde es');return}const cl=v('cl').split('\n').map(x=>x.trim()).filter(Boolean);
    await q(sb.from('cajitas').delete().eq('tipo','pista').eq('usada',false));if(D.sal)await q(sb.from('salidas').update({activa:false}).eq('id',D.sal.id));
    await q(sb.from('salidas').insert({titulo:v('ti'),texto:v('tx'),x:m.x??null,y:m.y??null,lat:m.lat??null,lng:m.lng??null,pistas:cl}));
    const queue=D.cajitas.filter(c=>c.tipo!=='pista'),last=queue.length?queue[queue.length-1].orden:Date.now()/1000;
    if(cl.length)await q(sb.from('cajitas').insert(cl.map((_,i)=>{const at=1+i*3;const o=queue[at]?(queue[at-1].orden+queue[at].orden)/2:last+i+1;return {tipo:'pista',titulo:'Pista',texto:'',orden:o}})));
    MM.fsa=null;await reload();toast(cl.length?'Salida creada: las pistas van en las cajitas':'Salida creada');return}
  if(f.id==='fg'){await q(sb.from('guardia').insert({texto:v('tx'),desbloqueo:nextUnlock()}));await reload();toast('Se le abre a las 07:00');return}
  if(f.id==='fv'){await q(sb.from('vales').insert({para:otro(),titulo:v('ti'),texto:v('tx')}));await aviso(otro(),`${quien()} te regaló un vale: ${v('ti')}`);await reload();toast('Vale regalado');return}
  if(f.id==='fpl'){if(!NEWP||(NEWP.lat==null&&NEWP.x==null)){toast('Elegí dónde fue');return}const file=f.querySelector('input[type=file]').files[0];let path=null;if(file){toast('Subiendo foto...');path=await upload(`fotos/${uid()}.jpg`,await shrink(file),'image/jpeg')}
    const loc=NEWP&&NEWP.lat!=null?{lat:NEWP.lat,lng:NEWP.lng,x:null,y:null}:{x:NEWP?NEWP.x:null,y:NEWP?NEWP.y:null};
    await q(sb.from('lugares').insert({nombre:v('name'),nota:v('note'),...loc,fecha:dk(NOW()),foto_path:path}));await aviso(otro(),`${quien()} sumó un lugar al mapa: ${v('name')}`);ADD=false;closeSheet();await reload();if(MAP&&loc.lat!=null)MAP.flyTo({center:[loc.lng,loc.lat],zoom:15});toast('Lugar agregado');return}
  if(f.id==='ffood'){const n=v('f');if(n&&!D.cfg.comidas.includes(n))await setCfg('comidas',[...D.cfg.comidas,n]);P.ruleta.init($('pbody'));return}
  }finally{delete f.dataset.busy}
}));
$('sheet').addEventListener('click',e=>{if(e.target.id==='sheet')closeSheet()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSheet();if((e.key==='Enter'||e.key===' ')&&e.target.dataset&&e.target.dataset.pin){e.preventDefault();pinSheet(e.target.dataset.pin)}});

const G={hits:0,dmg:0,lost:new Set(),done:false,tool:'pina',used:new Set()};
const TX=[[0,'Dale, desquitate. Me lo merezco.'],[1,'¡Ay!'],[3,'Me lo merecía'],[5,'No en la cara... bueno, sí'],[8,'Ojo que me dejás morado'],[11,'¡Mi diente!'],[14,'Uh, sangre. Seguí igual.'],[18,'Me pongo una curita y sigo'],[22,'Veo estrellitas...'],[26,'Ya entendí, ya entendí. ¿Me perdonás?']];
const LOSE=[[11,2],[16,4],[21,1]];
const SK='#efc29c',LN='#2a1c14';
const W={
 pina:{n:'Piña',d:1,fx:['¡POW!','¡PUF!'],first:'¡Directo a la pera!',
  svg:`<g><rect x="96" y="82" width="70" height="40" rx="10" fill="#2f2f38" transform="rotate(35 96 82)"/><rect x="40" y="40" width="70" height="56" rx="22" fill="${SK}" stroke="${LN}" stroke-width="3"/><path d="M58 44v24M74 42v26M90 44v24" stroke="${LN}" stroke-width="2.5" stroke-linecap="round"/><rect x="44" y="66" width="44" height="17" rx="8.5" fill="${SK}" stroke="${LN}" stroke-width="3"/></g>`,
  from:[150,150,20],face:[[0,0,0,1,1],[-14,-6,-6,1,1],[6,2,3,1,1],[0,0,0,1,1]]},
 cachetada:{n:'Cachetada',d:1,fx:['¡PLAF!','¡ZAS!'],first:'¡Plaf! Esa la sentí en el alma',
  svg:`<g><rect x="104" y="70" width="60" height="34" rx="10" fill="#2f2f38" transform="rotate(10 104 70)"/><path d="M106 70C100 50 96 44 90 22c-2-8-12-6-11 2l5 30-6-40c-1-9-13-8-12 1l5 40-10-36c-2-8-13-6-11 3l9 38-12-24c-4-7-13-3-10 4l16 34c8 18 24 28 46 22 14-4 20-14 17-26Z" fill="${SK}" stroke="${LN}" stroke-width="3" stroke-linejoin="round"/></g>`,
  from:[230,-10,-35],face:[[0,0,0,1,1],[-30,0,-12,1,1],[8,0,4,1,1],[0,0,0,1,1]],hand:true},
 patada:{n:'Patada',d:2,fx:['¡PUM!','¡TUMBA!'],first:'¿¡Una patada en la cara!? Sos flexible',
  svg:`<g><rect x="70" y="96" width="40" height="70" rx="12" fill="#2b3550"/><path d="M30 70q0-22 24-22h34q18 0 22 18l4 30H40q-10 0-10-12Z" fill="#f4f4f6" stroke="${LN}" stroke-width="3"/><path d="M30 84h84" stroke="${LN}" stroke-width="3"/><path d="M60 52l6 14M74 52l4 14M88 54l2 12" stroke="var(--acc)" stroke-width="3" stroke-linecap="round"/></g>`,
  from:[40,320,-10],face:[[0,0,0,1,1],[0,-36,-4,1,1],[0,8,2,1,1],[0,0,0,1,1]]},
 sarten:{n:'Sartén',d:2,fx:['¡DOOONG!','¡GOONG!'],first:'¿¡La sartén!? ¡Esa es para los huevos!',
  svg:`<g><rect x="104" y="66" width="80" height="16" rx="8" fill="#5a3a24" stroke="${LN}" stroke-width="3" transform="rotate(-20 104 66)"/><circle cx="62" cy="86" r="50" fill="#2b2b30" stroke="${LN}" stroke-width="3"/><circle cx="62" cy="86" r="38" fill="#3c3c44"/><path d="M40 66q14-12 32-8" stroke="#8a8a96" stroke-width="4" fill="none" stroke-linecap="round"/></g>`,
  from:[-60,-200,-70],face:[[0,0,0,1,1],[0,12,0,1.18,.78],[0,-4,0,.94,1.08],[0,0,0,1,1]]},
 bate:{n:'Bate',d:3,fx:['¡PAAAM!','¡HOME RUN!'],first:'¿¡El bate!? Bueno, me lo gané',
  svg:`<g><path d="M8 140 22 154 150 30q12-14-2-26-14-10-26 4Z" fill="#c8945a" stroke="${LN}" stroke-width="3" stroke-linejoin="round"/><path d="M4 136l20 20M14 128l26 26" stroke="${LN}" stroke-width="3"/><path d="M120 22q14-6 18 8" stroke="#e8c08a" stroke-width="4" fill="none" stroke-linecap="round"/></g>`,
  from:[-260,40,-110],face:[[0,0,0,1,1],[60,0,24,1,1],[-16,0,-6,1,1],[0,0,0,1,1]]}};
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const tg=(id,on)=>$(id).classList.toggle('hide',!on);
function teeth(){$('teeth').innerHTML=[0,1,2,3,4,5].map(i=>G.lost.has(i)?'':`<rect x="${118+i*10.8}" y="259" width="10.4" height="12" rx="2" fill="#fbf7f0" stroke="${LN}" stroke-width="1.2"/>`).join('')}
function tools(){$('tools').innerHTML=Object.entries(W).map(([k,w])=>`<button data-w="${k}" aria-pressed="${k===G.tool}"><svg viewBox="0 0 170 170" aria-hidden="true">${w.svg}</svg>${w.n}</button>`).join('')}
function gdraw(){const h=G.dmg;$('gcount').textContent=G.hits;
  let t=TX[0][1];for(const [n,x] of TX)if(h>=n)t=x;
  if(!G.done&&!G.hold)$('gbub').textContent=t;
  tg('chichon',h>=4);tg('ojo',h>=7);tg('sangre',h>=14);tg('sangre2',h>=20);tg('curita',h>=18);
  tg('stars',h>=22);tg('xeyes',h>=22);tg('eyes',h<22);tg('flag',h>=26&&!G.done);tg('heart',G.done);
  if(h>=26&&!G.done&&!$('perdono'))$('gend').innerHTML='<button class="cta" id="perdono">Te perdono</button><button class="ghost" id="seguir">Una más</button>';
  teeth()}
function greset(){Object.assign(G,{hits:0,dmg:0,done:false,hold:false});G.lost.clear();G.used.clear();$('marks').innerHTML='';$('gend').innerHTML='<small style="color:var(--soft);align-self:center;text-align:center">'+statLine()+'</small>';tools();gdraw()}
function fly(i){const r=$('teeth').getBoundingClientRect(),el=document.createElement('div');el.className='tooth';
  el.style.left=(r.left+r.width*(0.1+i*0.15))+'px';el.style.top=(r.top+4)+'px';el.style.setProperty('--dx',(Math.random()*160-80)+'px');
  document.body.appendChild(el);setTimeout(()=>el.remove(),1300)}
function impact(w,e,q){
  G.hits++;const prev=G.dmg;G.dmg+=w.d;punchStat(G.tool);sfx(G.tool);
  if(q){const mk=$('marks');
    mk.insertAdjacentHTML('beforeend',w.hand?`<g transform="translate(${q.x.toFixed(0)} ${q.y.toFixed(0)}) rotate(-15)" fill="#e5536b" opacity=".28"><ellipse cx="0" cy="8" rx="16" ry="13"/><ellipse cx="-14" cy="-12" rx="4.5" ry="13"/><ellipse cx="-4" cy="-16" rx="4.5" ry="14"/><ellipse cx="6" cy="-15" rx="4.5" ry="13"/><ellipse cx="15" cy="-10" rx="4" ry="11"/></g>`:`<ellipse cx="${q.x.toFixed(0)}" cy="${q.y.toFixed(0)}" rx="${14+w.d*3}" ry="${11+w.d*2}" fill="#e5536b" opacity=".2"/>`);
    if(mk.children.length>14)mk.firstElementChild.remove()}
  for(const [th,i] of LOSE)if(prev<th&&G.dmg>=th){G.lost.add(i);fly(i)}
  const p=document.createElement('div');p.className='pow';p.textContent=w.fx[G.hits%2];p.style.left=e.clientX+'px';p.style.top=(e.clientY-20)+'px';if(w.d>1)p.style.fontSize=(30+w.d*6)+'px';document.body.appendChild(p);setTimeout(()=>p.remove(),650);
  if(!RM){const f=$('face');f.animate(W[G.tool].face.map(([x,y,r,sx,sy])=>({transform:`translate(${x}px,${y}px) rotate(${r}deg) scale(${sx},${sy})`})),{duration:280+w.d*90,easing:'ease-out'})}
  try{navigator.vibrate&&navigator.vibrate(18*w.d)}catch(err){}
  if(!G.used.has(G.tool)&&G.dmg<26){G.used.add(G.tool);$('gbub').textContent=w.first;G.hold=true;clearTimeout(G.ht);G.ht=setTimeout(()=>{G.hold=false},1400)}
  gdraw()}
$('face').addEventListener('pointerdown',e=>{
  if(G.done)return;const w=W[G.tool];
  const sv=$('fsvg'),pt=sv.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const m=sv.getScreenCTM();let q=null;
  if(m){const r=pt.matrixTransform(m.inverse());if(((r.x-150)/88)**2+((r.y-186)/128)**2<1)q=r}
  const el=document.createElement('div');el.className='weapon';el.innerHTML=`<svg viewBox="0 0 170 170">${w.svg}</svg>`;
  el.style.left=e.clientX+'px';el.style.top=e.clientY+'px';document.body.appendChild(el);
  const [fx,fy,fr]=w.from,dur=RM?120:300+w.d*60;
  el.animate([{transform:`translate(${fx}px,${fy}px) rotate(${fr}deg)`,opacity:.2},{transform:`translate(${fx*.35}px,${fy*.35}px) rotate(${fr*.35}deg)`,opacity:1,offset:.3},{transform:'translate(0,0) rotate(0)',offset:.5},{transform:`translate(${fx*.25}px,${fy*.25}px) rotate(${fr*.2}deg)`,opacity:1,offset:.75},{transform:`translate(${fx}px,${fy}px) rotate(${fr}deg)`,opacity:0}],{duration:dur,easing:'ease-in-out'});
  setTimeout(()=>el.remove(),dur+20);
  setTimeout(()=>impact(w,e,q),dur*.5)});
document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.w){G.tool=t.dataset.w;tools();return}
  if(t.id==='enojo'){greset();$('game').classList.add('on')}
  if(t.id==='gclose'){$('game').classList.remove('on');render()}
  if(t.id==='seguir'){G.dmg=26;$('gbub').textContent='¿Todavía más? Dale, me lo banco.'}
  if(t.id==='perdono'){G.done=true;G.lost.clear();$('marks').innerHTML='';G.dmg=0;gdraw();$('gcount').textContent='♥';
    $('gbub').textContent='Gracias. Te amo, aunque pegues fuerte.';$('gend').innerHTML='<button class="cta" id="gclose">Volver a la app</button>'}
});
const FACE=(ex='')=>{const L='#2a1c14',S='#efc29c',H='#33231a';
 const lid=`<path d="M38 76Q47 64 56 76Q47 72 38 76ZM64 76Q73 64 82 76Q73 72 64 76Z" fill="#e7b48e"/>`;
 const eyes=ex==='x'?`<path d="M41 69l12 12M53 69l-12 12M67 69l12 12M79 69l-12 12" stroke="${L}" stroke-width="3.5" stroke-linecap="round"/>`
  :ex==='love'?`<path d="M47 82c-6-4-9-7-9-10a4.5 4.5 0 0 1 9-2 4.5 4.5 0 0 1 9 2c0 3-3 6-9 10ZM73 82c-6-4-9-7-9-10a4.5 4.5 0 0 1 9-2 4.5 4.5 0 0 1 9 2c0 3-3 6-9 10Z" fill="#d23a6f"/>`
  :`<ellipse cx="47" cy="76" rx="8" ry="5.5" fill="#fff" stroke="${L}" stroke-width="1.4"/><ellipse cx="73" cy="76" rx="8" ry="5.5" fill="#fff" stroke="${L}" stroke-width="1.4"/><circle cx="47.5" cy="77.5" r="3.6" fill="#5b3a22"/><circle cx="72.5" cy="77.5" r="3.6" fill="#5b3a22"/>${lid}<path d="M39 76Q47 72 55 76M65 76Q73 72 81 76" stroke="${L}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
 const soft=ex==='love'||ex==='blush';
 const mouth=soft?`<path d="M46 108Q60 120 74 108" stroke="${L}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`:ex==='x'?`<ellipse cx="60" cy="112" rx="8" ry="6" fill="#5e1a28" stroke="${L}" stroke-width="2"/>`:`<path d="M46 106Q60 118 74 106Q60 110 46 106Z" fill="#5e1a28" stroke="${L}" stroke-width="1.8"/>`;
 return `<svg viewBox="0 0 120 150" aria-hidden="true"><ellipse cx="23" cy="82" rx="9" ry="13" fill="${S}" stroke="${L}" stroke-width="2"/><ellipse cx="97" cy="82" rx="9" ry="13" fill="${S}" stroke="${L}" stroke-width="2"/><ellipse cx="60" cy="80" rx="38" ry="56" fill="${S}" stroke="${L}" stroke-width="2.2"/><path d="M30 104Q34 130 60 136Q86 130 90 104Q84 126 60 129Q36 126 30 104Z" fill="${H}" opacity=".22"/><path d="M23 72C18 44 26 26 44 21C50 15 58 17 62 15C68 12 78 17 82 20C98 23 106 42 98 72C94 58 90 50 82 46C78 52 70 50 66 44C60 51 52 50 48 44C42 50 36 48 34 45C28 52 25 60 23 72Z" fill="${H}"/><ellipse cx="42" cy="96" rx="9" ry="6" fill="#ef9a95" opacity="${soft?.75:.25}"/><ellipse cx="78" cy="96" rx="9" ry="6" fill="#ef9a95" opacity="${soft?.75:.25}"/><path d="M37 65Q46 61 55 64M65 64Q74 61 83 65" stroke="${H}" stroke-width="4.5" stroke-linecap="round" fill="none"/>${eyes}<path d="M60 77Q56 91 54 97Q57 102 61 101Q66 102 67 97" stroke="${L}" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M50 103Q60 99 70 103" stroke="${H}" stroke-width="3" opacity=".35" fill="none"/>${mouth}</svg>`};
const GAMES=[['enojo','¿Te enojaste conmigo?','Desquitate a las piñas','x'],['aplasta','Aplastá a Marcos','Antes de que ponga una excusa',''],['ruleta','¿Qué comemos?','La ruleta que nunca falla',''],['termo','¿Cómo estás hoy?','Termómetro de humor',''],['turnos','Turnos con Marcos','Sacá turno para mimos','blush']];
const ym=()=>dk(NOW()).slice(0,7);
function statLine(){const m=(D.cfg.golpes||{})[ym()];if(!m||!m.total)return 'Elegí con qué y tocá la cara';const fav=Object.entries(m.tools).sort((a,b)=>b[1]-a[1])[0][0];return `Este mes me pegaste ${m.total} ${m.total===1?'vez':'veces'} · favorita: ${W[fav].n}`}
function punchStat(k){const g=D.cfg.golpes||(D.cfg.golpes={});const m=g[ym()]||(g[ym()]={total:0,tools:{}});m.total++;m.tools[k]=(m.tools[k]||0)+1;clearTimeout(punchStat.h);punchStat.h=setTimeout(()=>setCfg('golpes',D.cfg.golpes),1200)}
function jugar(){const m=(D.cfg.golpes||{})[ym()];return `<div class="top" style="margin-bottom:12px"><div><small>Para reírte un rato</small><h1>Jugar</h1></div></div><div class="ggrid">${GAMES.map(([k,t,s,ex],i)=>`<button class="gcard${i===0?' big':''}" ${k==='enojo'?'id="enojo"':`data-open="${k}"`}><span class="gface">${FACE(ex)}</span><span><b>${t}</b><small>${i===0&&m&&m.total?`Este mes: ${m.total} golpes`:s}</small></span></button>`).join('')}</div>`}
const P={};let CURP=null;
let AC=null,NB=null;
function blip(hi){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();[0,.09].forEach((d,k)=>{const o=AC.createOscillator(),g=AC.createGain(),t0=AC.currentTime+d;o.type='sine';o.frequency.value=(k?880:660)*(hi||1);g.gain.setValueAtTime(.0001,t0);g.gain.exponentialRampToValueAtTime(.2,t0+.02);g.gain.exponentialRampToValueAtTime(.0001,t0+.18);o.connect(g).connect(AC.destination);o.start(t0);o.stop(t0+.2)})}catch(e){}}
function sfx(k){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();const t=AC.currentTime;
  if(!NB){NB=AC.createBuffer(1,AC.sampleRate*.5,AC.sampleRate);const d=NB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
  const noise=(dur,type,f,vol)=>{const s=AC.createBufferSource();s.buffer=NB;const fl=AC.createBiquadFilter();fl.type=type;fl.frequency.value=f;const g=AC.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(fl).connect(g).connect(AC.destination);s.start(t);s.stop(t+dur)};
  const tone=(f0,f1,dur,vol,type)=>{const o=AC.createOscillator(),g=AC.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g).connect(AC.destination);o.start(t);o.stop(t+dur)};
  if(k==='pina'){noise(.12,'lowpass',900,.7);tone(140,50,.18,.5)}
  if(k==='cachetada'){noise(.09,'highpass',1800,.8)}
  if(k==='patada'){tone(110,40,.25,.7);noise(.15,'lowpass',500,.5)}
  if(k==='sarten'){[523,784,1180,1560].forEach((f,i)=>tone(f,f*.98,1.3-i*.2,.2/(i+1),'triangle'));noise(.05,'highpass',3000,.3)}
  if(k==='bate'){noise(.06,'bandpass',2500,.9);tone(180,60,.22,.55)}
}catch(e){}}
function openP(k){stopAll();CURP=k;$('ptitle').textContent=GAMES.find(g=>g[0]===k)[1];$('panel').classList.add('on');$('panel').scrollTop=0;P[k].init($('pbody'))}
function stopAll(){clearInterval(WH.iv);clearTimeout(WH.to);WH.on=false}

/* Aplastá a Marcos */
const EXC=['Estaba cansado','No vi el mensaje','Se me pasó','Pensé que era mañana','Fue sin querer','Estaba de guardia','Ya iba a hacerlo','Sin batería'];
const WH={on:false,score:0,t:30,iv:0,to:0,best:0};

P.aplasta={init(b){b.innerHTML=`<div class="wbar"><div><small>Puntos</small><b id="wsc">0</b></div><div><small>Tiempo</small><b id="wt">30</b></div><div><small>Récord</small><b id="wb">${WH.best}</b></div></div><div class="holes">${Array.from({length:9},()=>`<div class="hole"><div class="mole">${FACE('')}</div><span class="exc"></span></div>`).join('')}</div><div class="row" style="justify-content:center;margin-top:16px"><button class="cta" id="wgo">Empezar</button></div><p class="note">Tocá a Marcos antes de que se esconda. Cada vez sale más rápido.</p>`}};
function wPop(){if(!WH.on)return;const free=[...document.querySelectorAll('.hole')].filter(h=>!h.classList.contains('up'));const h=free[Math.floor(Math.random()*free.length)];
  if(h){h.classList.remove('hit');h.classList.add('up');h.querySelector('.mole').innerHTML=FACE('');h.querySelector('.exc').textContent=EXC[Math.floor(Math.random()*EXC.length)];h._t=setTimeout(()=>h.classList.remove('up'),Math.max(560,1150-WH.score*25))}
  WH.to=setTimeout(wPop,Math.max(380,820-WH.score*16))}
function wStart(){stopAll();WH.on=true;WH.score=0;WH.t=30;$('wsc').textContent=0;$('wt').textContent=30;$('wgo').disabled=true;$('wgo').textContent='¡Dale!';wPop();
  WH.iv=setInterval(()=>{WH.t--;$('wt').textContent=WH.t;if(WH.t<=0)wEnd()},1000)}
function wEnd(){WH.on=false;clearInterval(WH.iv);clearTimeout(WH.to);document.querySelectorAll('.hole').forEach(h=>h.classList.remove('up'));
  const rec=WH.score>WH.best;if(rec){WH.best=WH.score;setCfg('record_aplasta',WH.best);}
  $('wb').textContent=WH.best;$('wgo').disabled=false;$('wgo').textContent='Otra vez';toast((rec?'¡Récord! ':'')+WH.score+' Marcos aplastados')}
document.addEventListener('pointerdown',e=>{const h=e.target.closest('.hole.up');if(!h||!WH.on||h.classList.contains('hit'))return;
  h.classList.add('hit');clearTimeout(h._t);WH.score++;$('wsc').textContent=WH.score;h.querySelector('.mole').innerHTML=FACE('x');h.querySelector('.exc').textContent='¡Ay!';blip(.6);
  setTimeout(()=>h.classList.remove('up'),240)});

/* Termómetro */
const LV=[['Todo bien','#8cc2ec','Sigo como si nada, pero atento.'],['Medio cansada','#b9d6ef','Te cebo mates y no pregunto nada.'],['Irritable','#f6a5c0','Traigo algo dulce y bajo el volumen.'],['Enojada','#e0457b','Te pido perdón y te habilito las piñas.'],['No me hables','#c8102e','Dejo un helado en la puerta y me voy despacito.']];
const TM={lv:0};
P.termo={init(b){b.innerHTML=`<div class="termo"><svg viewBox="0 0 80 300" id="tsvg" aria-hidden="true"></svg><div class="tlv">${LV.map((l,i)=>`<button data-lv="${i}">${l[0]}</button>`).reverse().join('')}</div></div><div class="card" style="margin-top:16px"><span class="tag">Lo que hace Marcos</span><p class="hand" id="tdo" style="margin:4px 0 14px"></p><button class="cta" id="tsend">Avisarle a Marcos</button></div>`;tdraw()}};
function tdraw(){const l=LV[TM.lv],h=34+TM.lv*48;$('tsvg').innerHTML=`<rect x="28" y="12" width="24" height="240" rx="12" fill="var(--card)" stroke="var(--ink)" stroke-width="2.5"/><rect x="34" y="${248-h}" width="12" height="${h+8}" rx="6" fill="${l[1]}"/><circle cx="40" cy="264" r="24" fill="${l[1]}" stroke="var(--ink)" stroke-width="2.5"/>`+[0,1,2,3,4].map(i=>`<path d="M52 ${214-i*48}h10" stroke="var(--ink)" stroke-width="2"/>`).join('');
  $('tdo').textContent=l[2];document.querySelectorAll('[data-lv]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.lv===TM.lv))}

/* Ruleta */
const RU={rot:0,spinning:false,edit:false};
function wheel(){const F=D.cfg.comidas,n=F.length,a=2*Math.PI/n,cols=['var(--acc)','var(--sup)','#8cc2ec','#121212','#f6a5c0','#ffffff'];
  return F.map((f,i)=>{const a0=i*a-Math.PI/2,a1=a0+a,p=x=>x.toFixed(1),deg=(a0+a/2)*180/Math.PI,col=cols[i%cols.length],ink=(col==='var(--acc)'||col==='#121212')?'#fff':'#121212';
    return `<path d="M0 0L${p(100*Math.cos(a0))} ${p(100*Math.sin(a0))}A100 100 0 ${a>Math.PI?1:0} 1 ${p(100*Math.cos(a1))} ${p(100*Math.sin(a1))}Z" fill="${col}" stroke="#121212" stroke-width="1.5" opacity="${D.cfg.sin_ganas.includes(f)?.3:1}"/><text transform="rotate(${p(deg)}) translate(60 0)" text-anchor="middle" dominant-baseline="middle" font-size="${f.length>10?9:11}" font-weight="800" font-family="Nunito" fill="${ink}">${esc(f)}</text>`}).join('')+'<circle r="15" fill="#fff" stroke="#121212" stroke-width="2.5"/>'}
const chips=()=>D.cfg.comidas.map((f,i)=>`<button class="chip${D.cfg.sin_ganas.includes(f)?' off':''}" data-food="${i}">${esc(f)}${RU.edit?' ✕':''}</button>`).join('');
P.ruleta={init(b){b.innerHTML=`<div class="wheelbox"><div class="pointer"></div><svg viewBox="-104 -104 208 208" id="wheel" style="transform:rotate(${RU.rot}deg)">${wheel()}</svg></div><div class="row" style="justify-content:center;margin:16px 0 6px"><button class="cta" id="rgo">Girar</button></div><p class="hand" id="rres" style="text-align:center;min-height:34px;margin:0"></p><div class="sec"><h2>${RU.edit?'Opciones':'Hoy no tengo ganas de...'}</h2><button class="ghost" id="redit" style="min-height:40px;padding:6px 14px">${RU.edit?'Listo':'Editar'}</button></div><div class="chips" id="rchips">${chips()}</div>${RU.edit?'<form id="ffood" class="row" style="margin-top:12px"><input name="f" maxlength="18" placeholder="Nueva opción" required style="flex:1"><button class="cta">Agregar</button></form><p class="note">Tocá una opción para sacarla.</p>':'<p class="note">Tocá lo que no querés. Si la ruleta cae ahí, se "traba" y gira de nuevo.</p>'}`}};
function spinTo(i,dur,cb){const seg=360/D.cfg.comidas.length,target=(360-(i*seg+seg/2))%360,cur=((RU.rot%360)+360)%360;
  RU.rot+=(dur>2000?1800:360)+((target-cur+360)%360);const w=$('wheel');w.style.transition=`transform ${dur}ms cubic-bezier(.15,.8,.2,1)`;w.style.transform=`rotate(${RU.rot}deg)`;setTimeout(cb,dur+60)}
function rSpin(){if(RU.spinning)return;const F=D.cfg.comidas;let ok=F.map((_,i)=>i).filter(i=>!D.cfg.sin_ganas.includes(F[i]));if(!ok.length){setCfg('sin_ganas',[]);P.ruleta.init($('pbody'));ok=F.map((_,i)=>i)}
  RU.spinning=true;$('rres').textContent='';const i=Math.floor(Math.random()*F.length);
  spinTo(i,RM?60:3200,()=>{if(D.cfg.sin_ganas.includes(F[i])){$('rres').textContent=F[i]+'... no, no. Se trabó. Va de nuevo.';const j=ok[Math.floor(Math.random()*ok.length)];setTimeout(()=>spinTo(j,RM?60:1700,()=>rDone(j)),1000)}else rDone(i)})}
function rDone(i){RU.spinning=false;blip(1.2);const f=D.cfg.comidas[i];$('rres').textContent=/marcos/i.test(f)?'Hoy cocina Marcos. Me pongo el delantal.':'Hoy toca: '+f+'. No se discute más.'}

/* Turnos */
const SV=['Mimos','Masajes','Escucharte sin dar consejos','Cebar mates','Abrazo largo','Rascar la espalda'];
const GT={D:['Día','12 diurno · 07 a 19'],N:['Noche','Guardia · 19 a 07'],F:['Franco','Libre todo el día']};
const DOWM=['lun','mar','mié','jue','vie','sáb','dom'];
const TU={sv:null,date:null,edit:false,m:0,prop:null};
function slots(k){const t=D.grid[k],prev=D.grid[dk(addD(fromK(k),-1))],next=D.grid[dk(addD(fromK(k),1))];
  if(!t)return [['Todavía no hay grilla para este día','Marcos tiene que cargarla.']];
  if(t==='F')return [prev==='N'?['Mañana','Duerme: salió de la guardia a las 07:00. Ni lo intentes.']:['Mañana, desayuno juntos',1],['Tarde',1],next==='D'?['Noche, hasta las 23 (al otro día entra a las 07:00)',1]:['Noche, sin horario',1]];
  if(t==='D')return [['07:00 a 19:00','Está trabajando. Mensajitos sí.'],['20:00, apenas llega',1],next==='D'?['22:30','Ya está durmiendo: mañana entra a las 07:00.']:['22:30',1]];
  return [prev==='N'?['Mañana','Duerme: salió de la guardia a las 07:00.']:['Mañana',1],['15:00 a 18:00, antes de la guardia',1],['19:00 a 07:00','Está de guardia. Se lo pasa por WhatsApp.']]}
P.turnos={init(){TU.sv=null;TU.date=null;TU.edit=D.role==='marcos';TU.m=0;tuDraw()}};
function cal(){const base=NOW(),first=new Date(base.getFullYear(),base.getMonth()+TU.m,1),days=new Date(first.getFullYear(),first.getMonth()+1,0).getDate(),lead=(first.getDay()+6)%7,today=dk(base);
  let h=`<div class="calhead"><button class="mini" data-mo="-1" ${TU.m<=0?'disabled':''} aria-label="Mes anterior">‹</button><b>${MESL[first.getMonth()]} ${first.getFullYear()}</b><button class="mini" data-mo="1" ${TU.m>=2?'disabled':''} aria-label="Mes siguiente">›</button></div><div class="cal">${DOWM.map(x=>`<span class="cdow">${x}</span>`).join('')}${'<span></span>'.repeat(lead)}`;
  for(let d=1;d<=days;d++){const k=dk(new Date(first.getFullYear(),first.getMonth(),d)),t=D.grid[k],past=k<today&&!TU.edit,res=D.turnos.some(x=>x.fecha===k);
    h+=`<button class="cday ${t?'t'+t:''}${past?' past':''}${TU.date===k?' sel':''}" data-cd="${k}" ${past?'disabled':''} aria-label="${fdate(k)}${t?', '+GT[t][0]:''}"><b>${d}</b><small>${t?GT[t][0]:'·'}</small>${res?'<i>♥</i>':''}</button>`}
  return h+'</div>'}
const stTx={pendiente:'Esperando que Marcos confirme',confirmado:'Confirmado ✓',propuesto:'Marcos propone otro horario'};
function tickets(){return D.turnos.length?D.turnos.map(t=>`<div class="ticket"><small>Turno N° ${String(t.n).padStart(6,'0')} · ${stTx[t.estado]}</small><b>${esc(SV[t.servicio])}</b><span>${fdate(t.fecha)} · ${esc(t.franja)}</span>${t.estado==='propuesto'?`<p class="hand" style="margin:4px 0">Propone: ${fdate(t.prop_fecha)} · ${esc(t.prop_franja)}</p>${D.role==='ella'?`<button class="cta" data-tacc="${t.n}">Aceptar</button>`:''}`:''}<small>Presentarse con: ganas. No hace falta DNI.</small></div>`).join(''):'<p class="empty">Todavía no hay turnos.</p>'}
function tuDraw(){const d=TU.date,M=D.role==='marcos';let h='';
  if(!M)h+=`<div class="sec" style="margin-top:0"><h2>¿Qué necesitás?</h2></div><div class="chips">${SV.map((s,i)=>`<button class="chip${TU.sv===i?' sel':''}" data-sv="${i}">${s}</button>`).join('')}</div>`;
  h+=`<div class="sec"${M?' style="margin-top:0"':''}><h2>${M?'Tu grilla':'Grilla de Marcos'}</h2>${M?`<button class="ghost" id="gedit" style="min-height:40px;padding:6px 14px">${TU.edit?'Ver turnos':'Editar'}</button>`:''}</div>`;
  h+=TU.edit?`<p class="note" style="text-align:left;margin:0 0 10px">Tocá cada día para cambiarlo: Día → Noche → Franco → vacío. Ella lo ve al instante.</p>`:`<div class="legend"><span class="tD">Día</span><span class="tN">Noche</span><span class="tF">Franco</span></div>`;
  h+=cal();
  if(d&&!TU.edit&&!M){const t=D.grid[d];h+=`<div class="sec"><h2>${fdate(d)}</h2><small>${t?GT[t][1]:''}</small></div>`;
    if(t==='F')h+=`<p class="hand" style="margin:0 0 8px">Franco: el mejor día para pedir turno.</p>`;
    h+=`<div class="list">${slots(d).map((s,i)=>s[1]===1?`<button class="item" data-sl="${i}"><div>${s[0]}<small>Disponible</small></div><span class="tag" style="margin:0">Pedir</span></button>`:`<div class="item done"><div>${s[0]}<small>${s[1]}</small></div></div>`).join('')}</div>`}
  else if(!TU.edit&&!M)h+=`<p class="note" style="text-align:left">Elegí un día para ver cuándo está libre.</p>`;
  h+=`<div class="sec"><h2>${M?'Turnos que te pidió':'Mis turnos'}</h2><small>${D.turnos.length}</small></div><div class="list">${tickets()}</div>`;
  $('pbody').innerHTML=h}

document.addEventListener('click',act(async e=>{const t=e.target.closest('button');if(!t||!D.me)return;const d=t.dataset;
  if(d.open){openP(d.open);return}
  if(d.pclose!==undefined){stopAll();CURP=null;$('panel').classList.remove('on');render();return}
  if(t.id==='wgo'){wStart();return}
  if(t.id==='rgo'){rSpin();return}
  if(t.id==='redit'){RU.edit=!RU.edit;P.ruleta.init($('pbody'));return}
  if(d.food){const f=D.cfg.comidas[+d.food];if(RU.edit){if(D.cfg.comidas.length<=2){toast('Dejá al menos dos opciones');return}await setCfg('comidas',D.cfg.comidas.filter((_,i)=>i!==+d.food));await setCfg('sin_ganas',D.cfg.sin_ganas.filter(x=>x!==f))}else await setCfg('sin_ganas',D.cfg.sin_ganas.includes(f)?D.cfg.sin_ganas.filter(x=>x!==f):[...D.cfg.sin_ganas,f]);$('rchips').innerHTML=chips();$('wheel').innerHTML=wheel();return}
  if(d.lv){TM.lv=+d.lv;tdraw();await setCfg('humor',TM.lv);return}
  if(t.id==='tsend'){await aviso('marcos',`Su humor hoy: ${LV[TM.lv][0]}. ${LV[TM.lv][2]}`);toast('Listo: Marcos ya está avisado');return}
  if(d.sv){TU.sv=+d.sv;tuDraw();return}
  if(d.mo){TU.m+=+d.mo;TU.date=null;tuDraw();return}
  if(t.id==='gedit'){TU.edit=!TU.edit;tuDraw();return}
  if(d.cd){const k=d.cd;if(TU.edit){const c=['D','N','F',undefined],i=c.indexOf(D.grid[k]),v=c[(i+1)%4];if(v){D.grid[k]=v;tuDraw();await q(sb.from('grilla').upsert({fecha:k,tipo:v}))}else{delete D.grid[k];tuDraw();await q(sb.from('grilla').delete().eq('fecha',k))}}else{TU.date=TU.date===k?null:k;tuDraw()}return}
  if(d.sl){if(TU.sv===null){toast('Primero elegí qué necesitás');$('panel').scrollTop=0;return}
    const lb=slots(TU.date)[+d.sl][0],sv=TU.sv,fe=TU.date;await q(sb.from('turnos').insert({servicio:sv,fecha:fe,franja:lb}));await aviso('marcos',`Te pidió turno: ${SV[sv]} · ${fdate(fe)} · ${lb}`);
    TU.sv=null;TU.date=null;await reload();tuDraw();toast('Turno pedido: Marcos tiene que confirmarlo');$('panel').scrollTop=9999;return}
  if(d.tacc){const x=D.turnos.find(z=>z.n===+d.tacc);await q(sb.from('turnos').update({fecha:x.prop_fecha,franja:x.prop_franja,estado:'confirmado'}).eq('n',x.n));await aviso('marcos',`Aceptó el nuevo horario: ${SV[x.servicio]} · ${fdate(x.prop_fecha)} · ${x.prop_franja}`);await reload();tuDraw();toast('Turno confirmado');return}
}));

/* ---------- Arranque ---------- */
let RT=null;
function realtime(){if(RT)return;RT=sb.channel('amargi').on('postgres_changes',{event:'*',schema:'public'},()=>{clearTimeout(realtime.h);realtime.h=setTimeout(async()=>{const a=document.activeElement;const typing=a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName);try{await loadAll()}catch(e){return}if(!typing&&!$('sheet').classList.contains('on'))render();if(CURP==='turnos'&&$('panel').classList.contains('on'))tuDraw()},500)}).subscribe()}
function hideLoader(){const L=$('loader');L.classList.add('out')}
async function start(){
  const {data:{session}}=await sb.auth.getSession();
  if(!session){$('loginv').classList.add('on');hideLoader();return}
  D.me=session.user;
  const prof=await sb.from('perfiles').select('rol,nombre').eq('id',D.me.id).maybeSingle();
  if(prof.error||!prof.data){$('loginv').classList.add('on');$('lerr').textContent='Este usuario todavía no tiene perfil en AMARGI. Revisá el paso 4 del README.';D.me=null;hideLoader();return}
  D.role=prof.data.rol;D.nombre=prof.data.nombre||'';
  $('loginv').classList.remove('on');
  try{await loadAll()}catch(e){fail(e,'No pude cargar los datos')}
  TM.lv=+D.cfg.humor||0;WH.best=+D.cfg.record_aplasta||0;
  render();realtime();
  setTimeout(hideLoader,Math.max(0,2600-(performance.now()-T_START)))}
const T_START=performance.now();
$('loader').addEventListener('click',()=>{if(D.me||$('loginv').classList.contains('on'))hideLoader()});
if(!configurado){$('lerr').textContent='Falta configurar Supabase (archivo .env). Ver README.';$('loginv').classList.add('on');hideLoader()}
else start();
