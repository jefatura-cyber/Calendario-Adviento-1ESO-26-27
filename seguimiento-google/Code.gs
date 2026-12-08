/**
 * CALENDARIO DE ADVIENTO MATEMÁTICO · 1.º ESO A
 * Registro centralizado en la hoja privada del centro.
 * 
 * PASOS:
 * 1. Crear proyecto en https://script.google.com/ con jefatura@iesciudaddecoin.es
 * 2. Pegar este archivo completo en Code.gs.
 * 3. Implementar > Nueva implementación > Aplicación web
 *    Ejecutar como: yo | Acceso: cualquier usuario
 * 4. Copiar la URL /exec para conectarla en GitHub (sync-config.js).
 *
 * ADVERTENCIA: acceso de alumnos con códigos sencillos, sin autenticación:
 * registro orientativo, no prueba de identidad. No almacenar nombres completos.
 */
const BOOK_ID='13AczObdv4y-lsVT1Y61p2BNsI1BQg-3kSJ552L3vRrg';
const CLASS_SIZE=30;
const EXPECTED_GROUP='1.º ESO A';
const MAX_DAYS=24;
function doGet(e){
  return ContentService.createTextOutput('Seguimiento Adviento · servicio activo');
}
function doPost(e){
  let lock;
  try{
    const raw=String((e&&e.parameter&&e.parameter.payload)||'');
    if(!raw||raw.length>20000)return out_('invalid-payload');
    const data=JSON.parse(raw);
    const code=String(data.code||'').trim().toUpperCase();
    if(!/^1A[A-Z0-9-]{2,22}$/.test(code))return out_('invalid-code');
    if(!['visit','progress'].includes(data.action))return out_('invalid-action');
    lock=LockService.getScriptLock();
    if(!lock.tryLock(10000))return out_('busy');
    const book=SpreadsheetApp.openById(BOOK_ID);
    const sheet=book.getSheetByName('Seguimiento');
    if(!sheet)throw new Error('Falta pestaña Seguimiento');
    const existing=sheet.getRange(2,2,CLASS_SIZE,1).getValues();
    let index=existing.findIndex(r=>String(r[0]).toUpperCase()===code);
    if(index<0)index=existing.findIndex(r=>!r[0]);
    if(index<0)return out_('class-full');
    const row=index+2;
    const now=new Date();
    sheet.getRange(row,2).setValue(code);
    sheet.getRange(row,3).setValue(EXPECTED_GROUP);
    sheet.getRange(row,6).setValue(now);
    if(data.action==='visit'){
      const access=book.getSheetByName('Accesos')||book.insertSheet('Accesos');
      if(access.getLastRow()===0)access.appendRow(['Fecha','Código','Grupo','Evento']);
      const prev=access.getLastRow()>1?access.getRange(access.getLastRow(),1,1,2).getValues()[0]:null;
      if(!prev||String(prev[1])!==code||!(prev[0] instanceof Date)||now-prev[0]>60000){
        access.appendRow([now,code,EXPECTED_GROUP,'Acceso declarado desde web']);
      }
      return out_('ok');
    }
    const items=data.done;
    if(!items||typeof items!=='object'||Array.isArray(items)||Object.keys(items).length>MAX_DAYS)return out_('invalid-progress');
    const states=[];let passed=0,pending=0,stars=0;
    for(let d=1;d<=MAX_DAYS;d++){
      const it=items[String(d)];
      const status=it&&['done','pending','redo'].includes(it.status)?it.status:'';
      const n=Number(it&&it.stars||0);
      if(status==='done'){passed++;stars+=Number.isFinite(n)?Math.min(10,Math.max(0,n)):0;}
      if(status==='pending')pending++;
      states.push(status==='done'?'Superado':status==='pending'?'Pendiente':status==='redo'?'Revisar':'');
    }
    const safeText=x=>String(x||'').replace(/^[=+@]/,"'").slice(0,40);
    sheet.getRange(row,4,1,2).setValues([[safeText(data.theme),safeText(data.level)]]);
    sheet.getRange(row,7,1,3).setValues([[passed,pending,stars]]);
    sheet.getRange(row,10,1,24).setValues([states]);
    return out_('ok');
  }catch(err){
    console.error(err);
    return out_('error');
  }finally{if(lock)try{lock.releaseLock();}catch(e){}}
}
function out_(status){return ContentService.createTextOutput(status).setMimeType(ContentService.MimeType.TEXT);}
