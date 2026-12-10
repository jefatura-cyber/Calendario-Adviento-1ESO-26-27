/**
 * Calendario de Adviento · IES Ciudad de Coín · 1.º ESO A
 * Versión institucional: ejecutar como YO, acceso usuarios del instituto.
 * Sustituye todo Code.gs por este contenido y publica NUEVA VERSIÓN.
 * No publiques esta hoja de cálculo; contiene códigos y correos institucionales.
 */
const ADV_BOOK_ID = '13AczObdv4y-lsVT1Y61p2BNsI1BQg-3kSJ552L3vRrg';
const ADV_DOMAIN = '@iesciudaddecoin.es';
const ADV_OWNER = 'jefatura@iesciudaddecoin.es';
const ADV_GROUP = '1.º ESO A';
const ADV_MAX = 30;
const ADV_SOURCE = 'https://raw.githubusercontent.com/jefatura-cyber/Calendario-Adviento-1ESO-26-27/main/index.html';
const ADV_SHEET = 'https://docs.google.com/spreadsheets/d/' + ADV_BOOK_ID + '/edit';

function doGet(e) { return advRender_(e && e.parameter && e.parameter.p); }
function doPost(e) { return advRender_(e && e.parameter && e.parameter.p); }
function advRender_(raw) {
  const who = advEmail_();
  if (!who) {
    return HtmlService.createHtmlOutput('<meta charset="utf-8"><h2>Cuenta del instituto necesaria</h2><p>Inicia sesión con tu cuenta @iesciudaddecoin.es y vuelve al calendario anterior para pulsar otra vez «Enviar mis avances al instituto». Si ya la has iniciado, contacta con tu profesora.</p>');
  }
  try {
    const response = UrlFetchApp.fetch(ADV_SOURCE, {muteHttpExceptions:true});
    if (response.getResponseCode() !== 200) throw new Error('No se pudo cargar el calendario');
    let html = response.getContentText('UTF-8');
    // La versión institucional no utiliza el envío público de GitHub.
    html = html.replace('<script src="sync-config.js"></script>', '');
    // El panel local de prueba se oculta: los resultados reales solo están en la hoja privada.
    if (who === ADV_OWNER) {
      html = html.replace('<button id="teacherOpen"', '<a target="_blank" rel="noopener" href="' + ADV_SHEET + '" class="btn ghost tiny">📊 Seguimiento privado</a><button id="teacherOpen"');
    }
    const migration = advParseMigration_(raw);
    const safeMigration = JSON.stringify(migration).replace(/</g, '\\u003c');
    html = html.replace('</body></html>', '<script>window.ADV_OLD_PROGRESS=' + safeMigration + ';</script><script>' + advBridge_() + '</script></body></html>');
    return HtmlService.createHtmlOutput(html).setTitle('Calendario de Adviento · IES Ciudad de Coín');
  } catch (err) {
    console.error(err);
    return HtmlService.createHtmlOutput('<meta charset="utf-8"><h2>El calendario no ha podido cargarse</h2><p>Los avances antiguos siguen en el navegador donde hiciste los retos. Avisa a tu profesora.</p>');
  }
}
function advEmail_() {
  const email = String(Session.getActiveUser().getEmail() || '').toLowerCase().trim();
  return email.endsWith(ADV_DOMAIN) ? email : '';
}
function advCode_(code) {
  code = String(code || '').trim().toUpperCase();
  if (!/^1A[A-Z0-9-]{2,22}$/.test(code)) throw new Error('Código no válido para 1.º ESO A');
  return code;
}
function advBook_() { return SpreadsheetApp.openById(ADV_BOOK_ID); }
function advTab_(book, name, headers) {
  let tab = book.getSheetByName(name);
  if (!tab) {tab = book.insertSheet(name); tab.appendRow(headers);}
  return tab;
}
function advClaim_(book, email, code) {
  const ids = advTab_(book,'Identidades',['Correo institucional','Código','Fecha de vinculación']);
  const n = ids.getLastRow(), values = n > 1 ? ids.getRange(2,1,n-1,2).getValues() : [];
  const owned = values.findIndex(v=>String(v[0]).toLowerCase()===email);
  const claimed = values.findIndex(v=>String(v[1]).toUpperCase()===code);
  if (owned >= 0 && String(values[owned][1]).toUpperCase() !== code) throw new Error('Tu cuenta ya tiene asignado otro código. Consulta con tu profesora.');
  if (claimed >= 0 && String(values[claimed][0]).toLowerCase() !== email) throw new Error('Este código ya está vinculado a otra cuenta del instituto.');
  const sheet = book.getSheetByName('Seguimiento');
  if (!sheet) throw new Error('No existe la pestaña Seguimiento');
  const current = sheet.getRange(2,2,ADV_MAX,1).getValues();
  let idx = current.findIndex(v=>String(v[0]).toUpperCase()===code);
  if (idx<0) idx = current.findIndex(v=>!v[0]);
  if (idx<0) throw new Error('No quedan filas disponibles en la hoja');
  if (owned<0) ids.appendRow([email,code,new Date()]);
  const row=idx+2;
  sheet.getRange(row,2,1,2).setValues([[code,ADV_GROUP]]);
  return row;
}
function advSaved_(book, code) {
  const tab=advTab_(book,'Copias',['Código','Progreso JSON','Fecha']);
  if(tab.getLastRow()<2)return null;
  const values=tab.getRange(2,1,tab.getLastRow()-1,2).getValues();
  const found=values.find(v=>String(v[0])===code);
  if(!found)return null;
  try {return JSON.parse(found[1]);} catch(err){return null;}
}
function advClean_(raw) {
  if(!raw||typeof raw!=='object')throw new Error('Datos inválidos');
  const code=advCode_(raw.code);
  const entries=raw.done||{};
  if(typeof entries!=='object'||Array.isArray(entries)||Object.keys(entries).length>24)throw new Error('Progreso inválido');
  const done={};
  for(let day=1;day<=24;day++){
    const item=entries[String(day)];
    if(!item||!['done','pending','redo'].includes(item.status))continue;
    const points=Number(item.stars);
    const entry={status:item.status, stars:Number.isFinite(points)?Math.max(0,Math.min(10,points)):0};
    if(typeof item.text==='string')entry.text=item.text.slice(0,600);
    if(typeof item.method==='string')entry.method=item.method.slice(0,30);
    if(typeof item.feedback==='string')entry.feedback=item.feedback.slice(0,300);
    done[String(day)]=entry;
  }
  const clean={code,group:ADV_GROUP,theme:String(raw.theme||'santa').replace(/^[=+@]/,"'").slice(0,30),
    level:String(raw.level||'3').replace(/^[=+@]/,"'").slice(0,12),done};
  if(JSON.stringify(clean).length>14000)throw new Error('Progreso demasiado largo');
  return clean;
}
function advParseMigration_(encoded) {
  if (!encoded || String(encoded).length>4000) return null;
  try {
    const data=JSON.parse(String(encoded));
    if(data.v!==1||!Array.isArray(data.d)||data.d.length>24)return null;
    const done={};
    for(const entry of data.d){
      if(!Array.isArray(entry)||entry.length<3)continue;
      const day=Number(entry[0]),status=entry[1],stars=Number(entry[2]);
      if(!Number.isInteger(day)||day<1||day>24||!['done','pending','redo'].includes(status))continue;
      done[String(day)]={status,stars:Number.isFinite(stars)?Math.max(0,Math.min(10,stars)):0};
      if(typeof entry[3]==='string')done[String(day)].text=entry[3].slice(0,250);
      if(typeof entry[4]==='string')done[String(day)].method=entry[4].slice(0,30);
    }
    return advClean_({code:data.c,theme:data.t,level:data.l,done});
  }catch(err){console.error('Migración inválida: '+err);return null;}
}
function registerVisit(code) {
  const email=advEmail_();
  if(!email)throw new Error('No se pudo identificar tu cuenta del instituto');
  code=advCode_(code);
  const lock=LockService.getScriptLock();lock.waitLock(12000);
  try{
    const book=advBook_(),row=advClaim_(book,email,code),now=new Date();
    book.getSheetByName('Seguimiento').getRange(row,6).setValue(now);
    const access=advTab_(book,'Accesos',['Fecha','Código','Grupo','Tipo']);
    access.appendRow([now,code,ADV_GROUP,'Inicio de sesión institucional']);
    return {ok:true,previous:advSaved_(book,code)};
  }finally{lock.releaseLock();}
}
function saveProgress(payload) {
  const email=advEmail_();
  if(!email)throw new Error('Inicia sesión con tu cuenta del instituto');
  const data=advClean_(payload),code=data.code;
  const lock=LockService.getScriptLock();lock.waitLock(12000);
  try{
    const book=advBook_(),row=advClaim_(book,email,code);
    const current=advSaved_(book,code);
    if(current&&current.done){
      // No perder misiones completas por una copia antigua del navegador.
      for(const day of Object.keys(current.done)){
        if(!data.done[day]||(current.done[day].status==='done'&&data.done[day].status!=='done'))data.done[day]=current.done[day];
      }
    }
    let passed=0,pending=0,stars=0;
    const states=Array.from({length:24},(_,i)=>{
      const x=data.done[String(i+1)];if(!x)return '';
      if(x.status==='done'){passed++;stars+=x.stars;return 'Superado';}
      if(x.status==='pending'){pending++;return 'Pendiente';}
      return 'Revisar';
    });
    const sh=book.getSheetByName('Seguimiento'),now=new Date();
    sh.getRange(row,4,1,6).setValues([[data.theme,data.level,now,passed,pending,stars]]);
    sh.getRange(row,10,1,24).setValues([states]);
    const copies=advTab_(book,'Copias',['Código','Progreso JSON','Fecha']);
    const n=copies.getLastRow();
    const keys=n>1?copies.getRange(2,1,n-1,1).getValues():[];
    const index=keys.findIndex(x=>String(x[0])===code);
    copies.getRange(index<0?n+1:index+2,1,1,3).setValues([[code,JSON.stringify(data),now]]);
    return {ok:true};
  }finally{lock.releaseLock();}
}
function advBridge_(){
  return String.raw`
(function(){
 var migration=window.ADV_OLD_PROGRESS;
 var activeCode='',busy=false,again=false,timer=0;
 var area=document.querySelector('header .top-actions')||document.body;
 var info=document.createElement('span');info.className='pill';info.id='advServerStatus';
 info.textContent='🏫 Acceso institucional';area.appendChild(info);
 var teacher=document.getElementById('teacherOpen');if(teacher)teacher.remove();
 function note(text){info.textContent=text;}
 function currentPayload(){
   var u=user();return u&&current?{code:current,theme:u.theme,level:u.level,done:u.done||{}}:null;
 }
 function queue(){if(activeCode!==current||!activeCode)return;clearTimeout(timer);timer=setTimeout(send,900);}
 function send(){
  if(!activeCode||activeCode!==current)return;
  if(busy){again=true;return;}
  var data=currentPayload();if(!data)return;
  busy=true;note('⏳ Guardando misiones…');
  google.script.run.withSuccessHandler(function(){
   busy=false;note('✅ Avances guardados');
   if(again){again=false;queue();}
  }).withFailureHandler(function(err){
   busy=false;note('⚠️ Sin sincronizar: '+(err.message||'error')+'. Progreso local conservado.');
  }).saveProgress(data);
 }
 var oldWrite=write;
 write=function(all){oldWrite(all);queue();};
 recordVisit=function(){
  var code=current;activeCode='';
  note('⏳ Verificando cuenta del instituto…');
  google.script.run.withSuccessHandler(function(data){
   if(current!==code)return;
   var all=read(),mine=all.users&&all.users[code];
   if(mine&&data&&data.previous&&data.previous.done){
    mine.done=Object.assign({},data.previous.done,mine.done||{});
    oldWrite(all);
   }
   activeCode=code;note('✅ Cuenta institucional vinculada');
   queue();
  }).withFailureHandler(function(error){
   note('⚠️ '+(error.message||'No se ha podido verificar la cuenta')+'. Avances conservados.');
  }).registerVisit(code);
 };
 if(migration&&migration.code){
  var all=read();all.users=all.users||{};
  var mine=all.users[migration.code]||{group:'1.º ESO A',theme:migration.theme||'santa',level:migration.level||'3',done:{},attempts:{}};
  mine.done=Object.assign({},migration.done||{},mine.done||{});
  all.users[migration.code]=mine;
  current=migration.code;oldWrite(all);
  document.getElementById('code').value=current;
  showPlay();recordVisit();
 }
})();
`;
}
