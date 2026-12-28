// Edita el video de la demo a partir de las tomas, con ffmpeg.
//
// Uso (desde la carpeta video/):
//   node editar.mjs es        → salida/demo-leads-es.mp4 (+ versión para plataformas)
//   node editar.mjs en        → salida/demo-leads-en.mp4 (+ versión para plataformas)
//
// Tomas que necesita en crudo/<es|en>/:
//   formulario.mp4 y formulario-tapado.mp4   las genera formulario.mjs
//   slack.png        el aviso en el canal
//   hubspot.png      la ficha del negocio
//   nota.png         la misma ficha, de cerca: la nota con la consulta
//   mail.png         el mail de bienvenida
//   lienzo.png       el workflow en n8n, ancho (se recorre con la cámara)
//
// Música: musica/fondo.mp3 si existe; si no, la sintetizada por musica.mjs.
// Las fuentes Segoe UI se copian solas desde Windows a trabajo/fonts/.

import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, existsSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

const lang = process.argv[2] || 'es';
const CONTACTO = { nombre: 'Martín Esperon', email: 'martin.esperon133@gmail.com' };
const W = 1920, H = 1080, FPS = 30;
const FONDO = '0x111827', ACENTO = '0xff6b5a', GRIS = '0x9ca3af';

// ─────────── Guion ───────────
// resaltar: recuadro sobre la toma, en píxeles de la imagen original
// tapar: mails de prueba. Se tapan en la versión para plataformas, porque
// Workana, Fiverr y Upwork podrían tomarlos como datos de contacto.
const GUION = {
  es: {
    salida: 'demo-leads-es.mp4', salidaPlataformas: 'demo-leads-es-workana-fiverr.mp4',
    hook: ['¿Copiás a mano cada consulta de tu web?', 'Mirá cómo se carga sola.'],
    form: { titulo: 'El cliente completa el formulario de tu web', sub: 'Vos no tenés que hacer nada más' },
    slack: { dur: 4.6, titulo: 'Tu equipo se entera al instante en Slack', sub: 'Con la prioridad calculada según presupuesto y plazo', resaltar: { x: 134, y: 90, w: 506, h: 54 }, tapar: [{ x: 200, y: 222, w: 640, h: 44, c: '0x363c43' }] },
    hubspot: { dur: 2.8, durNota: 3.4, titulo: 'El contacto y el negocio ya están en HubSpot', sub: 'Con la consulta completa, y sin contactos duplicados', resaltar: { x: 420, y: 361, w: 790, h: 243 } },
    mail: { dur: 4.2, titulo: 'Y el cliente recibe una respuesta en el momento', sub: 'Antes de que le escriba a la competencia', tapar: [{ x: 278, y: 112, w: 296, h: 30, c: '0xd6dae0' }, { x: 114, y: 146, w: 304, h: 30, c: '0xd6dae0' }] },
    lienzo: { dur: 6, titulo: 'Todo corre solo, sin copiar y pegar', sub: 'Automatización hecha con n8n' },
    rescate: { dur: 4.4, titulo: 'Y si el CRM falla, no se pierde nada', sub: 'Los datos llegan igual por Slack' },
    apps: ['Funciona con las apps que ya usás', 'HubSpot  ·  Slack  ·  Gmail  ·  WhatsApp  ·  Google Sheets', 'WordPress  ·  Pipedrive  ·  Notion  ·  y cientos más'],
    cierre: ['Lo adapto a tu negocio', 'Inmobiliarias  ·  Agencias  ·  Estudios  ·  Servicios', 'Escribime y lo vemos', 'Automatizaciones a medida con n8n'],
    cierrePlataformas: 'Escribime por acá y lo vemos',
  },
  en: {
    salida: 'demo-leads-en.mp4', salidaPlataformas: 'demo-leads-en-upwork-fiverr.mp4',
    hook: ['Still copying website leads by hand?', 'Watch them file themselves.'],
    form: { titulo: 'A client fills in the form on your website', sub: "That's it. You don't have to do anything else" },
    slack: { dur: 4.6, titulo: 'Your team knows right away on Slack', sub: 'With a priority based on budget and timeline', resaltar: { x: 134, y: 90, w: 470, h: 54 }, tapar: [{ x: 200, y: 222, w: 580, h: 44, c: '0x363c43' }] },
    hubspot: { dur: 2.8, durNota: 3.4, titulo: 'The contact and the deal are already in HubSpot', sub: 'With the full message, and no duplicate contacts', resaltar: { x: 420, y: 361, w: 790, h: 243 } },
    mail: { dur: 4.2, titulo: 'And the client gets a reply on the spot', sub: 'Before they reach out to a competitor', tapar: [{ x: 266, y: 112, w: 300, h: 30, c: '0xd6dae0' }, { x: 114, y: 146, w: 304, h: 30, c: '0xd6dae0' }] },
    lienzo: { dur: 6, titulo: 'It all runs on its own, no copy-paste', sub: 'Automation built with n8n' },
    rescate: { dur: 4.4, titulo: 'And if the CRM fails, nothing is lost', sub: 'The details still arrive on Slack' },
    apps: ['Works with the apps you already use', 'HubSpot  ·  Slack  ·  Gmail  ·  WhatsApp  ·  Google Sheets', 'WordPress  ·  Pipedrive  ·  Notion  ·  and hundreds more'],
    cierre: ["I'll tailor it to your business", 'Real estate  ·  Agencies  ·  Studios  ·  Services', "Message me and let's talk", 'Custom automations with n8n'],
    cierrePlataformas: "Message me here and let's talk",
  },
};
const g = GUION[lang] || (console.error('Idioma: es | en'), process.exit(1));

