// Genera los workflows de n8n de "Leads a CRM" (español e inglés) desde una sola fuente.
//
// Uso (desde la raíz del proyecto):
//   node scripts/generar-workflows.mjs
//
// Crea workflows/es/ y workflows/en/ con:
//   - el workflow de leads (formulario → HubSpot → Slack + mail)
//   - las alertas de error por Telegram
//
// Para adaptarlo a otro negocio (servicios, presupuestos, textos), editá NEGOCIOS
// y volvé a correrlo. No edites los JSON a mano.

import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const MARCADOR_CHAT = 'PEGÁ_ACÁ_TU_CHAT_ID';
const MARCADOR_HUB = 'PEGÁ_ACÁ_TU_HUB_ID';
const MARCADOR_CANAL = 'PEGÁ_ACÁ_TU_CANAL_DE_SLACK';
// Los mismos marcadores en la versión en inglés (scripts/subir.mjs reconoce los dos)
const MARCADORES_EN = {
  [MARCADOR_CHAT]: 'PASTE_YOUR_CHAT_ID_HERE',
  [MARCADOR_HUB]: 'PASTE_YOUR_HUB_ID_HERE',
  [MARCADOR_CANAL]: 'PASTE_YOUR_SLACK_CHANNEL_HERE',
};
const aTexto = (wf, lang) => {
  let texto = JSON.stringify(wf, null, 2) + '\n';
  if (lang === 'en') for (const [es, en] of Object.entries(MARCADORES_EN)) texto = texto.replaceAll(es, en);
  return texto;
};

// API de HubSpot con versión por fecha. El nodo de HubSpot de n8n todavía usa la v1
// para crear contactos y negocios, y HubSpot deja de dar soporte a v1–v4 en septiembre de 2027.
const HUBSPOT = 'https://api.hubapi.com/crm/objects/2026-09';

