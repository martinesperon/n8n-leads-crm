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

Sin scripts: importá los JSON desde n8n y reemplazá a mano los textos `PEGÁ_ACÁ_…` (`PASTE_YOUR_…` en la versión en inglés).

## Antes de usarlo con clientes reales

- **n8n tiene que estar en línea** todo el tiempo (n8n Cloud o un servidor).
- **El formulario es público.** El filtro de spam es básico: si recibe mucho tráfico, sumale un captcha, porque cada envío válido manda un mail.
- **Envíos casi simultáneos:** HubSpot tarda unos segundos en mostrar un negocio nuevo en sus búsquedas. Si la misma persona envía dos veces en ese lapso, pueden quedar dos negocios (el contacto nunca se duplica).
- **La creación del negocio no se reintenta sola**, para no generar repetidos. Si falla, llega el aviso de rescate por Slack.
