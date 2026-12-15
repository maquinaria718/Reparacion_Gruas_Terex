/**
 * Seguimiento Reparación Grúas Terex — conexión de la app con Google Sheets y Google Drive.
 * Pegar en: Hoja de Google > Extensiones > Apps Script (reemplazar todo el contenido).
 * Luego: Implementar > Nueva implementación > Aplicación web
 *        Ejecutar como: Yo   |   Quién tiene acceso: Cualquier persona
 */
const HOJA_ID = '1bQvZoX_ECydSuj6PXG0azZYAJpQcEhCCUsThMlAq-7c'; // hoja Seguimiento Reparación Grúas Terex
const HOJA = 'TAREAS';
const HIST = 'HISTORIAL';
const INF = 'INFORMES';
const INF_COLS = ['ID','EQUIPO','MODELO','IMAGEN_MAQUINARIA','HOROMETRO','ESTATUS_EQUIPO','TIPO','FECHA_INICIO_REPARACION','FECHA_FIN_REPARACION','','ACTUALIZADO','TS'];
const TEC = 'TECNICOS';
const CARPETA = 'Reparación maquinaria industrial';      // carpeta principal en Mi unidad
const CARPETA_ID = '1MOOwdZWRo4tqAm3n7XXfQTsn6JEbGhv4';   // id de esa carpeta (si se borra, se busca por nombre)
const TIPO_DEFECTO = 'Grúas Terex';                        // tipo de equipo si la fila no indica otro
const ESTADOS = { OK: 'Todo bien', COR: 'Por corregir', CORR: 'Corregido', NA: 'No aplica' };
const CODIGOS = { 'Todo bien': 'OK', 'Por corregir': 'COR', 'Corregido': 'CORR', 'No aplica': 'NA' };
const TZ = 'America/Guatemala';

/** Ejecutar UNA vez desde el editor (botón ▶ Ejecutar) para dar permisos y preparar la hoja. */
function configurar() {
  const ss = SpreadsheetApp.openById(HOJA_ID);
  const sh = ss.getSheetByName(HOJA);
  if (!sh) throw new Error('No existe la hoja TAREAS');
  const n = Math.max(sh.getLastRow(), 2);
  sh.getRange(2, 8, n - 1, 8).setNumberFormat('@');   // ESTADO..ACTUALIZADO como texto
  sh.getRange(2, 16, n - 1, 1).setNumberFormat('0');  // TS
  sh.hideColumns(16);
  // Columna TIPO_EQUIPO: define la carpeta de fotos de cada equipo (Grúas Terex, Cosechadoras, ...)
  if (sh.getRange(1, 17).getValue() !== 'TIPO_EQUIPO') {
    sh.getRange(1, 17).setValue('TIPO_EQUIPO').setFontWeight('bold').setFontColor('#ffffff').setBackground('#212121');
  }
  const tipos = sh.getRange(2, 17, n - 1, 1).getValues();
  const ids = sh.getRange(2, 1, n - 1, 1).getValues();
  sh.getRange(2, 17, n - 1, 1).setValues(tipos.map((t, i) => [t[0] || (ids[i][0] ? TIPO_DEFECTO : '')]));
  hojaInf_();
  const f = sub_(carpeta_(), TIPO_DEFECTO);
  Logger.log('Listo. Fotos en: ' + f.getUrl());
}

/** Ejecutar una vez: agrega las columnas de fecha fin y revisiones. */
function actualizarHoja() {
  const sh = SpreadsheetApp.openById(HOJA_ID).getSheetByName(HOJA);
  sh.getRange(1, 9).setValue('FECHA_INICIO');
  const h = ['FECHA_FIN', 'REV_SUP_TALLER', 'REV_SUP_OPERACION', 'REV_CCAM'];
  sh.getRange(1, 18, 1, 4).setValues([h]).setFontWeight('bold').setFontColor('#ffffff').setBackground('#212121');
  sh.getRange(2, 18, Math.max(sh.getLastRow() - 1, 1), 4).setNumberFormat('@');
  const hi = SpreadsheetApp.openById(HOJA_ID).getSheetByName(HIST);
  hi.getRange(1, 8).setValue('FECHA_INICIO');
  hi.getRange(1, 13, 1, 4).setValues([h]).setFontWeight('bold').setFontColor('#ffffff').setBackground('#212121');
}

