const KEY='cidi-v2';
const ROLES={patient:'Paciente',reception:'Recepción',technician:'Técnico',doctor:'Médico',admin:'Administración',superadmin:'Superadmin'};
const MFA=['doctor','admin','superadmin']; // segundo factor (demo: 123456)
const MENU={
 patient:[['turnos','Mis turnos'],['estudios','Mis estudios']],
 reception:[['pacientes','Pacientes'],['turnos','Turnos'],['cobertura','Cobertura'],['prioridad','Prioridad'],['equipos','Equipos']],
 technician:[['operaciones','Operaciones'],['equipos','Equipos']],
 doctor:[['pendientes','Pendientes'],['firma','Para firmar'],['solicitados','Mis solicitados'],['historia','Historia clínica'],['prioridad','Prioridad']],
 admin:[['facturacion','Facturación'],['stats','Estadísticas'],['equipos','Equipos'],['avisos','Aviso 10 años']],
 superadmin:[['usuarios','Usuarios'],['auditoria','Auditoría']]
};
const SEDES=['Pinamar','Villa Gesell','Madariaga'];
const SLOTS=[];for(let h=8;h<18;h++){if(h===12||h===13)continue;SLOTS.push(String(h).padStart(2,'0')+':00',String(h).padStart(2,'0')+':30')} // mañana 08-12, tarde 14-18
const ESTUDIOS={'Resonancia de rodilla':'RM','Tomografía de tórax':'TC','Radiografía de tórax':'RX','Ecografía abdominal':'ECO'};
const PRIO=['URGENTE','ALTA','NORMAL'];
const EST_EQ=['Disponible','Mantenimiento','Fuera de servicio'];
const mk=(id,sede)=>({id,sede,tipo:id.split('-')[0],estado:'Disponible',motivo:''});
const T=o=>Object.assign({equipo:'',llegada:'',imagenes:false,informe:null,dif:0,facturado:false,notificado:'',motivo:'',prio:'NORMAL'},o);
const seed=()=>({
 users:[
  {email:'maria@cidi.ar',pass:'1234',name:'María González',role:'patient',pid:'P1',active:true},
  {email:'juan@cidi.ar',pass:'1234',name:'Juan Pérez',role:'patient',pid:'P2',active:true},
  {email:'ana@cidi.ar',pass:'1234',name:'Ana Ruiz',role:'reception',active:true},
  {email:'santiago@cidi.ar',pass:'1234',name:'Santiago Méndez',role:'technician',active:true},
  {email:'paula@cidi.ar',pass:'1234',name:'Dra. Paula Ríos',role:'doctor',active:true},
  {email:'martin@cidi.ar',pass:'1234',name:'Dr. Martín Sosa',role:'doctor',active:true},
  {email:'javier@cidi.ar',pass:'1234',name:'Javier León',role:'admin',active:true},
  {email:'lucia@cidi.ar',pass:'1234',name:'Lucía Torres',role:'superadmin',active:true}],
 patients:[
  {id:'P1',name:'María González',dni:'28474821',tel:'223 555 1841',email:'maria@cidi.ar',os:'Salud Integral',notas:[]},
  {id:'P2',name:'Juan Pérez',dni:'30129107',tel:'',email:'juan@cidi.ar',os:'Prepaga Norte',notas:[]}],
 os:[
  {n:'Salud Integral',dif:{},freq:7,inicio:'2026-11-01'},
  {n:'Prepaga Norte',dif:{'Tomografía de tórax':15000},freq:14,inicio:'2026-11-01'},
  {n:'Obra Social Costa',dif:{'Resonancia de rodilla':12000},freq:30,inicio:'2026-11-01'}],
 equipos:[mk('RM-01','Pinamar'),mk('TC-01','Pinamar'),mk('RX-01','Pinamar'),mk('ECO-01','Pinamar'),mk('TC-02','Villa Gesell'),mk('RX-02','Villa Gesell'),mk('ECO-02','Madariaga'),mk('RX-03','Madariaga')],
 turnos:[
  T({id:'T1',pid:'P1',estudio:'Resonancia de rodilla',sede:'Pinamar',fecha:'2026-12-02',hora:'10:30',estado:'Reservado',solicita:'Dra. Paula Ríos'}),
  T({id:'T2',pid:'P2',estudio:'Tomografía de tórax',sede:'Villa Gesell',fecha:'2026-11-20',hora:'09:00',estado:'Pendiente de informe',prio:'ALTA',equipo:'TC-02',imagenes:true,solicita:'Dra. Paula Ríos'}),
  T({id:'T3',pid:'P2',estudio:'Radiografía de tórax',sede:'Pinamar',fecha:'2016-05-10',hora:'11:00',estado:'Firmado',equipo:'RX-01',imagenes:true,facturado:true,solicita:'Dr. Martín Sosa',informe:{hallazgos:'Sin opacidades focales.',conclusion:'Sin hallazgos agudos.',fecha:'2016-05-11'}})],
 lotes:[],audit:[]
});
let db;try{db=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
db=db||seed();
let user=null,pend=null,view='',sel=null,q='',st=null,msg='',err='';
const $=document.getElementById('app');
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hoy=()=>new Date().toISOString().slice(0,10);
const log=a=>db.audit.push({f:new Date().toLocaleString(),u:(user||pend||{email:'-'}).email,a});
const pat=id=>db.patients.find(p=>p.id===id)||{name:'?'};
const TT=id=>db.turnos.find(t=>t.id===id);
const opts=(a,s)=>a.map(x=>`<option${x===s?' selected':''}>${esc(x)}</option>`).join('');
const tbl=(h,rows)=>rows.length?`<div class="wrap"><table><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`:'<p>No hay datos.</p>';
const btn=(a,id,t)=>`<button data-a="${a}" data-id="${esc(id)}">${t}</button> `;
const OSN=()=>db.os.map(o=>o.n).concat('Sin cobertura');
const difOf=(p,e)=>{const o=db.os.find(x=>x.n===p.os);return o?(o.dif[e]||0):30000};
const ord=l=>l.sort((a,b)=>PRIO.indexOf(a.prio)-PRIO.indexOf(b.prio));
const eqOk=(sede,tipo)=>db.equipos.filter(e=>e.sede===sede&&e.tipo===tipo&&e.estado==='Disponible');
function chk(d,excl){
 const dow=new Date(d.fecha+'T12:00:00').getDay();
 if(dow===0||dow===6)return 'Los turnos se dan de lunes a viernes.';
 if(d.fecha<hoy())return 'La fecha ya pasó.';
 if(!SLOTS.includes(d.hora))return 'Horario fuera de atención. Mañana de 08:00 a 12:00 y tarde de 14:00 a 18:00.';
 const tipo=ESTUDIOS[d.estudio],n=eqOk(d.sede,tipo).length;
 if(!n)return 'No hay equipos disponibles en '+d.sede+'. Otras sedes: '+(SEDES.filter(s=>s!==d.sede&&eqOk(s,tipo).length).join(', ')||'ninguna');
 const u=db.turnos.filter(t=>t.id!==excl&&t.estado!=='Cancelado'&&t.sede===d.sede&&t.fecha===d.fecha&&t.hora===d.hora&&ESTUDIOS[t.estudio]===tipo).length;
 return u>=n?'Ese horario ya está ocupado. Elegí otra opción.':'';
}
const proxima=o=>{const h=hoy();let d=new Date(o.inicio);while(d.toISOString().slice(0,10)<h)d.setDate(d.getDate()+o.freq);return d.toISOString().slice(0,10)};

const VIEWS={
 pacientes(){
  if(sel){const p=db.patients.find(x=>x.id===sel);return `<h2>Editar ${esc(p.name)}</h2><form data-f="pedit"><label>Teléfono<input name="tel" value="${esc(p.tel)}"></label><label>Correo<input name="email" type="email" value="${esc(p.email)}"></label><label>Cobertura<select name="os">${opts(OSN(),p.os)}</select></label><button>Guardar</button> <button type="button" data-a="nav" data-id="pacientes">Volver</button></form>`}
  const l=db.patients.filter(p=>!q||p.dni===q||p.name.toLowerCase().includes(q.toLowerCase()));
  return `<h2>Pacientes</h2><form data-f="buscar"><label>Buscar por DNI o apellido<input name="q" value="${esc(q)}"></label><button>Buscar</button></form>`+
  (l.length?tbl(['ID','Nombre','DNI','Cobertura','Correo',''],l.map(p=>[p.id,esc(p.name),esc(p.dni),esc(p.os),esc(p.email),btn('editp',p.id,'Editar')])):'<p>No se encontraron pacientes con esa información.</p>')+
  `<h3>Nuevo paciente</h3><form data-f="paciente"><label>Nombre y apellido<input name="name" required></label><label>DNI<input name="dni" required></label><label>Teléfono<input name="tel"></label><label>Correo<input name="email" type="email" required></label><label>Cobertura<select name="os">${opts(OSN())}</select></label><button>Guardar (clave inicial: el DNI)</button></form>`;
 },
 turnos(){
  const own=user.role==='patient',DR=db.users.filter(u=>u.role==='doctor').map(u=>u.name);
  if(sel){const t=TT(sel);return `<h2>Reprogramar ${t.id}</h2><form data-f="rep"><label>Sede<select name="sede">${opts(SEDES,t.sede)}</select></label><label>Fecha<input type="date" name="fecha" value="${t.fecha}" required></label><label>Hora<select name="hora">${opts(SLOTS,t.hora)}</select></label><button>Guardar</button> <button type="button" data-a="nav" data-id="turnos">Volver</button></form>`}
  const rows=db.turnos.filter(t=>!own||t.pid===user.pid).map(t=>{const a=[];
   if(t.estado==='Pendiente de pago')a.push(btn('pagar',t.id,'Pagar diferencial $'+t.dif));
   if(t.estado==='Reservado'&&!own)a.push(btn('llego',t.id,'Llegó'));
   if(['Reservado','Pendiente de pago'].includes(t.estado))a.push(btn('rep',t.id,'Reprogramar'),btn('cancelar',t.id,'Cancelar'));
   return [t.id,esc(pat(t.pid).name),esc(t.estudio),esc(t.sede),t.fecha+' '+t.hora,t.estado,t.prio,a.join('')]});
  return `<h2>Turnos</h2>`+tbl(['ID','Paciente','Estudio','Sede','Fecha','Estado','Prioridad',''],rows)+
  `<h3>Nuevo turno</h3><p>Atención de lunes a viernes: mañana de 08:00 a 12:00 y tarde de 14:00 a 18:00, turnos cada 30 minutos.</p><form data-f="turno">`+(own?'':`<label>Paciente<select name="pid">${db.patients.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>`)+
  `<label>Estudio<select name="estudio">${opts(Object.keys(ESTUDIOS))}</select></label><label>Sede<select name="sede">${opts(SEDES)}</select></label><label>Fecha<input type="date" name="fecha" required></label><label>Hora<select name="hora">${opts(SLOTS)}</select></label><label>Médico solicitante<select name="solicita">${opts(DR)}</select></label><button>Pedir turno</button></form>`;
 },
 cobertura(){
  return `<h2>Validar cobertura</h2><form data-f="cob"><label>Paciente<select name="pid">${db.patients.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label><label>Estudio<select name="estudio">${opts(Object.keys(ESTUDIOS))}</select></label><button>Validar</button></form>`;
 },
 estudios(){
  const l=db.turnos.filter(t=>t.pid===user.pid&&t.estado==='Firmado'),o=db.turnos.filter(t=>t.pid===user.pid&&!['Firmado','Cancelado'].includes(t.estado));
  return `<h2>Mis estudios</h2>`+(l.length?l.map(t=>`<h3>${esc(t.estudio)} · ${t.fecha}</h3><p><b>Hallazgos:</b> ${esc(t.informe.hallazgos)}</p><p><b>Conclusión:</b> ${esc(t.informe.conclusion)}</p>${btn('descargar',t.id,'Descargar estudio')}`).join(''):'<p>No se encontraron estudios disponibles.</p>')+
  (o.length?`<h3>Todavía no disponibles</h3>`+o.map(t=>`<p>${esc(t.estudio)} · ${t.fecha} · ${t.estado}</p>`).join(''):'');
 },
 operaciones(){
  const rows=db.turnos.filter(t=>['Reservado','Presente','Realizado'].includes(t.estado)).map(t=>{let a='';
   if(t.estado==='Realizado')a=btn('recibir',t.id,'Recibir del equipo')+btn('asociar',t.id,'Asociar manualmente');
   else if(!t.equipo){const e=eqOk(t.sede,ESTUDIOS[t.estudio]).map(x=>x.id);a=e.length?`<select id="eq-${t.id}">${opts(e)}</select> `+btn('asignar',t.id,'Asignar'):'Sin equipos disponibles: reprogramar'}
   else if(t.estado==='Presente')a=btn('realizado',t.id,'Realizado')+`<input id="mo-${t.id}" placeholder="Motivo" style="min-width:120px"> `+btn('norealizado',t.id,'No realizado');
   else a='Esperando llegada';
   return [t.id,esc(pat(t.pid).name),esc(t.estudio),esc(t.sede),t.equipo||'-',t.estado,a]});
  return `<h2>Operaciones</h2>`+tbl(['ID','Paciente','Estudio','Sede','Equipo','Estado','Acción'],rows);
 },
 pendientes(){
  if(sel){const t=TT(sel);return `<h2>Informe de ${esc(t.estudio)}</h2><p>Paciente: ${esc(pat(t.pid).name)} · Imágenes en el PACS</p><form data-f="informe"><label>Hallazgos<textarea name="hallazgos" required></textarea></label><label>Conclusión<textarea name="conclusion" required></textarea></label><button>Guardar informe</button> <button type="button" data-a="nav" data-id="pendientes">Volver</button></form>`}
  return `<h2>Estudios pendientes</h2>`+tbl(['ID','Paciente','Estudio','Prioridad',''],ord(db.turnos.filter(t=>t.estado==='Pendiente de informe')).map(t=>[t.id,esc(pat(t.pid).name),esc(t.estudio),t.prio,btn('redactar',t.id,'Redactar')]));
 },
 firma(){
  return `<h2>Para firmar</h2>`+tbl(['ID','Paciente','Estudio','Conclusión',''],db.turnos.filter(t=>t.estado==='Pendiente de firma').map(t=>[t.id,esc(pat(t.pid).name),esc(t.estudio),esc(t.informe.conclusion),btn('firmar',t.id,'Firmar')]));
 },
 solicitados(){
  const l=db.turnos.filter(t=>t.solicita===user.name&&t.estado==='Firmado');
  return `<h2>Estudios que solicité</h2>`+(l.length?l.map(t=>`<h3>${esc(pat(t.pid).name)} · ${esc(t.estudio)} · ${t.fecha}</h3><p>${esc(t.informe.hallazgos)}</p><p><b>Conclusión:</b> ${esc(t.informe.conclusion)}</p>`).join(''):'<p>No se encontraron estudios asociados.</p>');
 },
 historia(){
  const p=q&&db.patients.find(x=>x.dni===q),h=`<h2>Historia clínica</h2><form data-f="buscar"><label>DNI<input name="q" value="${esc(q)}" required></label><button>Buscar</button></form>`;
  if(q&&!p)return h+'<p>No se encontró un paciente con ese DNI.</p>';
  if(!p)return h;
  const es=db.turnos.filter(t=>t.pid===p.id&&t.estado==='Firmado');
  return h+`<h3>${esc(p.name)}</h3>`+(es.length?es.map(t=>`<p><b>${t.fecha} · ${esc(t.estudio)}</b><br>${esc(t.informe.conclusion)}</p>`).join(''):'<p>El paciente no posee antecedentes registrados.</p>')+
  `<h3>Observaciones</h3>`+p.notas.map(n=>`<p>${esc(n)}</p>`).join('')+`<form data-f="nota"><label>Nueva observación<textarea name="n" required></textarea></label><button>Guardar</button></form>`;
 },
 prioridad(){
  const rows=ord(db.turnos.filter(t=>!['Firmado','Cancelado'].includes(t.estado))).map(t=>[t.id,esc(pat(t.pid).name),esc(t.estudio),t.estado,`<select id="pr-${t.id}">${opts(PRIO,t.prio)}</select> `+btn('prio',t.id,'Guardar')]);
  return `<h2>Prioridad de estudios</h2>`+tbl(['ID','Paciente','Estudio','Estado','Prioridad'],rows);
 },
 equipos(){
  return `<h2>Equipos por sede</h2>`+tbl(['Equipo','Sede','Estado','Motivo',''],db.equipos.map(e=>[e.id,e.sede,`<select id="es-${e.id}">${opts(EST_EQ,e.estado)}</select>`,`<input id="em-${e.id}" value="${esc(e.motivo)}" style="min-width:120px">`,btn('eqsave',e.id,'Guardar')]));
 },
 facturacion(){
  return `<h2>Períodos de facturación</h2>`+tbl(['Obra social','Cada (días)','Desde','Próxima generación'],db.os.map(o=>[esc(o.n),o.freq,o.inicio,proxima(o)]))+
  `<form data-f="per"><label>Obra social o prepaga<select name="os">${opts(db.os.map(o=>o.n))}</select></label><label>Cada cuántos días<input type="number" name="freq" min="1" required></label><label>Fecha de inicio<input type="date" name="inicio" required></label><button>Guardar regla</button></form>`+
  `<h2>Lotes</h2>${btn('lote','','Generar lotes ahora')}`+tbl(['Lote','Entidad','Estudios','Monto','Estado',''],db.lotes.map(l=>[l.id,esc(l.os),l.cant,'$'+l.monto,l.estado,l.estado==='Pendiente'?btn('pagarlote',l.id,'Registrar pago'):'']));
 },
 stats(){
  const h=`<h2>Estadísticas por sede</h2><form data-f="stats"><label>Sede<select name="sede">${opts(['Todas'].concat(SEDES),st&&st.sede)}</select></label><label>Desde<input type="date" name="desde" required></label><label>Hasta<input type="date" name="hasta" required></label><button>Consultar</button></form>`;
  if(!st)return h;
  const l=db.turnos.filter(t=>(st.sede==='Todas'||t.sede===st.sede)&&t.fecha>=st.desde&&t.fecha<=st.hasta);
  if(!l.length)return h+'<p>La consulta no devolvió datos. Modificá los filtros.</p>';
  const c=e=>l.filter(t=>e.includes(t.estado)).length;
  return h+`<ul><li>Turnos: <b>${l.length}</b></li><li>Estudios realizados: <b>${c(['Realizado','Pendiente de informe','Pendiente de firma','Firmado'])}</b></li><li>No realizados: <b>${c(['No realizado'])}</b></li><li>Cancelados: <b>${c(['Cancelado'])}</b></li></ul>`;
 },
 avisos(){
  return `<h2>Aviso a los 10 años</h2><p>Proceso diario: avisa a los pacientes cuyo estudio cumplió 10 años.</p>${btn('run10','','Ejecutar proceso')}`+tbl(['ID','Paciente','Estudio','Fecha','Notificado'],db.turnos.filter(t=>t.estado==='Firmado').map(t=>[t.id,esc(pat(t.pid).name),esc(t.estudio),t.fecha,t.notificado||'No']));
 },
 usuarios(){
  return `<h2>Usuarios</h2>`+tbl(['Nombre','Correo','Rol','Activo',''],db.users.map(u=>[esc(u.name),esc(u.email),ROLES[u.role]||u.role,u.active?'Sí':'No',btn('toggle',u.email,u.active?'Desactivar':'Activar')]))+
  `<h3>Nuevo usuario</h3><form data-f="usuario"><label>Nombre<input name="name" required></label><label>Correo<input type="email" name="email" required></label><label>Rol<select name="role">${Object.entries(ROLES).filter(r=>r[0]!=='patient').map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label><button>Crear (clave 1234)</button></form>`;
 },
 auditoria(){
  return `<h2>Auditoría</h2>`+tbl(['Fecha','Usuario','Acción'],db.audit.slice(-50).reverse().map(a=>[esc(a.f),esc(a.u),esc(a.a)]));
 }
};

function render(){
 if(!user){
  $.innerHTML=`<div class="login"><h1>CIDI</h1>${err?`<p class="err">${esc(err)}</p>`:''}`+(pend?
   `<form data-f="mfa"><p>Segundo factor para ${esc(pend.name)} (demo: 123456)</p><label>Código<input name="code" required></label><button>Verificar</button></form>`:
   `<form data-f="login"><label>Correo<input name="email" type="email" required></label><label>Clave<input name="pass" type="password" required></label><button>Ingresar</button></form><p>Cuentas demo (clave 1234):</p><ul>${db.users.slice(0,8).map(u=>`<li>${esc(u.email)} · ${ROLES[u.role]}</li>`).join('')}</ul>`)+`</div>`;err='';return;
 }
 $.innerHTML=`<header><b>CIDI</b><span>${esc(user.name)} · ${ROLES[user.role]} <button data-a="logout">Salir</button></span></header>
 <nav>${MENU[user.role].map(([k,t])=>`<button data-a="nav" data-id="${k}" class="${view===k?'on':''}">${t}</button>`).join(' ')}</nav>
 <main>${err?`<p class="err">${esc(err)}</p>`:''}${msg?`<p class="msg">${esc(msg)}</p>`:''}${VIEWS[view]()}</main>`;
 msg='';err='';
}

document.addEventListener('click',e=>{
 const b=e.target.closest('[data-a]');if(!b)return;
 const a=b.dataset.a,id=b.dataset.id,t=TT(id),v=p=>{const el=document.getElementById(p+id);return el?el.value:''};
 if(a==='logout'){log('Cierre de sesión');user=null;pend=null;view='';sel=null;q=''}
 else if(a==='nav'){view=id;sel=null;q=''}
 else if(a==='editp'||a==='rep'||a==='redactar'){sel=id}
 else if(a==='llego'){t.estado='Presente';t.llegada=new Date().toLocaleString();msg='Llegada registrada.'}
 else if(a==='cancelar'){t.estado='Cancelado';msg='Turno cancelado. El horario y el equipo quedaron libres.'}
 else if(a==='pagar'){t.estado='Reservado';msg='Pago diferencial registrado. Turno reservado.'}
 else if(a==='asignar'){t.equipo=v('eq-');msg='Estudio asignado al equipo '+t.equipo+'.'}
 else if(a==='realizado'){t.estado='Realizado';msg='Estudio registrado como realizado.'}
 else if(a==='norealizado'){if(!v('mo-').trim())err='Indicá el motivo.';else{t.estado='No realizado';t.motivo=v('mo-');msg='Estudio registrado como no realizado.'}}
 else if(a==='recibir'||a==='asociar'){t.imagenes=true;t.estado='Pendiente de informe';msg=(a==='recibir'?'Imágenes recibidas del equipo':'Imágenes asociadas')+' (quedan en el PACS). Pendiente de informe.'}
 else if(a==='firmar'){t.estado='Firmado';t.informe.firmado=true;log('Firma de informe '+id);msg='Informe firmado digitalmente. Ya está disponible para el paciente y el médico solicitante.'}
 else if(a==='prio'){t.prio=v('pr-');msg='Prioridad actualizada.'}
 else if(a==='eqsave'){const eq=db.equipos.find(x=>x.id===id),s=v('es-'),m=v('em-');
  if(s!=='Disponible'&&!m.trim())err='Indicá el motivo.';
  else{eq.estado=s;eq.motivo=s==='Disponible'?'':m;const af=db.turnos.filter(x=>x.equipo===id&&['Reservado','Pendiente de pago','Presente'].includes(x.estado)).map(x=>x.id);msg='Equipo actualizado.'+(s!=='Disponible'&&af.length?' Turnos afectados para reprogramar: '+af.join(', '):'')}}
 else if(a==='lote'){let n=0;
  db.os.forEach(o=>{const el=db.turnos.filter(x=>x.estado==='Firmado'&&!x.facturado&&pat(x.pid).os===o.n);
   if(el.length){el.forEach(x=>x.facturado=true);db.lotes.push({id:'L'+(db.lotes.length+1),os:o.n,cant:el.length,monto:el.length*84500,estado:'Pendiente'});n++}});
  if(n)msg=n+' lote(s) generado(s).';else err='No hay estudios pendientes de facturación.'}
 else if(a==='pagarlote'){db.lotes.find(l=>l.id===id).estado='Pagado';msg='Pago registrado.'}
 else if(a==='run10'){const lim=(new Date().getFullYear()-10)+hoy().slice(4);let n=0,p=0;
  db.turnos.forEach(x=>{if(x.estado==='Firmado'&&x.fecha<=lim&&!x.notificado){if(pat(x.pid).email){x.notificado=hoy();n++}else p++}});
  msg=n+' aviso(s) enviado(s), '+p+' pendiente(s) por falta de correo.'}
 else if(a==='toggle'){const u=db.users.find(x=>x.email===id);if(u===user)err='No podés desactivar tu propia cuenta.';else{u.active=!u.active;log((u.active?'Activó ':'Desactivó ')+u.email)}}
 else if(a==='descargar'){
  if(t.pid!==user.pid||t.estado!=='Firmado')err='No podés descargar este estudio.';
  else{const bl=new Blob(['CIDI\n'+t.estudio+' · '+t.fecha+'\nHallazgos: '+t.informe.hallazgos+'\nConclusión: '+t.informe.conclusion+'\nFirmado digitalmente.\n(Las imágenes DICOM se descargan desde el PACS)'],{type:'text/plain'});
   const l=document.createElement('a');l.href=URL.createObjectURL(bl);l.download='estudio-'+t.id+'.txt';l.click();log('Descarga de estudio '+t.id);msg='Descarga lista.'}}
 save();render();
});

document.addEventListener('submit',e=>{
 e.preventDefault();
 const f=e.target.dataset.f,d=Object.fromEntries(new FormData(e.target));
 if(f==='login'){
  const u=db.users.find(x=>x.email===d.email.trim().toLowerCase()&&x.pass===d.pass);
  if(!u||!u.active){err=!u?'Correo o clave incorrectos.':'La cuenta está desactivada.';db.audit.push({f:new Date().toLocaleString(),u:d.email,a:'Intento fallido'})}
  else if(MFA.includes(u.role)){pend=u;log('Primer factor correcto')}
  else{user=u;log('Inicio de sesión');view=MENU[u.role][0][0]}
 }
 else if(f==='mfa'){
  if(d.code.trim()!=='123456'){err='Código inválido o vencido. Probá de nuevo.';log('Segundo factor inválido')}
  else{user=pend;pend=null;log('Inicio de sesión');view=MENU[user.role][0][0]}
 }
 else if(f==='buscar'){q=d.q.trim()}
 else if(f==='paciente'){
  if(db.patients.some(p=>p.dni===d.dni))err='El paciente ya se encuentra registrado.';
  else if(db.users.some(u=>u.email===d.email.toLowerCase()))err='Ya existe una cuenta con ese correo.';
  else{const id='P'+(db.patients.length+1);db.patients.push({id,name:d.name,dni:d.dni,tel:d.tel,email:d.email.toLowerCase(),os:d.os,notas:[]});
   db.users.push({email:d.email.toLowerCase(),pass:d.dni,name:d.name,role:'patient',pid:id,active:true});msg='Paciente cargado con éxito.'}
 }
 else if(f==='pedit'){Object.assign(db.patients.find(x=>x.id===sel),{tel:d.tel,email:d.email,os:d.os});sel=null;msg='Datos del paciente actualizados correctamente.'}
 else if(f==='turno'){
  const pid=user.role==='patient'?user.pid:d.pid,e1=chk(d);
  if(e1)err=e1;
  else{const df=difOf(pat(pid),d.estudio);db.turnos.push(T({id:'T'+(db.turnos.length+1),pid,estudio:d.estudio,sede:d.sede,fecha:d.fecha,hora:d.hora,solicita:d.solicita,dif:df,estado:df?'Pendiente de pago':'Reservado'}));
   msg=df?'Cobertura parcial: diferencial de $'+df+'. Turno pendiente de pago.':'Cobertura total. Turno reservado.'}
 }
 else if(f==='rep'){
  const t=TT(sel),e1=chk({estudio:t.estudio,sede:d.sede,fecha:d.fecha,hora:d.hora},t.id);
  if(e1)err=e1;else{Object.assign(t,{sede:d.sede,fecha:d.fecha,hora:d.hora,equipo:''});sel=null;msg='Turno reprogramado correctamente.'}
 }
 else if(f==='cob'){
  const p=pat(d.pid),df=difOf(p,d.estudio);
  msg=p.os==='Sin cobertura'?'El paciente no posee una obra social o prepaga registrada.':df?'Cobertura parcial: diferencial de $'+df+'.':'El estudio posee cobertura total.';
 }
 else if(f==='informe'){
  const t=TT(sel);t.informe={hallazgos:d.hallazgos,conclusion:d.conclusion,fecha:hoy()};t.estado='Pendiente de firma';sel=null;msg='Informe médico generado. Pendiente de firma.';
 }
 else if(f==='nota'){db.patients.find(x=>x.dni===q).notas.push(hoy()+' · '+user.name+': '+d.n);msg='Historia clínica actualizada correctamente.'}
 else if(f==='per'){
  if(+d.freq<1||!d.inicio)err='La regla no es válida. Se conserva la anterior.';
  else{const o=db.os.find(x=>x.n===d.os);o.freq=+d.freq;o.inicio=d.inicio;msg='Regla guardada. Próxima generación: '+proxima(o)}
 }
 else if(f==='stats'){if(d.desde>d.hasta)err='El período no es válido.';else st=d}
 else if(f==='usuario'){
  if(db.users.some(u=>u.email===d.email.toLowerCase()))err='El usuario ya se encuentra registrado.';
  else{db.users.push({email:d.email.toLowerCase(),pass:'1234',name:d.name,role:d.role,active:true});log('Creó usuario '+d.email);msg='Usuarios y permisos actualizados correctamente.'}
 }
 save();render();
});
render();