// ─────────── Preparación ───────────
mkdirSync(join('trabajo', 'fonts'), { recursive: true });
for (const f of ['segoeui.ttf', 'segoeuib.ttf']) {
  const destino = join('trabajo', 'fonts', f);
  if (!existsSync(destino)) copyFileSync(join(process.env.WINDIR || 'C:\\Windows', 'Fonts', f), destino);
}
const crudo = (f) => join('crudo', lang, f);
const tmp = join('trabajo', 'tmp-' + lang);
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });
mkdirSync('salida', { recursive: true });

const ffmpeg = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
const medir = (archivo) => {
  const [w, h, dur] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'default=nw=1:nk=1', archivo]).toString().trim().split(/\s+/).map(Number);
  return { w, h, dur };
};

let nTexto = 0;
// El texto va en un archivo para no tener problemas con acentos y comillas
function texto(t, { size, y, color = 'white', bold = true }) {
  const archivo = join(tmp, `t${nTexto++}.txt`).replace(/\\/g, '/');
  writeFileSync(archivo, t, 'utf8');
  return `drawtext=fontfile=trabajo/fonts/${bold ? 'segoeuib' : 'segoeui'}.ttf:textfile=${archivo}:fontsize=${size}:fontcolor=${color}:x=(w-text_w)/2:y=${y}`;
}
const encabezado = (e) => [texto(e.titulo, { size: 58, y: 48 }), texto(e.sub, { size: 34, y: 128, color: ACENTO, bold: false })].join(',');
const fades = (dur, { entra = true, sale = true } = {}) => [
  entra && `fade=t=in:st=0:d=0.3:c=${FONDO}`, sale && `fade=t=out:st=${(dur - 0.3).toFixed(2)}:d=0.3:c=${FONDO}`,
].filter(Boolean).join(',') || 'null';
const fondo = (dur) => ['-f', 'lavfi', '-t', String(dur), '-i', `color=c=${FONDO}:s=${W}x${H}:r=${FPS}`];

let nSegmento = 0;
function render(nombre, args, dur) {
  const salida = join(tmp, `${String(nSegmento++).padStart(2, '0')}-${nombre}.mp4`);
  ffmpeg(...args, '-t', String(dur), '-r', String(FPS), '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-an', salida);
  console.log(`✔ ${lang} ${nombre} (${dur.toFixed(1)} s)`);
  return salida;
}

// Tapa las zonas indicadas con una barra lisa: lo que queda bajo un desenfoque se puede adivinar
function difuminado(zonas) {
  if (!zonas?.length) return '[0:v]null[limpio];';
  let s = `[0:v]format=yuv444p,split=${zonas.length + 1}[base]${zonas.map((_, i) => `[z${i}]`).join('')};`;
  zonas.forEach((z, i) => { s += `[z${i}]crop=${z.w}:${z.h}:${z.x}:${z.y},drawbox=x=0:y=0:w=iw:h=ih:t=fill:color=${z.c}[b${i}];`; });
  let actual = '[base]';
  zonas.forEach((z, i) => { s += `${actual}[b${i}]overlay=${z.x}:${z.y}[o${i}];`; actual = `[o${i}]`; });
  return `${s}${actual}null[limpio];`;
}

