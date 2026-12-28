// Graba el formulario web mientras se completa y se envía, cuadro por cuadro
// (queda más nítido que una grabación de pantalla).
//
// Uso (desde la raíz del proyecto):
//   npm i --no-save playwright-core
//   DEMO_EMAIL=tu-mail-de-prueba@gmail.com node video/formulario.mjs es|en [tapado|sin-enviar]
//
// OJO: el envío es real. Crea un lead en HubSpot, avisa por Slack y manda el mail.
// Deja la toma en video/crudo/<idioma>/formulario.mp4
// Con "tapado" graba lo mismo con una barra lisa sobre el mail y SIN enviar (formulario-tapado.mp4),
// para la versión del video que va a Workana, Fiverr y Upwork.
// Ahí el mail es inventado: un desenfoque se puede adivinar. No necesita DEMO_EMAIL.
// Con "sin-enviar" repite la toma normal sin crear otro lead.

import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const lang = process.argv[2] || 'es';
const tapado = process.argv[3] === 'tapado';
const enviar = !process.argv[3];
const nombre = tapado ? 'formulario-tapado' : 'formulario';
const aqui = dirname(fileURLToPath(import.meta.url));
const N8N = (process.env.N8N_URL || 'http://localhost:5678').replace(/\/$/, '');
const [usuario, dominio] = (tapado ? 'demo-barra-lisa@ejemplo.com' : process.env.DEMO_EMAIL || '').split('@');
if (!dominio) { console.error('Falta DEMO_EMAIL (el mail de bienvenida se manda de verdad).'); process.exit(1); }

const LEAD = {
  es: { ruta: 'contacto', nombre: 'Valentina Ríos', email: `${usuario}+valentina@${dominio}`, telefono: '11 5555-0182', empresa: 'Rivera Propiedades', servicio: 'Automatización de procesos', presupuesto: 'Más de USD 2.000', plazo: 'Lo antes posible', mensaje: 'Recibimos muchas consultas por la web y las cargamos a mano.' },
  en: { ruta: 'contact-us', nombre: 'Olivia Bennett', email: `${usuario}+olivia@${dominio}`, telefono: '(555) 010-0182', empresa: 'Lakeside Homes', servicio: 'Process automation', presupuesto: 'Over $2,000', plazo: 'As soon as possible', mensaje: 'We get a lot of website inquiries and enter them by hand.' },
}[lang];

const cuadros = join(aqui, 'trabajo', `${nombre}-${lang}`);
const destino = join(aqui, 'crudo', lang);
rmSync(cuadros, { recursive: true, force: true });
mkdirSync(cuadros, { recursive: true });
mkdirSync(destino, { recursive: true });

const navegador = await chromium.launch({ channel: 'chrome' });
const pagina = await navegador.newPage({ viewport: { width: 430, height: 800 }, deviceScaleFactor: 2.5, locale: lang === 'es' ? 'es-AR' : 'en-US',
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36' });

const lista = [];
async function cuadro(segundos = 1 / 30) {
  const archivo = `${String(lista.length).padStart(4, '0')}.png`;
  await pagina.screenshot({ path: join(cuadros, archivo), caret: 'initial' });
  lista.push([archivo, segundos]);
}
// Desplaza de a poco hasta dejar el campo a la vista
async function mostrar(campo) {
  const falta = await campo.evaluate((e) => {
    const max = document.documentElement.scrollHeight - innerHeight - scrollY;
    return Math.max(-scrollY, Math.min(max, e.getBoundingClientRect().top - innerHeight * 0.45));
  });
  if (falta < 30) return;
  const PASOS = 10; let hecho = 0;
  for (let i = 1; i <= PASOS; i++) {
    const t = i / PASOS, hasta = falta * (t * t * (3 - 2 * t));
    await pagina.evaluate((d) => scrollBy(0, d), hasta - hecho);
    hecho = hasta;
    await cuadro();
  }
}

await pagina.goto(`${N8N}/form/${LEAD.ruta}`, { waitUntil: 'networkidle' });
await pagina.evaluate(() => document.querySelectorAll('input, textarea').forEach((e) => { e.spellcheck = false; }));
if (tapado) await pagina.addStyleTag({ content: '[name="field-1"] { color: transparent !important; caret-color: transparent; background: linear-gradient(#d6dae0, #d6dae0) no-repeat 12px center / var(--barra, 0) 14px #fff !important; }' });
await cuadro(0.8);
for (const [i, clave] of ['nombre', 'email', 'telefono', 'empresa', 'servicio', 'presupuesto', 'plazo', 'mensaje'].entries()) {
  const campo = pagina.locator(`[name="field-${i}"]`);
  await mostrar(campo);
  if (['servicio', 'presupuesto', 'plazo'].includes(clave)) {
    await campo.focus();
    await cuadro(0.15);
    await campo.selectOption({ label: LEAD[clave] });
    await cuadro(0.45);
  } else {
    await campo.click();
    for (const [n, letra] of [...LEAD[clave]].entries()) {
      await pagina.keyboard.type(letra);
      if (tapado && clave === 'email') await campo.evaluate((e, ancho) => e.style.setProperty('--barra', `${Math.min(ancho, e.clientWidth - 24)}px`), (n + 1) * 7);
      await cuadro();
    }
    await cuadro(0.15);
  }
}
const boton = pagina.locator('button[type="submit"], #submit-btn').first();
await mostrar(boton);
await cuadro(0.5);
if (enviar) {
  await boton.click();
  await pagina.waitForFunction(() => /gracias|thank you/i.test(document.body.innerText), null, { timeout: 20000 });
  await pagina.evaluate(() => scrollTo(0, 0));
}
await pagina.waitForTimeout(400);
await cuadro(1.8);
await navegador.close();

const guion = lista.map(([a, s]) => `file '${a}'\nduration ${s.toFixed(4)}`).join('\n') + `\nfile '${lista.at(-1)[0]}'\n`;
writeFileSync(join(cuadros, 'lista.txt'), guion);
const salida = join(destino, `${nombre}.mp4`);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', join(cuadros, 'lista.txt'), '-vf', 'fps=30,crop=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p', '-c:v', 'libx264', '-crf', '14', salida], { stdio: 'inherit' });
console.log(`✔ ${salida} (${lista.reduce((t, [, s]) => t + s, 0).toFixed(1)} s)`);
