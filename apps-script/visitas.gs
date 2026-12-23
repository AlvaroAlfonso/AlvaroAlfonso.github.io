/**
 * Registro de visitas del portafolio.
 * Es un proyecto aparte: no reemplaza ni modifica el script del formulario.
 *
 * 1. Pega el ID de tu Google Sheet en ID_HOJA.
 * 2. Ejecuta "configurar" una sola vez.
 * 3. Implementa como aplicación web (Ejecutar como: Yo. Acceso: Cualquier persona).
 */
const ID_HOJA = 'PEGA_AQUI_EL_ID_DE_TU_HOJA';
const VISITAS = 'Visitas';
const RESUMEN = 'Resumen';
const TITULOS = ['Fecha', 'Hora', 'Duración (s)', 'Origen', 'Enlace (ref)', 'Dispositivo', 'Páginas', 'Descargó CV', 'Abrió agenda', 'ID'];
const MAX_FILAS = 20000;

function configurar() {
  const libro = SpreadsheetApp.openById(ID_HOJA);
  if (libro.getSheetByName(VISITAS) || libro.getSheetByName(RESUMEN)) {
    throw new Error('Ya existe una pestaña "Visitas" o "Resumen". No se cambió nada.');
  }

  const v = libro.insertSheet(VISITAS, libro.getNumSheets());
  v.getRange(1, 1, 1, TITULOS.length).setValues([TITULOS]).setFontWeight('bold');
  v.setFrozenRows(1);
  v.getRange('A2:A').setNumberFormat('dd/mm/yyyy');
  v.getRange('B2:B').setNumberFormat('hh:mm am/pm');
  v.hideColumns(10);

  const r = libro.insertSheet(RESUMEN, libro.getNumSheets());
  r.getRange('A1').setValue('Visitas de más de 20 segundos').setFontWeight('bold').setFontSize(14);
  const datos = [
    ['Hoy', '=COUNTIFS(Visitas!A2:A;">="&TODAY())'],
    ['Últimos 7 días', '=COUNTIFS(Visitas!A2:A;">="&TODAY()-6)'],
    ['Este mes', '=COUNTIFS(Visitas!A2:A;">="&EOMONTH(TODAY();-1)+1)'],
    ['Total', '=COUNT(Visitas!A2:A)'],
    ['Tiempo promedio (segundos)', '=IFERROR(ROUND(AVERAGE(Visitas!C2:C));0)'],
    ['Descargaron el CV', '=COUNTIF(Visitas!H2:H;"Sí")'],
    ['Abrieron la agenda', '=COUNTIF(Visitas!I2:I;"Sí")'],
    ['Última visita', '=IF(COUNT(Visitas!A2:A)=0;"Sin visitas";MAX(Visitas!A2:A))']
  ];
  datos.forEach(([texto, formula], i) => {
    r.getRange(3 + i, 1).setValue(texto);
    r.getRange(3 + i, 2).setFormula(formula).setHorizontalAlignment('right');
  });
  r.getRange('B10').setNumberFormat('dd/mm/yyyy hh:mm am/pm');

  r.getRange('A13').setFormula('=IF(COUNT(Visitas!A2:A)=0;"Origen";QUERY(Visitas!A2:J;"select D, count(A) where A is not null group by D order by count(A) desc label D \'Origen\', count(A) \'Visitas\'";0))');
  r.getRange('D13').setFormula('=IF(COUNTIF(Visitas!E2:E;"?*")=0;"Enlace enviado";QUERY(Visitas!A2:J;"select E, count(A), max(C) where E is not null and E <> \'\' group by E order by count(A) desc label E \'Enlace enviado\', count(A) \'Visitas\', max(C) \'Mayor duración (s)\'";0))');
  r.getRange('A13:F13').setFontWeight('bold');

  // Últimos 30 días para la gráfica
  r.getRange('H2:I2').setValues([['Día', 'Visitas']]).setFontWeight('bold');
  const dias = [];
  for (let i = 0; i < 30; i++) {
    const fila = 3 + i;
    dias.push(['=TODAY()-' + (29 - i), '=COUNTIFS(Visitas!A$2:A;">="&H' + fila + ';Visitas!A$2:A;"<"&H' + fila + '+1)']);
  }
  r.getRange('H3:I32').setFormulas(dias);
  r.getRange('H3:H32').setNumberFormat('dd/mm');
  r.setColumnWidth(1, 210);
  r.setColumnWidth(2, 170);
  r.setColumnWidth(4, 150);
  r.insertChart(r.newChart()
    .setChartType(Charts.ChartType.COLUMN)
    .addRange(r.getRange('H2:I32'))
    .setNumHeaders(1)
    .setPosition(2, 11, 0, 0)
    .setOption('title', 'Visitas por día, últimos 30 días')
    .setOption('legend', { position: 'none' })
    .setOption('colors', ['#3B82F6'])
    .build());

  Logger.log('Listo. Zona horaria de tu hoja: ' + libro.getSpreadsheetTimeZone());
}

// Permite comprobar que la implementación es pública, sin escribir nada
function doGet() {
  return ContentService.createTextOutput('Registro de visitas activo');
}

function doPost(e) {
  const candado = LockService.getScriptLock();
  try {
    const d = JSON.parse(e.postData.contents);
    if (!/^[a-z0-9]{10,30}$/.test(d.id)) return respuesta('ignorado');
    const segundos = Math.min(Math.round(Number(d.segundos)), 1800);
    if (!(segundos >= 20)) return respuesta('ignorado');

    candado.waitLock(10000);
    const hoja = SpreadsheetApp.openById(ID_HOJA).getSheetByName(VISITAS);
    const ultima = hoja.getLastRow();
    const previa = ultima > 1
      ? hoja.getRange(2, 10, ultima - 1, 1).createTextFinder(d.id).matchEntireCell(true).findNext()
      : null;
    const paginas = limpiar((Array.isArray(d.paginas) ? d.paginas : []).join(', '), 120);
    const cv = d.cv === true ? 'Sí' : 'No';
    const agenda = d.agenda === true ? 'Sí' : 'No';

    if (previa) {
      const fila = previa.getRow();
      // Un aviso atrasado no debe reducir la duración
      if (segundos < hoja.getRange(fila, 3).getValue()) return respuesta('ok');
      hoja.getRange(fila, 3).setValue(segundos);
      hoja.getRange(fila, 5).setValue(limpiar(d.enlace, 40));
      hoja.getRange(fila, 7, 1, 3).setValues([[paginas, cv, agenda]]);
    } else if (ultima < MAX_FILAS) {
      const ahora = new Date();
      hoja.getRange(ultima + 1, 1, 1, TITULOS.length).setValues([[
        ahora, ahora, segundos, limpiar(d.origen, 60), limpiar(d.enlace, 40),
        limpiar(d.dispositivo, 20), paginas, cv, agenda, d.id
      ]]);
    }
    return respuesta('ok');
  } catch (error) {
    console.error(error);
    return respuesta('error');
  } finally {
    candado.releaseLock();
  }
}

// La dirección es pública: se recorta el texto y se impide que entre como fórmula
function limpiar(texto, largo) {
  return String(texto || '').replace(/[^\p{L}\p{N} .,_-]/gu, '').replace(/^[-\s]+/, '').slice(0, largo);
}

function respuesta(texto) {
  return ContentService.createTextOutput(texto);
}