const CAJA = { w: 1720, h: 840, y: 200 };
const encajar = (w, h) => {
  const s = Math.min(CAJA.w / w, CAJA.h / h);
  const ancho = Math.round(w * s / 2) * 2, alto = Math.round(h * s / 2) * 2;
  return { s, w: ancho, h: alto, x: Math.round((W - ancho) / 2), y: CAJA.y + Math.round((CAJA.h - alto) / 2) };
};
const marco = (c) => `drawbox=x=${c.x - 3}:y=${c.y - 3}:w=${c.w + 6}:h=${c.h + 6}:color=white@0.25:t=3`;

// ─────────── Escenas ───────────
function placa(nombre, lineas, dur) {
  return render(nombre, [...fondo(dur), '-vf', `${lineas.map((l) => texto(l.t, l)).join(',')},${fades(dur)}`], dur);
}

// Captura fija: entra deslizándose y después aparece el recuadro
function captura(nombre, archivo, e, tapar, fundidos = {}) {
  const m = medir(crudo(archivo)), c = encajar(m.w, m.h), r = e.resaltar;
  const entra = fundidos.entra === false ? `${c.y}` : `${c.y}+60*pow(max(0\\,1-t/0.45)\\,3)`;
  const recuadro = r ? `,drawbox=x=${Math.round(c.x + r.x * c.s)}:y=${Math.round(c.y + r.y * c.s)}:w=${Math.round(r.w * c.s)}:h=${Math.round(r.h * c.s)}:color=${ACENTO}:t=5:enable='gte(t,1.3)'` : '';
  const filtro = `${difuminado(tapar ? e.tapar : null)}[limpio]scale=${c.w}:${c.h}:flags=lanczos,pad=iw+6:ih+6:3:3:color=0x4b5563[c];`
    + `[1:v][c]overlay=x=${c.x - 3}:y='${entra}-3':eval=frame${recuadro},${encabezado(e)},${fades(e.dur, fundidos)}[out]`;
  return render(nombre, ['-loop', '1', '-framerate', String(FPS), '-t', String(e.dur), '-i', crudo(archivo), ...fondo(e.dur), '-filter_complex', filtro, '-map', '[out]'], e.dur);
}

// Formulario: se corta justo después de tocar "Enviar"
const VELOCIDAD = 1.6;
function formulario(tapar) {
  const m = medir(crudo('formulario.mp4')), c = encajar(m.w, m.h);
  const dur = (m.dur - 1.85) / VELOCIDAD;
  const filtro = `[0:v]setpts=PTS/${VELOCIDAD},fps=${FPS},scale=${c.w}:${c.h}:flags=lanczos[c];`
    + `[1:v][c]overlay=${c.x}:${c.y}:eof_action=repeat,${marco(c)},${encabezado(g.form)},${fades(dur)}[out]`;
  return render(tapar ? 'formulario-difuminado' : 'formulario', ['-i', crudo(tapar ? 'formulario-tapado.mp4' : 'formulario.mp4'), ...fondo(dur), '-filter_complex', filtro, '-map', '[out]'], dur);
}

// n8n: la cámara recorre el workflow de izquierda a derecha
function lienzo() {
  const e = g.lienzo, m = medir(crudo('lienzo.png'));
  const alto = 720, ancho = Math.round(alto * CAJA.w / 760 / 2) * 2, c = { w: CAJA.w, h: 760, x: 100, y: 240 };
  const p = `min(1\\,max(0\\,(t-0.7)/${e.dur - 1.6}))`;
  const filtro = `[0:v]crop=${ancho}:${alto}:x='(${m.w - ancho})*(${p})*(${p})*(3-2*(${p}))':y=0,scale=${c.w}:${c.h}:flags=lanczos[c];`
    + `[1:v][c]overlay=${c.x}:${c.y},${marco(c)},${encabezado(e)},${fades(e.dur)}[out]`;
  return render('n8n', ['-loop', '1', '-framerate', String(FPS), '-t', String(e.dur), '-i', crudo('lienzo.png'), ...fondo(e.dur), '-filter_complex', filtro, '-map', '[out]'], e.dur);
}

