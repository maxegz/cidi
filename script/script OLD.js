const KEY='cidi-min';
const ROLES={patient:'Paciente',reception:'Recepción',technician:'Técnico',doctor:'Médico',admin:'Administración',superadmin:'Superadmin'};
const MENU={
 patient:[['turnos','Mis turnos'],['informes','Mis informes']],
 reception:[['pacientes','Pacientes'],['turnos','Turnos']],
 technician:[['operaciones','Operaciones']],
 doctor:[['pendientes','Informes pendientes'],['firma','Para firmar']],
 admin:[['facturacion','Facturación']],
 superadmin:[['usuarios','Usuarios']]
};
const ESTUDIOS=['Resonancia de rodilla','Tomografía de tórax','Radiografía de tórax','Ecografía abdominal'];
const EQUIPOS=['RM-01','TC-02','RX-01','ECO-01'];
const seed=()=>({
 users:[
  {email:'maria@cidi.ar',pass:'1234',name:'María González',role:'patient',pid:'P1',active:true},
  {email:'ana@cidi.ar',pass:'1234',name:'Ana Ruiz',role:'reception',active:true},
  {email:'santiago@cidi.ar',pass:'1234',name:'Santiago Méndez',role:'technician',active:true},
  {email:'paula@cidi.ar',pass:'1234',name:'Dra. Paula Ríos',role:'doctor',active:true},
  {email:'javier@cidi.ar',pass:'1234',name:'Javier León',role:'admin',active:true},
  {email:'lucia@cidi.ar',pass:'1234',name:'Lucía Torres',role:'superadmin',active:true}],
 patients:[
  {id:'P1',name:'María González',dni:'28474821',os:'Salud Integral'},
  {id:'P2',name:'Juan Pérez',dni:'30129107',os:'Prepaga Norte'}],
 turnos:[
  {id:'T1',pid:'P1',estudio:'Resonancia de rodilla',fecha:'2026-12-02',hora:'10:30',estado:'Programado',equipo:'',informe:null,facturado:false},
  {id:'T2',pid:'P2',estudio:'Tomografía de tórax',fecha:'2026-11-20',hora:'09:00',estado:'Pendiente de informe',equipo:'TC-02',informe:null,facturado:false}],
 lotes:[]
});
let db;try{db=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
db=db||seed();
let user=null,view='',sel=null,msg='',err='';
const $=document.getElementById('app');
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pat=id=>db.patients.find(p=>p.id===id)||{name:'?'};
const opts=a=>a.map(x=>`<option>${esc(x)}</option>`).join('');
const tbl=(h,rows)=>rows.length?`<div class="wrap"><table><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`:'<p>No hay datos.</p>';
const btn=(a,id,t)=>`<button data-a="${a}" data-id="${esc(id)}">${t}</button> `;

const VIEWS={
 pacientes(){
  return `<h2>Pacientes</h2>`+tbl(['ID','Nombre','DNI','Cobertura'],db.patients.map(p=>[p.id,esc(p.name),esc(p.dni),esc(p.os)]))+
  `<h3>Nuevo paciente</h3><form data-f="paciente"><label>Nombre<input name="name" required></label><label>DNI<input name="dni" required></label><label>Cobertura<input name="os"></label><button>Guardar</button></form>`;
 },
 turnos(){
  const own=user.role==='patient';
  const list=db.turnos.filter(t=>!own||t.pid===user.pid);
  const rows=list.map(t=>[t.id,esc(pat(t.pid).name),esc(t.estudio),t.fecha+' '+t.hora,t.estado,
   t.estado==='Programado'?(own?'':btn('llego',t.id,'Llegó'))+btn('cancelar',t.id,'Cancelar'):'']);
  return `<h2>Turnos</h2>`+tbl(['ID','Paciente','Estudio','Fecha','Estado',''],rows)+
  `<h3>Nuevo turno</h3><form data-f="turno">`+
  (own?'':`<label>Paciente<select name="pid">${db.patients.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>`)+
  `<label>Estudio<select name="estudio">${opts(ESTUDIOS)}</select></label><label>Fecha<input type="date" name="fecha" required></label><label>Hora<input type="time" name="hora" required></label><button>Pedir turno</button></form>`;
 },
 informes(){
  const l=db.turnos.filter(t=>t.pid===user.pid&&t.estado==='Firmado');
  return `<h2>Mis informes</h2>`+(l.length?l.map(t=>`<h3>${esc(t.estudio)} · ${t.fecha}</h3><p><b>Hallazgos:</b> ${esc(t.informe.hallazgos)}</p><p><b>Conclusión:</b> ${esc(t.informe.conclusion)}</p>`).join(''):'<p>Todavía no tenés informes firmados.</p>');
 },
 operaciones(){
  const rows=db.turnos.filter(t=>['Presente','Realizado'].includes(t.estado)).map(t=>[t.id,esc(pat(t.pid).name),esc(t.estudio),t.estado,
   t.estado==='Presente'?`<select id="eq-${t.id}">${opts(EQUIPOS)}</select> `+btn('realizado',t.id,'Registrar realizado'):btn('imagenes',t.id,'Asociar imágenes')]);
  return `<h2>Operaciones</h2><p>Pacientes presentes y estudios realizados.</p>`+tbl(['ID','Paciente','Estudio','Estado','Acción'],rows);
 },
 pendientes(){
  if(sel){const t=db.turnos.find(x=>x.id===sel);
   return `<h2>Informe de ${esc(t.estudio)}</h2><p>Paciente: ${esc(pat(t.pid).name)}</p><form data-f="informe"><label>Hallazgos<textarea name="hallazgos" required></textarea></label><label>Conclusión<textarea name="conclusion" required></textarea></label><button>Guardar</button> <button type="button" data-a="nav" data-id="pendientes">Volver</button></form>`}
  const rows=db.turnos.filter(t=>t.estado==='Pendiente de informe').map(t=>[t.id,esc(pat(t.pid).name),esc(t.estudio),btn('redactar',t.id,'Redactar')]);
  return `<h2>Informes pendientes</h2>`+tbl(['ID','Paciente','Estudio',''],rows);
 },
 firma(){
  const rows=db.turnos.filter(t=>t.estado==='Pendiente de firma').map(t=>[t.id,esc(pat(t.pid).name),esc(t.estudio),esc(t.informe.conclusion),btn('firmar',t.id,'Firmar')]);
  return `<h2>Para firmar</h2>`+tbl(['ID','Paciente','Estudio','Conclusión',''],rows);
 },
 facturacion(){
  const n=db.turnos.filter(t=>t.estado==='Firmado'&&!t.facturado).length;
  return `<h2>Facturación</h2><p>Estudios con informe firmado sin facturar: <b>${n}</b></p>${btn('lote','','Generar lote')}`+
  tbl(['Lote','Estudios','Monto','Estado',''],db.lotes.map(l=>[l.id,l.cant,'$'+l.monto,l.estado,l.estado==='Pendiente'?btn('pagar',l.id,'Registrar pago'):'']));
 },
 usuarios(){
  return `<h2>Usuarios</h2>`+tbl(['Nombre','Correo','Rol','Activo',''],db.users.map(u=>[esc(u.name),esc(u.email),ROLES[u.role]||u.role,u.active?'Sí':'No',btn('toggle',u.email,u.active?'Desactivar':'Activar')]))+
  `<h3>Nuevo usuario</h3><form data-f="usuario"><label>Nombre<input name="name" required></label><label>Correo<input type="email" name="email" required></label><label>Rol<select name="role">${Object.entries(ROLES).filter(r=>r[0]!=='patient').map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label><button>Crear (clave 1234)</button></form>`;
 }
};

function render(){
 if(!user){
  $.innerHTML=`<div class="login"><h1>CIDI</h1>${err?`<p class="err">${esc(err)}</p>`:''}<form data-f="login"><label>Correo<input name="email" type="email" required></label><label>Clave<input name="pass" type="password" required></label><button>Ingresar</button></form><p>Cuentas demo (clave 1234):</p><ul>${db.users.slice(0,6).map(u=>`<li>${esc(u.email)} · ${ROLES[u.role]}</li>`).join('')}</ul></div>`;err='';return;
 }
 $.innerHTML=`<header><b>CIDI</b><span>${esc(user.name)} · ${ROLES[user.role]} <button data-a="logout">Salir</button></span></header>
 <nav>${MENU[user.role].map(([k,t])=>`<button data-a="nav" data-id="${k}" class="${view===k?'on':''}">${t}</button>`).join(' ')}</nav>
 <main>${err?`<p class="err">${esc(err)}</p>`:''}${msg?`<p class="msg">${esc(msg)}</p>`:''}${VIEWS[view]()}</main>`;
 msg='';err='';
}

document.addEventListener('click',e=>{
 const b=e.target.closest('[data-a]');if(!b)return;
 const a=b.dataset.a,id=b.dataset.id,t=db.turnos.find(x=>x.id===id);
 if(a==='logout'){user=null;view='';sel=null}
 else if(a==='nav'){view=id;sel=null}
 else if(a==='llego'){t.estado='Presente';msg='Llegada registrada.'}
 else if(a==='cancelar'){t.estado='Cancelado';msg='Turno cancelado, el horario quedó libre.'}
 else if(a==='realizado'){t.equipo=document.getElementById('eq-'+id).value;t.estado='Realizado';msg='Estudio registrado como realizado.'}
 else if(a==='imagenes'){t.estado='Pendiente de informe';msg='Imágenes asociadas. Queda pendiente de informe.'}
 else if(a==='redactar'){sel=id}
 else if(a==='firmar'){t.estado='Firmado';msg='Informe firmado.'}
 else if(a==='lote'){
  const el=db.turnos.filter(x=>x.estado==='Firmado'&&!x.facturado);
  if(!el.length)err='No hay estudios para facturar.';
  else{el.forEach(x=>x.facturado=true);db.lotes.push({id:'L'+(db.lotes.length+1),cant:el.length,monto:el.length*84500,estado:'Pendiente'});msg='Lote generado.'}
 }
 else if(a==='pagar'){db.lotes.find(l=>l.id===id).estado='Pagado';msg='Pago registrado.'}
 else if(a==='toggle'){const u=db.users.find(x=>x.email===id);if(u===user)err='No podés desactivarte a vos misma.';else u.active=!u.active}
 save();render();
});

document.addEventListener('submit',e=>{
 e.preventDefault();
 const f=e.target.dataset.f,d=Object.fromEntries(new FormData(e.target));
 if(f==='login'){
  const u=db.users.find(x=>x.email===d.email.trim().toLowerCase()&&x.pass===d.pass);
  if(!u)err='Correo o clave incorrectos.';
  else if(!u.active)err='La cuenta está desactivada.';
  else{user=u;view=MENU[u.role][0][0]}
 }
 else if(f==='paciente'){
  if(db.patients.some(p=>p.dni===d.dni))err='Ya existe un paciente con ese DNI.';
  else{db.patients.push({id:'P'+(db.patients.length+1),name:d.name,dni:d.dni,os:d.os||'Sin cobertura'});msg='Paciente creado.'}
 }
 else if(f==='turno'){
  if(db.turnos.some(t=>t.fecha===d.fecha&&t.hora===d.hora&&t.estado!=='Cancelado'&&t.estudio===d.estudio))err='Ese horario ya está ocupado para ese estudio.';
  else{db.turnos.push({id:'T'+(db.turnos.length+1),pid:user.role==='patient'?user.pid:d.pid,estudio:d.estudio,fecha:d.fecha,hora:d.hora,estado:'Programado',equipo:'',informe:null,facturado:false});msg='Turno confirmado.'}
 }
 else if(f==='informe'){
  const t=db.turnos.find(x=>x.id===sel);
  t.informe={hallazgos:d.hallazgos,conclusion:d.conclusion,fecha:new Date().toISOString().slice(0,10)};
  t.estado='Pendiente de firma';sel=null;msg='Informe guardado, pendiente de firma.';
 }
 else if(f==='usuario'){
  if(db.users.some(u=>u.email===d.email.toLowerCase()))err='Ya existe ese correo.';
  else{db.users.push({email:d.email.toLowerCase(),pass:'1234',name:d.name,role:d.role,active:true});msg='Usuario creado.'}
 }
 save();render();
});
render();
