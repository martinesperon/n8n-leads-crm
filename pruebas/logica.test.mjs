// Prueba el código de los nodos sin cuentas ni conexión.
//
// Uso:  node --test pruebas/logica.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leer = (ruta) => JSON.parse(readFileSync(new URL(`../workflows/${ruta}`, import.meta.url), 'utf8'));
const WF = { es: leer('es/workflow-leads-crm.json'), en: leer('en/leads-crm-workflow.json') };
const N = {
  es: { preparar: 'Ordenar y priorizar', elegir: 'Preparar negocio', armarNota: 'Preparar nota', avisos: 'Preparar avisos', rescate: 'Rescatar lead', dudoso: 'Avisar posible spam' },
  en: { preparar: 'Clean and prioritize', elegir: 'Prepare deal', armarNota: 'Prepare note', avisos: 'Prepare notifications', rescate: 'Rescue lead', dudoso: 'Flag possible spam' },
};
const nodo = (lang, clave, entrada, previos = {}) => {
  const porNombre = Object.fromEntries(Object.entries(previos).map(([k, v]) => [N[lang][k], v]));
  const { jsCode } = WF[lang].nodes.find((n) => n.name === N[lang][clave]).parameters;
  return new Function('$', '$input', jsCode)((n) => ({ first: () => ({ json: porNombre[n] }) }), { first: () => ({ json: entrada }) })[0].json;
};
const FORM = { nombre: 'Ana Prueba', email: 'Ana@Example.com', telefono: '11 5555-0000', empresa: '', servicio: 'Otro', presupuesto: 'Más de USD 2.000', plazo: 'Lo antes posible', mensaje: 'Hola' };
const preparar = (cambios, lang = 'es') => nodo(lang, 'preparar', { ...FORM, ...cambios });
const LARGO = 'inicio ' + 'x'.repeat(2500) + ' final';

test('una consulta con dos links completos es válida, y con tres se separa', () => {
  for (const lang of ['es', 'en']) {
    assert.equal(preparar({ mensaje: 'mi web es https://www.example.com y me gusta https://www.example.org' }, lang).valido, true);
    assert.equal(preparar({ mensaje: 'www.a.com http://b.com' }, lang).valido, true);
    const spam = preparar({ mensaje: 'https://www.a.com https://b.com www.c.com' }, lang);
    assert.deepEqual([spam.valido, spam.motivo], [false, 'links']);
  }
  assert.equal(preparar({ nombre: 'Ganá plata https://x.com' }).motivo, 'nombre');
  assert.equal(preparar({ nombre: ' ' }).motivo, 'nombre');
  assert.equal(preparar({ email: 'no-es-mail' }).motivo, 'mail');
});

test('lo separado como spam se avisa entero, con el motivo y sin links ni menciones activas', () => {
  for (const lang of ['es', 'en']) {
    const { textoSlack } = nodo(lang, 'dudoso', {}, { preparar: preparar({ mensaje: `<!channel> https://a.com https://b.com https://c.com ${LARGO}` }, lang) });
    assert.match(textoSlack, /más de dos links|more than two links/);
    assert.ok(textoSlack.includes(LARGO) && textoSlack.includes('&lt;!channel&gt;') && !textoSlack.includes('undefined'));
  }
});

test('el rescate lleva el mensaje completo', () => {
  for (const lang of ['es', 'en']) {
    const { textoSlack } = nodo(lang, 'rescate', { error: { message: 'caído <1>' } }, { preparar: preparar({ mensaje: LARGO }, lang) });
    assert.ok(textoSlack.includes(LARGO) && textoSlack.includes('caído &lt;1&gt;'));
  }
});

test('el aviso normal resume, y si falló la nota lleva todo y lo dice', () => {
  for (const lang of ['es', 'en']) {
    const previos = { preparar: preparar({ mensaje: LARGO }, lang), elegir: { tieneNegocio: false }, armarNota: { negocioId: '9' } };
    const normal = nodo(lang, 'avisos', { id: '1' }, previos).textoSlack;
    assert.ok(!normal.includes(LARGO) && normal.includes('…') && !normal.includes('⚠️'));
    const sinNota = nodo(lang, 'avisos', { error: { message: 'x' } }, previos).textoSlack;
    assert.ok(sinNota.includes(LARGO) && sinNota.includes('⚠️') && sinNota.includes('/record/0-3/9|'));
  }
});

test('un mensaje de más de 10.000 caracteres se corta y lo dice', () => {
  const { mensaje } = preparar({ mensaje: 'x'.repeat(12000) });
  assert.ok(mensaje.endsWith('[mensaje cortado]') && mensaje.length < 10100);
  assert.ok(!preparar({ mensaje: 'x'.repeat(10000) }).mensaje.includes('cortado'));
});

test('ninguna salida queda sin conectar, salvo el final', () => {
  for (const wf of Object.values(WF)) {
    const nombres = new Set(wf.nodes.map((n) => n.name));
    for (const c of Object.values(wf.connections)) for (const d of c.main.flat()) assert.ok(nombres.has(d.node), d.node);
    const sueltas = Object.values(wf.connections).flatMap((c) => c.main).filter((s) => s.length === 0);
    assert.equal(sueltas.length, 1, 'solo la salida correcta de Slack termina ahí');
  }
});