// n8n: acercamiento a la rama que rescata el lead
function rescate() {
  const e = g.rescate, r = { x: 1890, y: 170, w: 1400, h: 684 }, c = encajar(r.w, r.h);
  const caja = { x: 1930, y: 528, w: 940, h: 316 };
  const filtro = `[0:v]crop=${r.w}:${r.h}:${r.x}:${r.y},scale=${c.w}:${c.h}:flags=lanczos[c];[1:v][c]overlay=${c.x}:${c.y},${marco(c)},`
    + `drawbox=x=${Math.round(c.x + (caja.x - r.x) * c.s)}:y=${Math.round(c.y + (caja.y - r.y) * c.s)}:w=${Math.round(caja.w * c.s)}:h=${Math.round(caja.h * c.s)}:color=${ACENTO}:t=5:enable='gte(t,1)',${encabezado(e)},${fades(e.dur)}[out]`;
  return render('rescate', ['-loop', '1', '-framerate', String(FPS), '-t', String(e.dur), '-i', crudo('lienzo.png'), ...fondo(e.dur), '-filter_complex', filtro, '-map', '[out]'], e.dur);
}

// ─────────── Armado: versión normal y versión para plataformas ───────────
const igual = (s) => ({ normal: s, plataformas: s });
const doble = (fn) => ({ normal: fn(false), plataformas: fn(true) });

const partes = [
  igual(placa('hook', [{ t: g.hook[0], size: 78, y: 400 }, { t: g.hook[1], size: 46, y: 530, color: ACENTO, bold: false }], 3.3)),
  doble(formulario),
  doble((t) => captura(t ? 'slack-difuminado' : 'slack', 'slack.png', g.slack, t)),
  // La ficha completa y, con un corte directo, el acercamiento a la consulta
  igual(captura('hubspot', 'hubspot.png', g.hubspot, false, { sale: false })),
  igual(captura('hubspot-nota', 'nota.png', { ...g.hubspot, dur: g.hubspot.durNota, resaltar: null }, false, { entra: false })),
  doble((t) => captura(t ? 'mail-difuminado' : 'mail', 'mail.png', g.mail, t)),
  igual(lienzo()),
  igual(rescate()),
  igual(placa('apps', [
    { t: g.apps[0], size: 76, y: 330 },
    { t: g.apps[1], size: 44, y: 500, color: ACENTO, bold: false },
    { t: g.apps[2], size: 44, y: 575, color: ACENTO, bold: false },
  ], 4)),
  {
    // Con mail: YouTube y GitHub. Sin contacto: las plataformas prohíben compartirlo.
    normal: placa('cierre-contacto', [
      { t: g.cierre[0], size: 84, y: 230 }, { t: g.cierre[1], size: 42, y: 370, color: GRIS, bold: false },
      { t: g.cierre[2], size: 52, y: 500, color: ACENTO }, { t: CONTACTO.nombre, size: 60, y: 660 },
      { t: CONTACTO.email, size: 42, y: 750, color: GRIS, bold: false }, { t: g.cierre[3], size: 30, y: 950, color: GRIS, bold: false },
    ], 5),
    plataformas: placa('cierre-plataformas', [
      { t: g.cierre[0], size: 84, y: 260 }, { t: g.cierre[1], size: 42, y: 400, color: GRIS, bold: false },
      { t: g.cierrePlataformas, size: 52, y: 540, color: ACENTO }, { t: CONTACTO.nombre, size: 60, y: 700 },
      { t: g.cierre[3], size: 30, y: 950, color: GRIS, bold: false },
    ], 5),
  },
];

// ─────────── Unir y poner música ───────────
const TEMA = join('musica', 'fondo.mp3');
let musica = join('trabajo', 'musica.wav'), entrada = 1.5;
if (existsSync(TEMA)) {
  musica = join(tmp, 'musica-fondo.wav');
  entrada = 0.3; // el tema ya tiene su propia entrada
  ffmpeg('-t', '60', '-i', TEMA, '-af', 'loudnorm=I=-18:TP=-2:LRA=11', '-ar', '44100', musica);
} else if (!existsSync(musica)) execFileSync('node', ['musica.mjs'], { stdio: 'inherit' });

for (const [version, archivo] of [['normal', g.salida], ['plataformas', g.salidaPlataformas]]) {
  const lista = join(tmp, `lista-${version}.txt`), mudo = join(tmp, `mudo-${version}.mp4`), final = join('salida', archivo);
  writeFileSync(lista, partes.map((p) => `file '${p[version].split(/[\\/]/).pop()}'`).join('\n'));
  ffmpeg('-f', 'concat', '-safe', '0', '-i', lista, '-c', 'copy', mudo);
  const { dur } = medir(mudo);
  ffmpeg('-i', mudo, '-i', musica, '-filter_complex', `[1:a]atrim=0:${dur.toFixed(2)},afade=t=in:d=${entrada},afade=t=out:st=${(dur - 3).toFixed(2)}:d=3[a]`,
    '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', final);
  console.log(`🎬 ${final} (${dur.toFixed(1)} s)`);
}
