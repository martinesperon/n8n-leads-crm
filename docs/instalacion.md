# Instalación

Probado con n8n 3.5.8.

## 1. HubSpot

1. Creá una clave: **Settings → Integrations → Service Keys** (o **Development → Keys → Service Keys**).
2. Dale solo estos permisos: `crm.objects.contacts.read`, `crm.objects.contacts.write`, `crm.objects.deals.read`, `crm.objects.deals.write`.
3. En n8n: **Credentials → Create → HubSpot Service Key** y pegá la clave.
4. Copiá tu Hub ID (el número que aparece en la URL) en `HUBSPOT_PORTAL_ID`.

> El negocio nuevo entra en la primera etapa del pipeline estándar (`appointmentscheduled`). Si tu cuenta tiene etapas propias, cambiá ese ID en `scripts/generar-workflows.mjs`.

## 2. Slack

1. En [api.slack.com/apps](https://api.slack.com/apps): **Create New App → From scratch**.
2. **OAuth & Permissions → Bot Token Scopes:** `chat:write`.
3. **Install to Workspace** y copiá el *Bot User OAuth Token* (`xoxb-…`) en n8n: **Credentials → Create → Slack API → Access Token**. En **Signature Secret** va el *Signing Secret* de **Basic Information** (n8n lo pide para guardar).
4. Creá el canal `#leads` e invitá a la app: `/invite @nombre-de-la-app`.

## 3. Gmail y Telegram

Conectá Gmail (mail de bienvenida) y, si querés alertas de error, un bot de Telegram.

## 4. Subir los workflows

```bash
cp .env.example .env      # y completalo
node scripts/subir.mjs workflows/es/*.json
```

El script asigna solo las credenciales. Después revisá el workflow y activalo en n8n. El formulario queda en `/form/contacto`.

> **Activá también "Alertas de error (Telegram)"** (o "Error alerts (Telegram)"). En n8n 3, un Error workflow apagado no se ejecuta: las fallas pasan sin que llegue ningún aviso.

Sin scripts: importá los JSON desde n8n y reemplazá a mano los textos `PEGÁ_ACÁ_…` (`PASTE_YOUR_…` en la versión en inglés).

## Probarlo

```bash
node --test pruebas/logica.test.mjs     # la lógica, sin cuentas
node pruebas/integracion.mjs es         # el flujo completo en n8n, con HubSpot, Slack y Gmail simulados
```

## Si falla un servicio

| Qué falla | Qué pasa | Qué hacer |
|---|---|---|
| HubSpot | La consulta completa llega por Slack | Cargarla a mano |
| La nota de HubSpot | Se reintenta. Si no se puede, Slack lo dice y trae el mensaje completo | Copiarla en el negocio |
| El mail de bienvenida | Slack lo dice. No se reintenta, para no mandarlo dos veces | Escribirle al cliente |
| Slack | Llega la alerta de Telegram. El lead está en HubSpot | Revisar HubSpot |
| HubSpot y Slack | Llega la alerta de Telegram con el link a la ejecución | Abrirla en n8n y copiar los datos del paso **Ordenar y priorizar** |

n8n borra las ejecuciones viejas (por defecto, después de 14 días): recuperá esos leads antes.

## Antes de usarlo con clientes reales

- **n8n tiene que estar en línea** todo el tiempo (n8n Cloud o un servidor).
- **El formulario es público.** El filtro de spam es básico: separa mails inválidos, links en el nombre y mensajes con más de dos links, y avisa por Slack. Si recibe mucho tráfico, sumale un captcha, porque cada envío manda un aviso y, si es válido, un mail.
- **Envíos casi simultáneos:** HubSpot tarda unos segundos en mostrar un negocio nuevo en sus búsquedas. Si la misma persona envía dos veces en ese lapso, pueden quedar dos negocios (el contacto nunca se duplica).
- **La creación del negocio no se reintenta sola**, para no generar repetidos. Si falla, llega el aviso de rescate por Slack.
