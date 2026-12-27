// Prueba el workflow completo dentro de n8n, con HubSpot, Slack y Gmail simulados en esta PC.
//
// Uso (con n8n levantado y el .env completo):
//   node pruebas/integracion.mjs es
//   node pruebas/integracion.mjs en
//
// Sube una copia temporal y al terminar la borra. No manda mails ni crea datos en ninguna cuenta.

import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
process.loadEnvFile(join(raiz, '.env'));
const lang = process.argv[2] === 'en' ? 'en' : 'es';
const base = (process.env.N8N_URL || 'http://localhost:5678').replace(/\/$/, '');
const sufijo = randomBytes(4).toString('hex');
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
async function api(metodo, ruta, cuerpo) {
  const r = await fetch(`${base}/api/v1${ruta}`, { method: metodo, headers: { 'X-N8N-API-KEY': process.env.N8N_API_KEY, 'Content-Type': 'application/json' }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  const texto = await r.text();
  if (!r.ok) throw new Error(`${metodo} ${ruta} → ${r.status}: ${texto.slice(0, 300)}`);
  return texto ? JSON.parse(texto) : {};
}

// ── Servicios simulados. El caso va en el mail: "nohubspot.noslack@…" hace fallar esos dos ──
const llamadas = [];
const simulado = createServer(async (req, res) => {
  let crudo = '';
  for await (const parte of req) crudo += parte;
  const cuerpo = JSON.parse(crudo || '{}');
  const [, caso, servicio] = req.url.split('/');
  llamadas.push({ caso, servicio, cuerpo });
  const falla = caso.split('.').includes('no' + servicio);
  res.writeHead(falla ? 400 : 200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(falla ? { message: 'caido_a_proposito' } : { results: servicio === 'buscar' ? [] : [{ id: '55' }], id: '77' }));
});
await new Promise((r) => simulado.listen(0, r));

const original = JSON.parse(readFileSync(join(raiz, lang === 'es' ? 'workflows/es/workflow-leads-crm.json' : 'workflows/en/leads-crm-workflow.json'), 'utf8'));
const preparar = original.nodes.find((n) => n.type.endsWith('.code')).name;
const formulario = original.nodes.find((n) => n.type.endsWith('.formTrigger'));
const servicioDe = (url) => (url.includes('/contacts/') ? 'hubspot' : url.endsWith('/search') ? 'buscar' : url.endsWith('/deals') ? 'negocio' : 'nota');
for (const n of original.nodes) {
  const p = n.parameters;
  const enviar = (servicio, jsonBody) => {
    n.type = 'n8n-nodes-base.httpRequest';
    n.typeVersion = 4.2;
    n.parameters = { method: 'POST', url: `=http://host.docker.internal:${simulado.address().port}/{{ $('${preparar}').first().json.email.split('@')[0] }}/${servicio}`, sendBody: true, specifyBody: 'json', jsonBody, options: {} };
  };
  if (n.type.endsWith('.httpRequest')) enviar(servicioDe(p.url), p.jsonBody);
  else if (n.type.endsWith('.slack')) enviar('slack', `={{ JSON.stringify({ text: ${p.text.slice(3, -2)} }) }}`);
  else if (n.type.endsWith('.gmail')) enviar('mail', '={{ JSON.stringify({ para: $json.mailPara, html: $json.mailHtml }) }}');
  if (n.retryOnFail) n.waitBetweenTries = 200;
}
const primero = original.connections[formulario.name].main[0][0].node;
Object.assign(formulario, { type: 'n8n-nodes-base.webhook', typeVersion: 2, webhookId: randomUUID(), parameters: { path: `temp-${sufijo}`, httpMethod: 'POST', responseMode: 'onReceived' } });
original.nodes.push({ id: randomUUID(), name: 'Abrir', type: 'n8n-nodes-base.code', typeVersion: 2, position: [110, -160], parameters: { jsCode: 'return [{ json: $input.first().json.body }];' } });
original.connections[formulario.name].main = [[{ node: 'Abrir', type: 'main', index: 0 }]];
original.connections.Abrir = { main: [[{ node: primero, type: 'main', index: 0 }]] };

const LARGO = 'inicio ' + 'x'.repeat(2500) + ' final';
const veces = (caso, servicio) => llamadas.filter((l) => l.caso === caso && l.servicio === servicio).length;
const slack = (caso) => llamadas.find((l) => l.caso === caso && l.servicio === 'slack')?.cuerpo.text ?? '';
let fallas = 0;
const controlar = (nombre, ok, detalle = '') => { if (!ok) fallas++; console.log(`${ok ? '✔' : '✖'} [${lang}] ${nombre}${ok ? '' : `  ${detalle}`}`); };

let wf;
try {
  wf = await api('POST', '/workflows', { name: `TEMP integración leads ${lang} ${sufijo} (borrar)`, nodes: original.nodes, connections: original.connections, settings: { executionOrder: 'v1' } });
  await api('POST', `/workflows/${wf.id}/activate`);
  await dormir(2500);
  const casos = { normal: LARGO, links: 'https://www.a.com y https://www.b.com', spam: `https://a.com https://b.com https://c.com ${LARGO}`, nohubspot: LARGO, nonota: LARGO, nomail: 'hola', noslack: 'hola', 'nohubspot.noslack': 'hola', 'spam.noslack': 'http://a.com http://b.com http://c.com' };
  await Promise.all(Object.entries(casos).map(([caso, mensaje]) => fetch(`${base}/webhook/temp-${sufijo}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombre: 'Ana Prueba', email: `${caso}@example.com`, servicio: 'Otro', mensaje }) })));
  let ejecuciones = [];
  for (let i = 0; i < 40; i++) {
    await dormir(500);
    ejecuciones = (await api('GET', `/executions?workflowId=${wf.id}&limit=50&includeData=true`)).data;
    if (ejecuciones.length === Object.keys(casos).length && ejecuciones.every((e) => e.finished || e.status === 'error')) break;
  }
  const error = (caso) => { const e = ejecuciones.find((x) => JSON.stringify(x.data.resultData.runData[preparar]).includes(`"${caso}@example.com"`)); return e?.status === 'error' ? e.data.resultData.error.message : null; };

  controlar('caso normal: contacto, negocio, nota, mail y Slack, una vez cada uno', ['hubspot', 'negocio', 'nota', 'mail', 'slack'].every((s) => veces('normal', s) === 1) && error('normal') === null && !slack('normal').includes('⚠️'), JSON.stringify([slack('normal'), error('normal')]));
  controlar('dos links completos no son spam', veces('links', 'hubspot') === 1 && veces('links', 'mail') === 1);
  controlar('el posible spam se avisa completo, sin HubSpot ni mail', slack('spam').includes('🗑️') && slack('spam').includes(LARGO) && veces('spam', 'hubspot') === 0 && veces('spam', 'mail') === 0);
  controlar('sin HubSpot, Slack recibe el mensaje completo y sale el mail', slack('nohubspot').includes(LARGO) && veces('nohubspot', 'mail') === 1 && error('nohubspot') === null);
  controlar('sin nota, se reintenta y Slack lo dice con el mensaje completo', veces('nonota', 'nota') === 3 && slack('nonota').includes('⚠️') && slack('nonota').includes(LARGO), String(veces('nonota', 'nota')));
  controlar('sin mail, Slack lo dice y no se repite el envío', veces('nomail', 'mail') === 1 && slack('nomail').includes('⚠️') && !slack('nomail').includes('undefined'), slack('nomail'));
  controlar('sin Slack, el mail sale igual y la alerta dice que está en HubSpot', veces('noslack', 'mail') === 1 && /HubSpot\.$/.test(error('noslack') ?? ''), error('noslack'));
  controlar('sin HubSpot ni Slack, la alerta dice dónde está el lead', veces('nohubspot.noslack', 'mail') === 1 && (error('nohubspot.noslack') ?? '').includes(preparar), error('nohubspot.noslack'));
  controlar('posible spam sin Slack: también hay alerta', /spam/.test(error('spam.noslack') ?? ''), error('spam.noslack'));
} finally {
  if (wf) {
    await api('POST', `/workflows/${wf.id}/deactivate`).catch(() => {});
    for (let i = 0; i < 10; i++) { try { await api('DELETE', `/workflows/${wf.id}`); break; } catch { await dormir(1000); } }
  }
  simulado.close();
}
console.log(fallas ? `✖ [${lang}] ${fallas} con problemas` : `✔ [${lang}] todo bien`);
process.exit(fallas ? 1 : 0);