const uuid = (semilla) => {
  const h = createHash('sha1').update(semilla).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

const NEGOCIOS = {
  es: {
    archivos: { leads: 'workflow-leads-crm.json', alertas: 'workflow-alertas-error.json' },
    nombres: { leads: 'Leads: Formulario → HubSpot → Slack + mail', alertas: 'Alertas de error (Telegram)' },
    zona: 'America/Argentina/Buenos_Aires',
    negocio: 'Estudio Norte',
    ruta: 'contacto',
    // "puntos" define la prioridad: 3 o más = alta, 2 = media, menos = baja
    presupuestos: [['Menos de USD 500', 0], ['USD 500 a 2.000', 1], ['Más de USD 2.000', 2], ['Todavía no lo sé', 1]],
    plazos: [['Lo antes posible', 2], ['En 1 a 3 meses', 1], ['Solo estoy averiguando', 0]],
    servicios: ['Sitio web', 'Tienda online', 'Automatización de procesos', 'Otro'],
    form: {
      titulo: 'Contanos tu proyecto', descripcion: 'Completá el formulario y te respondemos en menos de 24 horas hábiles.',
      boton: 'Enviar consulta', gracias: '¡Gracias! Recibimos tu consulta y te escribimos en menos de 24 horas hábiles.',
      nombre: 'Nombre y apellido', email: 'Email', telefono: 'Teléfono', empresa: 'Empresa', servicio: '¿Qué necesitás?',
      presupuesto: 'Presupuesto estimado', plazo: '¿Para cuándo?', mensaje: 'Contanos un poco más',
    },
    prioridad: { high: '🔥 Prioridad alta', medium: '🟡 Prioridad media', low: '🔵 Prioridad baja' },
    slack: { nuevo: 'Nuevo lead', volvio: 'Volvió a escribir (ya tenía un negocio abierto)', rescate: '⚠️ No se pudo guardar en HubSpot. Cargalo a mano:', ver: 'Abrir en HubSpot', error: 'Error',
      dudoso: '🗑️ Posible spam: no se guardó en HubSpot', motivos: { mail: 'el mail no es válido', nombre: 'el nombre está vacío o tiene un link', links: 'el mensaje tiene más de dos links' }, siEsReal: 'Si es una consulta real, cargala a mano. A esta persona no se le mandó el mail de bienvenida.',
      sinNota: '⚠️ La consulta no se pudo guardar como nota en HubSpot. Copiala desde acá.', sinMail: '⚠️ No se pudo mandar el mail de bienvenida.',
    },
    cortado: '[mensaje cortado]',
    sinAviso: {
      guardado: 'Slack no respondió y el equipo no se enteró de un lead. Está guardado en HubSpot.',
      perdido: 'Fallaron HubSpot y Slack: el lead quedó solo en esta ejecución. Abrila y copiá los datos del paso Ordenar y priorizar.',
      dudoso: 'Slack no respondió y quedó sin revisar un posible spam. Los datos están en esta ejecución, en el paso Ordenar y priorizar.',
    },
    nota: 'Consulta desde el formulario web',
    mail: {
      asunto: 'Recibimos tu consulta',
      saludo: 'Hola', cuerpo: 'Gracias por escribirnos. Ya estamos revisando tu consulta sobre', cuerpo2: 'Te vamos a responder en menos de 24 horas hábiles. Si querés sumar algún detalle, respondé este mail.', firma: 'Un saludo,',
    },
    nodos: {
      form: 'Formulario web', preparar: 'Ordenar y priorizar', valido: '¿Es una consulta real?', contacto: 'Guardar contacto en HubSpot',
      buscar: 'Buscar negocio abierto', elegir: 'Preparar negocio', tiene: '¿Ya tiene un negocio abierto?', negocio: 'Crear negocio en HubSpot',
      armarNota: 'Preparar nota', nota: 'Guardar consulta como nota', avisos: 'Preparar avisos', rescate: 'Rescatar lead', dudoso: 'Avisar posible spam', sinAviso: 'Avisar que falló Slack', slack: 'Avisar al equipo por Slack', mail: 'Mail de bienvenida',
      alertaTrigger: 'Cuando falla un workflow', alertaTelegram: 'Avisar del error',
    },
    notas: {
      resumen: '## 🎯 Leads a CRM\nCada consulta del formulario web se guarda sola en **HubSpot**, el equipo se entera al instante por **Slack** y el cliente recibe un **mail de bienvenida**.\n\n**Antes de activar:** conectá HubSpot, Slack y Gmail (credenciales), elegí el canal de Slack y completá tu Hub ID.',
      entrada: '### 1 · Entrada\nLimpia los datos, separa el posible spam y calcula la prioridad según presupuesto y plazo. Lo separado se avisa por Slack, por si era una consulta real.',
      crm: '### 2 · HubSpot\nCrea o actualiza el contacto por email (no lo duplica). Si ya tiene un negocio abierto, suma la consulta ahí; si no, crea uno nuevo.',
      avisos: '### 3 · Avisos\nMail para el cliente y Slack para el equipo. Si el mail falla, Slack lo dice. Si falla Slack, llega la alerta por Telegram.',
      rescate: '### 🛟 Ningún lead se pierde\nSi HubSpot falla, los datos llegan igual por Slack, con el mensaje completo.',
      alertas: '## 🚨 Alertas de error\nSe dispara cuando falla cualquier workflow que lo tenga configurado como *Error workflow* y avisa por Telegram.',
    },
    alerta: { titulo: '🚨 Falló un workflow', workflow: 'Workflow', paso: 'Paso que falló', error: 'Error', ver: 'Ver la ejecución' },
  },
  en: {
    archivos: { leads: 'leads-crm-workflow.json', alertas: 'error-alerts-workflow.json' },
    nombres: { leads: 'Leads: Form → HubSpot → Slack + email', alertas: 'Error alerts (Telegram)' },
    zona: 'America/New_York',
    negocio: 'North Studio',
    ruta: 'contact-us',
    presupuestos: [['Under $500', 0], ['$500 to $2,000', 1], ['Over $2,000', 2], ['Not sure yet', 1]],
    plazos: [['As soon as possible', 2], ['In 1 to 3 months', 1], ['Just looking around', 0]],
    servicios: ['Website', 'Online store', 'Process automation', 'Other'],
    form: {
      titulo: 'Tell us about your project', descripcion: 'Fill in the form and we will get back to you within one business day.',
      boton: 'Send', gracias: 'Thank you! We received your message and will reply within one business day.',
      nombre: 'Full name', email: 'Email', telefono: 'Phone', empresa: 'Company', servicio: 'What do you need?',
      presupuesto: 'Estimated budget', plazo: 'When do you need it?', mensaje: 'Tell us a bit more',
    },
    prioridad: { high: '🔥 High priority', medium: '🟡 Medium priority', low: '🔵 Low priority' },
    slack: { nuevo: 'New lead', volvio: 'Wrote again (already has an open deal)', rescate: '⚠️ Could not be saved in HubSpot. Please add it manually:', ver: 'Open in HubSpot', error: 'Error',
      dudoso: '🗑️ Possible spam: not saved in HubSpot', motivos: { mail: 'the email is not valid', nombre: 'the name is empty or contains a link', links: 'the message has more than two links' }, siEsReal: 'If it is a real request, please add it manually. This person did not get the welcome email.',
      sinNota: '⚠️ The message could not be saved as a note in HubSpot. Please copy it from here.', sinMail: '⚠️ The welcome email could not be sent.',
    },
    cortado: '[message truncated]',
    sinAviso: {
      guardado: 'Slack did not respond and the team was not told about a lead. It is saved in HubSpot.',
      perdido: 'HubSpot and Slack both failed: the lead is only in this execution. Open it and copy the details from the step Clean and prioritize.',
      dudoso: 'Slack did not respond and a possible spam message was not reviewed. The details are in this execution, in the step Clean and prioritize.',
    },
    nota: 'Message from the website form',
    mail: {
      asunto: 'We received your message',
      saludo: 'Hi', cuerpo: 'Thanks for reaching out. We are already looking at your request about', cuerpo2: 'We will reply within one business day. If you want to add any details, just reply to this email.', firma: 'Best regards,',
    },
    nodos: {
      form: 'Website form', preparar: 'Clean and prioritize', valido: 'Is it a real request?', contacto: 'Save contact in HubSpot',
      buscar: 'Find open deal', elegir: 'Prepare deal', tiene: 'Already has an open deal?', negocio: 'Create deal in HubSpot',
      armarNota: 'Prepare note', nota: 'Save message as a note', avisos: 'Prepare notifications', rescate: 'Rescue lead', dudoso: 'Flag possible spam', sinAviso: 'Report Slack failure', slack: 'Notify the team on Slack', mail: 'Welcome email',
      alertaTrigger: 'When a workflow fails', alertaTelegram: 'Send error alert',
    },
    notas: {
      resumen: '## 🎯 Leads to CRM\nEvery website form submission is saved in **HubSpot**, the team is notified on **Slack** right away, and the client gets a **welcome email**.\n\n**Before activating:** connect HubSpot, Slack and Gmail (credentials), choose the Slack channel and fill in your Hub ID.',
      entrada: '### 1 · Intake\nCleans the data, sets possible spam aside and sets the priority from budget and timeline. Anything set aside is reported on Slack, in case it was a real request.',
      crm: '### 2 · HubSpot\nCreates or updates the contact by email (no duplicates). If there is already an open deal, the message is added to it; otherwise a new deal is created.',
      avisos: '### 3 · Notifications\nEmail for the client and Slack for the team. If the email fails, Slack says so. If Slack fails, the Telegram alert is sent.',
      rescate: '### 🛟 No lead gets lost\nIf HubSpot fails, the details still arrive on Slack, with the full message.',
      alertas: '## 🚨 Error alerts\nRuns whenever a workflow that uses it as its *Error workflow* fails, and sends an alert on Telegram.',
    },
    alerta: { titulo: '🚨 A workflow failed', workflow: 'Workflow', paso: 'Failed step', error: 'Error', ver: 'Open the execution' },
  },
};

// ── Código de los nodos Code ──

const CODIGO_PREPARAR = (n) => `// Limpia los datos del formulario, separa el posible spam y calcula la prioridad
const f = $input.first().json;
const texto = (v, max) => String(v ?? '').replace(/[\\u0000-\\u0008\\u000B-\\u001F\\u007F]/g, '').trim().slice(0, max);

const nombreCompleto = texto(f.nombre, 120).replace(/\\s+/g, ' ');
const [nombre, ...resto] = nombreCompleto.split(' ');
const lead = {
  nombreCompleto, nombre, apellido: resto.join(' '),
  email: texto(f.email, 200).toLowerCase(),
  telefono: texto(f.telefono, 40),
  empresa: texto(f.empresa, 120),
  servicio: texto(f.servicio, 80),
  presupuesto: texto(f.presupuesto, 80),
  plazo: texto(f.plazo, 80),
  mensaje: texto(f.mensaje, 10000),
};
if (texto(f.mensaje).length > 10000) lead.mensaje += ${JSON.stringify('\n' + n.cortado)};

// Prioridad: presupuesto + plazo
const PUNTOS_PRESUPUESTO = ${JSON.stringify(Object.fromEntries(n.presupuestos))};
const PUNTOS_PLAZO = ${JSON.stringify(Object.fromEntries(n.plazos))};
const puntos = (PUNTOS_PRESUPUESTO[lead.presupuesto] ?? 0) + (PUNTOS_PLAZO[lead.plazo] ?? 0);
lead.prioridad = puntos >= 3 ? 'high' : puntos === 2 ? 'medium' : 'low';

// Spam típico: links en el nombre o varios links en el mensaje. "https://www." es un solo link
const links = (t) => (t.match(/(?:https?:\\/\\/|www\\.)\\S+/gi) || []).length;
const emailOk = /^[^\\s@<>]+@[^\\s@<>]+\\.[^\\s@<>]+$/.test(lead.email);
lead.motivo = !emailOk ? 'mail' : nombre === '' || links(lead.nombreCompleto) > 0 ? 'nombre' : links(lead.mensaje) > 2 ? 'links' : '';
lead.valido = lead.motivo === '';

// Solo se mandan los campos completos, para no borrar datos que ya estén en HubSpot
const properties = Object.fromEntries(Object.entries({
  email: lead.email, firstname: lead.nombre, lastname: lead.apellido, phone: lead.telefono, company: lead.empresa,
}).filter(([, v]) => v));
lead.payloadContacto = { inputs: [{ id: lead.email, idProperty: 'email', properties }] };

return [{ json: lead }];`;

const CODIGO_ELEGIR = (n, N) => `// Si el contacto ya tiene un negocio abierto lo reutiliza; si no, prepara uno nuevo
const lead = $('${N.preparar}').first().json;
const contacto = $('${N.contacto}').first().json.results[0];
const abierto = ($input.first().json.results || [])[0];

return [{ json: {
  contactoId: contacto.id,
  tieneNegocio: Boolean(abierto),
  negocioId: abierto ? abierto.id : null,
  payloadNegocio: {
    properties: {
      dealname: \`\${lead.empresa || lead.nombreCompleto} – \${lead.servicio}\`,
      pipeline: 'default',
      dealstage: 'appointmentscheduled', // primera etapa del pipeline estándar de HubSpot
      hs_priority: lead.prioridad,
    },
    associations: [{ to: { id: contacto.id }, types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 3 }] }],
  },
} }];`;

const CODIGO_NOTA = (n, N) => `// La consulta completa queda como nota en el contacto y en el negocio
const lead = $('${N.preparar}').first().json;
const datos = $('${N.elegir}').first().json;
const negocioId = datos.negocioId || $input.first().json.id;

// Lo que escribió el cliente se muestra como texto, nunca como HTML
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const filas = [
  [${JSON.stringify(n.form.servicio)}, lead.servicio],
  [${JSON.stringify(n.form.presupuesto)}, lead.presupuesto],
  [${JSON.stringify(n.form.plazo)}, lead.plazo],
].map(([k, v]) => \`<b>\${esc(k)}:</b> \${esc(v)}\`).join('<br>');

const asociar = (id, tipo) => ({ to: { id }, types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: tipo }] });
return [{ json: {
  negocioId,
  payloadNota: {
    properties: {
      hs_timestamp: new Date().toISOString(),
      hs_note_body: \`<b>${n.nota}</b><br>\${filas}<br><br>\${esc(lead.mensaje).replace(/\\n/g, '<br>')}\`,
    },
    associations: [asociar(datos.contactoId, 202), asociar(negocioId, 214)],
  },
} }];`;

// Partes compartidas por los avisos. completo: true manda el mensaje entero, porque Slack puede ser la única copia
const FICHA_COMUN = (n, N) => `const lead = $('${N.preparar}').first().json;
const PRIORIDAD = ${JSON.stringify(n.prioridad)};

// En Slack, < > y & se escapan para que nadie pueda meter links o menciones desde el formulario
const slack = (t) => String(t || '—').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const armarFicha = (completo) => [
  \`👤 \${slack(lead.nombreCompleto)}\${lead.empresa ? ' · ' + slack(lead.empresa) : ''}\`,
  \`✉️ \${slack(lead.email)}   📞 \${slack(lead.telefono)}\`,
  \`🛠️ \${slack(lead.servicio)}   💰 \${slack(lead.presupuesto)}   ⏱️ \${slack(lead.plazo)}\`,
  ...(lead.mensaje ? ['', ...slack(!completo && lead.mensaje.length > 600 ? lead.mensaje.slice(0, 600) + '…' : lead.mensaje).split('\\n').map((l) => '> ' + l)] : []),
].join('\\n');`;

const AVISOS_COMUN = (n, N) => `${FICHA_COMUN(n, N)}
const html = (t) => slack(t).replace(/"/g, '&quot;');

const mail = {
  mailPara: lead.email,
  mailAsunto: ${JSON.stringify(n.mail.asunto)},
  mailHtml: \`<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#222;max-width:560px">
<p>${n.mail.saludo} \${html(lead.nombre)},</p>
<p>${n.mail.cuerpo} <b>\${html(lead.servicio)}</b>.</p>
<p>${n.mail.cuerpo2}</p>
<p>${n.mail.firma}<br><b>${n.negocio}</b></p>
</div>\`,
};`;

const CODIGO_AVISOS = (n, N) => `// Arma el aviso de Slack y el mail de bienvenida
${AVISOS_COMUN(n, N)}

const datos = $('${N.elegir}').first().json;
const negocioId = $('${N.armarNota}').first().json.negocioId;
const link = \`https://app.hubspot.com/contacts/${MARCADOR_HUB}/record/0-3/\${negocioId}\`;
// Si la nota falló, el mensaje va entero: Slack pasa a ser la única copia
const sinNota = Boolean($input.first().json.error);
const titulo = datos.tieneNegocio ? ${JSON.stringify(n.slack.volvio)} : ${JSON.stringify(n.slack.nuevo)};

return [{ json: {
  textoSlack: \`*\${titulo}* · \${PRIORIDAD[lead.prioridad]}\\n\\n\${armarFicha(sinNota)}\\n\\n\${sinNota ? ${JSON.stringify(n.slack.sinNota + '\n\n')} : ''}<\${link}|${n.slack.ver}>\`,
  ...mail,
} }];`;

const CODIGO_RESCATE = (n, N) => `// HubSpot no respondió bien: el equipo recibe igual los datos por Slack
${AVISOS_COMUN(n, N)}

const e = $input.first().json.error;
const error = String(e?.message || e?.description || e || '').slice(0, 300);

return [{ json: {
  textoSlack: \`*${n.slack.rescate}*\\n\${PRIORIDAD[lead.prioridad]}\\n\\n\${armarFicha(true)}\\n\\n_${n.slack.error}: \${slack(error)}_\`,
  ...mail,
} }];`;

const CODIGO_DUDOSO = (n, N) => `// El filtro puede equivocarse: el equipo ve lo que quedó afuera y por qué
${FICHA_COMUN(n, N)}
const MOTIVOS = ${JSON.stringify(n.slack.motivos)};

return [{ json: { textoSlack: \`*${n.slack.dudoso}* (\${MOTIVOS[lead.motivo]})\\n\\n\${armarFicha(true)}\\n\\n_${n.slack.siEsReal}_\` } }];`;

// ── Armado de cada idioma ──
const conectar = (node) => ({ node, type: 'main', index: 0 });

function generar(lang, n) {
  const N = n.nodos;
  const id = (clave) => uuid(`leads-${lang}-${clave}`);
  const nota = (clave, content, position, width, height, color) => ({
    parameters: { content, width, height, color }, id: id('nota-' + clave), name: `${lang === 'es' ? 'Nota' : 'Note'} ${clave}`, type: 'n8n-nodes-base.stickyNote', typeVersion: 1, position,
  });
  const code = (clave, jsCode, position) => ({ parameters: { jsCode }, id: id(clave), name: N[clave], type: 'n8n-nodes-base.code', typeVersion: 2, position });
  const si = (clave, campo, position) => ({
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 },
        conditions: [{ id: id(clave + '-cond'), leftValue: `={{ $json.${campo} }}`, rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and',
      },
      options: {},
    },
    id: id(clave), name: N[clave], type: 'n8n-nodes-base.if', typeVersion: 2.2, position,
  });
  // reintentar: solo donde repetir el pedido no puede crear registros duplicados
  const hubspot = (clave, ruta, body, position, { reintentar = false, onError = 'continueErrorOutput' } = {}) => ({
    parameters: {
      method: 'POST', url: `${HUBSPOT}${ruta}`,
      authentication: 'predefinedCredentialType', nodeCredentialType: 'hubspotAppToken',
      sendBody: true, specifyBody: 'json', jsonBody: body, options: { timeout: 20000 },
    },
    id: id(clave), name: N[clave], type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position,
    ...(reintentar ? { retryOnFail: true, maxTries: 3, waitBetweenTries: 2000 } : {}),
    onError,
  });

  const f = n.form;
  const campo = (fieldName, extra = {}) => ({ fieldLabel: f[fieldName], fieldName, ...extra });
  const opciones = (fieldName, lista) => campo(fieldName, { fieldType: 'dropdown', requiredField: true, fieldOptions: { values: lista.map((option) => ({ option })) } });
  const formulario = {
    parameters: {
      formTitle: f.titulo, formDescription: f.descripcion,
      formFields: { values: [
        campo('nombre', { requiredField: true }),
        campo('email', { fieldType: 'email', requiredField: true }),
        campo('telefono'), campo('empresa'),
        opciones('servicio', n.servicios),
        opciones('presupuesto', n.presupuestos.map(([o]) => o)),
        opciones('plazo', n.plazos.map(([o]) => o)),
        campo('mensaje', { fieldType: 'textarea' }),
      ] },
      responseMode: 'onReceived',
      options: { appendAttribution: false, buttonLabel: f.boton, path: n.ruta, ignoreBots: true, respondWithOptions: { values: { respondWith: 'text', formSubmittedText: f.gracias } } },
    },
    id: id('form'), name: N.form, type: 'n8n-nodes-base.formTrigger', typeVersion: 2.5, position: [0, 0], webhookId: id('webhook'),
  };

  const buscarAbierto = `={{ JSON.stringify({ filterGroups: [{ filters: [
  { propertyName: 'associations.contact', operator: 'EQ', value: $json.results[0].id },
  { propertyName: 'hs_is_closed', operator: 'EQ', value: 'false' }
] }], properties: ['dealname', 'dealstage'], sorts: [{ propertyName: 'createdate', direction: 'DESCENDING' }], limit: 1 }) }}`;

  const leads = {
    name: n.nombres.leads,
    nodes: [
      nota('1', n.notas.resumen, [-60, -520], 1000, 220, 7),
      nota('2', n.notas.entrada, [-60, -200], 680, 400, 5),
      nota('3', n.notas.crm, [660, -200], 1780, 400, 4),
      nota('4', n.notas.avisos, [2460, -200], 640, 560, 6),
      nota('5', n.notas.rescate, [1540, 240], 780, 260, 3),
      formulario,
      code('preparar', CODIGO_PREPARAR(n), [220, 0]),
      si('valido', 'valido', [440, 0]),
      hubspot('contacto', '/contacts/batch/upsert', '={{ JSON.stringify($json.payloadContacto) }}', [720, -20], { reintentar: true }),
      hubspot('buscar', '/deals/search', buscarAbierto, [940, -20], { reintentar: true }),
      code('elegir', CODIGO_ELEGIR(n, N), [1160, -20]),
      si('tiene', 'tieneNegocio', [1380, -20]),
      hubspot('negocio', '/deals', '={{ JSON.stringify($json.payloadNegocio) }}', [1600, 40]),
      code('armarNota', CODIGO_NOTA(n, N), [1840, -60]),
      // Si falla la nota, el flujo sigue y el aviso de Slack lleva el mensaje completo.
      // Se reintenta: una nota repetida molesta menos que una perdida
      hubspot('nota', '/notes', '={{ JSON.stringify($json.payloadNota) }}', [2080, -60], { reintentar: true, onError: 'continueRegularOutput' }),
      code('avisos', CODIGO_AVISOS(n, N), [2300, -60]),
      code('rescate', CODIGO_RESCATE(n, N), [1880, 340]),
      code('dudoso', CODIGO_DUDOSO(n, N), [440, 340]),
      {
        parameters: {
          resource: 'message', operation: 'post', select: 'channel',
          channelId: { __rl: true, mode: 'name', value: MARCADOR_CANAL },
          messageType: 'text',
          // Llega desde el mail (que reemplaza los datos) o directo desde el aviso de posible spam
          text: `={{ $json.textoSlack ?? (($('${N.avisos}').isExecuted ? $('${N.avisos}') : $('${N.rescate}')).first().json.textoSlack + ($json.error ? ${JSON.stringify('\n\n' + n.slack.sinMail)} : '')) }}`,
          otherOptions: { includeLinkToWorkflow: false, unfurl_links: false, unfurl_media: false },
        },
        id: id('slack'), name: N.slack, type: 'n8n-nodes-base.slack', typeVersion: 2.3, position: [2700, 80], webhookId: id('slack-webhook'),
        retryOnFail: true, maxTries: 3, waitBetweenTries: 2000, onError: 'continueErrorOutput',
      },
      {
        parameters: {
          sendTo: '={{ $json.mailPara }}', subject: '={{ $json.mailAsunto }}', emailType: 'html', message: '={{ $json.mailHtml }}',
          options: { appendAttribution: false, senderName: n.negocio },
        },
        id: id('mail'), name: N.mail, type: 'n8n-nodes-base.gmail', typeVersion: 2.1, position: [2520, 80], webhookId: id('mail-webhook'),
        // Sin reintentos, para no mandarlo dos veces. Si falla, lo dice el aviso de Slack
        onError: 'continueRegularOutput',
      },
      {
        // Corta la ejecución a propósito: así sale la alerta de Telegram, y dice dónde está el lead
        parameters: { errorMessage: `={{ $('${N.dudoso}').isExecuted ? ${JSON.stringify(n.sinAviso.dudoso)} : $('${N.avisos}').isExecuted ? ${JSON.stringify(n.sinAviso.guardado)} : ${JSON.stringify(n.sinAviso.perdido)} }}` },
        id: id('sinAviso'), name: N.sinAviso, type: 'n8n-nodes-base.stopAndError', typeVersion: 1, position: [2920, 180],
      },
    ],
    connections: {
      [N.form]: { main: [[conectar(N.preparar)]] },
      [N.preparar]: { main: [[conectar(N.valido)]] },
      [N.valido]: { main: [[conectar(N.contacto)], [conectar(N.dudoso)]] },
      [N.dudoso]: { main: [[conectar(N.slack)]] },
      [N.contacto]: { main: [[conectar(N.buscar)], [conectar(N.rescate)]] },
      [N.buscar]: { main: [[conectar(N.elegir)], [conectar(N.rescate)]] },
      [N.elegir]: { main: [[conectar(N.tiene)]] },
      [N.tiene]: { main: [[conectar(N.armarNota)], [conectar(N.negocio)]] },
      [N.negocio]: { main: [[conectar(N.armarNota)], [conectar(N.rescate)]] },
      [N.armarNota]: { main: [[conectar(N.nota)]] },
      [N.nota]: { main: [[conectar(N.avisos)]] },
      [N.avisos]: { main: [[conectar(N.mail)]] },
      [N.rescate]: { main: [[conectar(N.mail)]] },
      [N.mail]: { main: [[conectar(N.slack)]] },
      [N.slack]: { main: [[], [conectar(N.sinAviso)]] },
    },
    active: false,
    settings: { executionOrder: 'v1', timezone: n.zona, saveManualExecutions: true },
    meta: { errorWorkflowName: n.nombres.alertas },
    pinData: {},
  };

  const a = n.alerta;
  // HTML y no Markdown: con Markdown (lo que usa n8n si no se aclara), un guion bajo suelto, como en
  // "invalid_grant", hace que Telegram rechace el mensaje y nadie se entere de la falla
  const dato = (expresion) => `{{ String(${expresion} ?? '—').slice(0, 1000).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') }}`;
  const alertas = {
    name: n.nombres.alertas,
    nodes: [
      nota('alertas', n.notas.alertas, [-80, -300], 560, 240, 3),
      { parameters: {}, id: id('alerta-trigger'), name: N.alertaTrigger, type: 'n8n-nodes-base.errorTrigger', typeVersion: 1, position: [0, 0] },
      {
        parameters: {
          chatId: MARCADOR_CHAT,
          text: `=${a.titulo}\n\n${a.workflow}: ${dato('$json.workflow?.name')}\n${a.paso}: ${dato('$json.execution?.lastNodeExecuted')}\n${a.error}: ${dato('$json.execution?.error?.message ?? $json.trigger?.error?.message')}\n\n${a.ver}: ${dato('$json.execution?.url')}`,
          additionalFields: { appendAttribution: false, parse_mode: 'HTML' },
        },
        id: id('alerta-telegram'), name: N.alertaTelegram, type: 'n8n-nodes-base.telegram', typeVersion: 1.2, position: [280, 0],
        retryOnFail: true, maxTries: 3, waitBetweenTries: 2000,
      },
    ],
    connections: { [N.alertaTrigger]: { main: [[conectar(N.alertaTelegram)]] } },
    active: false,
    settings: { executionOrder: 'v1', timezone: n.zona },
    pinData: {},
  };

  const carpeta = join(raiz, 'workflows', lang);
  mkdirSync(carpeta, { recursive: true });
  writeFileSync(join(carpeta, n.archivos.leads), aTexto(leads, lang));
  writeFileSync(join(carpeta, n.archivos.alertas), aTexto(alertas, lang));
  console.log(`✔ workflows/${lang}/: ${Object.values(n.archivos).join(', ')}`);
}

for (const [lang, n] of Object.entries(NEGOCIOS)) generar(lang, n);