function doGet() {
  const sh = SpreadsheetApp.openById(HOJA_ID).getSheetByName(HOJA);
  const v = sh.getDataRange().getDisplayValues();
  const out = [];
  for (let i = 1; i < v.length; i++) {
    const r = v[i];
    if (!r[7]) continue;
    out.push({
      id: r[0], estado: CODIGOS[r[7]] || '', fecha: iso_(r[8]), fechaCorr: iso_(r[9]),
      mecanico: r[10], obs: r[11], foto: idDe_(r[12]), fotoDespues: idDe_(r[13]),
      ts: Number(String(r[15]).replace(/\D/g, '')) || 0,
      fechaFin: iso_(r[17]), revTaller: r[18] || '', revOper: r[19] || '', revCCAM: r[20] || ''
    });
  }
  const tareas = [];
  for (let i = 1; i < v.length; i++) {
    const r = v[i]; if (!r[0]) continue;
    tareas.push([r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[16] || TIPO_DEFECTO]);
  }
  const iv = hojaInf_().getDataRange().getDisplayValues(), informes = [];
  for (let i = 1; i < iv.length; i++) {
    const r = iv[i]; if (!r[0]) continue;
    informes.push({ id: r[0], equipo: r[1], modelo: r[2], imagen: idDe_(r[3]), horometro: r[4], estatus: r[5], tipo: r[6],
      fechaIni: iso_(r[7]), fechaFinRep: iso_(r[8]), ts: Number(String(r[11]).replace(/\D/g, '')) || 0 });
  }
  const tecnicos = hojaTec_().getRange('A2:A').getDisplayValues().map(x => String(x[0]).trim()).filter(String);
  return json_({ ok: true, tareas: tareas, tecnicos: tecnicos, registros: out, informes: informes, hora: Date.now() });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const d = JSON.parse(e.postData.contents);
    if (String(d.id).indexOf('INF-') === 0) return json_(guardarInforme_(d));
    const sh = SpreadsheetApp.openById(HOJA_ID).getSheetByName(HOJA);
    const ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(x => String(x[0]));
    const i = ids.indexOf(d.id);
    if (i < 0) return json_({ ok: false, error: 'Tarea no encontrada: ' + d.id });
    const fila = i + 2;
    const info = sh.getRange(fila, 1, 1, 17).getValues()[0]; // ID, EQUIPO, MODELO, SISTEMA, DESC, COMP, ORIGEN ... TIPO_EQUIPO(17)
    const ts = Number(d.ts) || Date.now();
    const tsHoja = Number(sh.getRange(fila, 16).getValue()) || 0;
    if (tsHoja > ts) return json_({ ok: true, ignorado: true }); // ya hay un registro más nuevo

    if (d.borrar) {
      sh.getRange(fila, 8, 1, 9).clearContent();
      sh.getRange(fila, 18, 1, 4).clearContent();
      historial_(info, 'Borrado', d, '', '');
      return json_({ ok: true });
    }
    const fotoId = subir_(d.foto, info, 'antes');
    const fotoDespuesId = subir_(d.fotoDespues, info, 'corregido');
    const ahora = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm');
    sh.getRange(fila, 8, 1, 9).setValues([[
      ESTADOS[d.estado] || '', dmy_(d.fecha), (d.estado === 'COR' || d.estado === 'CORR') ? dmy_(d.fechaCorr) : '',
      d.mecanico || '', d.obs || '', url_(fotoId), url_(fotoDespuesId), ahora, ts
    ]]);
    sh.getRange(fila, 18, 1, 4).setValues([[dmy_(d.fechaFin), d.revTaller || '', d.revOper || '', d.revCCAM || '']]);
    historial_(info, ESTADOS[d.estado], d, url_(fotoId), url_(fotoDespuesId));
    return json_({ ok: true, foto: fotoId, fotoDespues: fotoDespuesId });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// ---------- auxiliares ----------
function subir_(v, info, tipo) {
  if (!v) return '';
  if (!String(v).startsWith('data:')) return String(v).replace(/^drive:/, ''); // ya estaba en Drive
  const b64 = v.split(',')[1];
  const nombre = info[0] + '_' + tipo + '_' + Utilities.formatDate(new Date(), TZ, 'yyyyMMdd_HHmmss') + '.jpg';
  const blob = Utilities.newBlob(Utilities.base64Decode(b64), 'image/jpeg', nombre);
  // Reparación maquinaria industrial / <tipo de equipo> / <modelo - equipo>
  const f = sub_(sub_(carpeta_(), String(info[16] || TIPO_DEFECTO)), info[2] + ' - ' + info[1]).createFile(blob);
  f.setDescription(info[3] + ' | ' + info[4]);
  f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); // para ver la foto en la app
  return f.getId();
}
function hojaInf_() {
  const ss = SpreadsheetApp.openById(HOJA_ID);
  let sh = ss.getSheetByName(INF);
  if (!sh) {
    sh = ss.insertSheet(INF);
    sh.getRange(1, 1, 1, INF_COLS.length).setValues([INF_COLS]).setFontWeight('bold').setFontColor('#ffffff').setBackground('#212121');
    sh.getRange('A:L').setNumberFormat('@'); sh.setFrozenRows(1);
  }
  return sh;
}
function hojaTec_() {
  const ss = SpreadsheetApp.openById(HOJA_ID);
  let sh = ss.getSheetByName(TEC);
  if (!sh) {
    sh = ss.insertSheet(TEC);
    sh.getRange('A1').setValue('TECNICO').setFontWeight('bold').setFontColor('#ffffff').setBackground('#212121');
    sh.getRange('C1').setValue('Escriba un técnico por fila en la columna A. La app los muestra en la lista.');
    sh.setColumnWidth(1, 260); sh.setFrozenRows(1);
  }
  return sh;
}
/** Ejecutar una vez: crea TECNICOS y renombra columnas de INFORMES. */
function actualizarHoja2() {
  hojaTec_();
  const sh = hojaInf_();
  sh.getRange(1, 1, 1, INF_COLS.length).setValues([INF_COLS]).setFontWeight('bold').setFontColor('#ffffff').setBackground('#212121');
}
function guardarInforme_(d) {
  const sh = hojaInf_();
  const ids = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(x => String(x[0])) : [];
  let fila = ids.indexOf(d.id) + 2;
  if (fila < 2) fila = sh.getLastRow() + 1;
  const ts = Number(d.ts) || Date.now();
  const tsHoja = Number(sh.getRange(fila, 12).getValue()) || 0;
  if (tsHoja > ts) return { ok: true, ignorado: true };
  const info = [d.id, d.equipo, d.modelo, 'Informe', 'Imagen maquinaria'];
  info[16] = TIPO_DEFECTO;
  const img = subir_(d.imagen, info, 'maquinaria');
  sh.getRange(fila, 1, 1, 12).setValues([[d.id, String(d.equipo || ''), d.modelo || '', url_(img), String(d.horometro || ''), d.estatus || '',
    d.tipo || 'Reparación', dmy_(d.fechaIni), dmy_(d.fechaFinRep), '',
    Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm'), String(ts)]]);
  return { ok: true, imagen: img };
}
function carpeta_() {
  const p = PropertiesService.getScriptProperties();
  for (const id of [p.getProperty('CARPETA_ID'), CARPETA_ID]) {
    if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  }
  const it = DriveApp.getRootFolder().getFoldersByName(CARPETA);
  const f = it.hasNext() ? it.next() : DriveApp.getRootFolder().createFolder(CARPETA);
  p.setProperty('CARPETA_ID', f.getId());
  return f;
}
function sub_(padre, nombre) { const it = padre.getFoldersByName(nombre); return it.hasNext() ? it.next() : padre.createFolder(nombre); }
function historial_(info, estado, d, f1, f2) {
  SpreadsheetApp.openById(HOJA_ID).getSheetByName(HIST).appendRow([
    Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm'), info[0], info[1], info[2], info[3], info[4],
    estado, dmy_(d.fecha), d.mecanico || '', d.obs || '', f1, f2,
    dmy_(d.fechaFin), d.revTaller || '', d.revOper || '', d.revCCAM || ''
  ]);
}
function url_(id) { return id ? 'https://drive.google.com/file/d/' + id + '/view' : ''; }
function idDe_(u) { const m = String(u || '').match(/\/d\/([\w-]+)/); return m ? m[1] : ''; }
function dmy_(iso) { if (!iso) return ''; const p = String(iso).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(iso); }
function iso_(dmy) { const p = String(dmy || '').split('/'); return p.length === 3 ? p[2] + '-' + ('0' + p[1]).slice(-2) + '-' + ('0' + p[0]).slice(-2) : ''; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
