# 🎯 Leads a CRM

**Cada consulta que llega por tu web se guarda sola en el CRM, el equipo se entera al instante y el cliente recibe una respuesta en el momento.**

Automatización hecha con **n8n**, **HubSpot**, **Slack** y **Gmail** para agencias, estudios, inmobiliarias y cualquier negocio que reciba consultas por formulario.

![Demo: del formulario web a Slack, HubSpot y el mail](docs/capturas/demo.gif)

▶️ **[Ver el video de 45 segundos](https://youtu.be/lx2UnwieV8s)** · [English version](https://youtu.be/1IO4qODU6qQ)

---

## El problema

- Las consultas llegan por mail y alguien tiene que **copiarlas a mano** al CRM.
- Las más importantes quedan **mezcladas con el resto** y se responden tarde.
- El cliente no sabe si su mensaje llegó, y mientras espera **le escribe a la competencia**.

## La solución

| Quién | Qué ve |
|---|---|
| **El cliente** | Un formulario simple y un **mail de bienvenida** apenas lo envía. |
| **El equipo** | Un aviso en **Slack** con los datos, la **prioridad** (alta, media o baja) y un botón directo a HubSpot. |
| **El negocio** | El contacto, el negocio y la consulta completa **ordenados en HubSpot**, sin contactos duplicados. |

## Cómo funciona

```mermaid
flowchart LR
  A["📝 Formulario web"] --> B["🧹 Limpia los datos,<br/>separa el spam y prioriza"]
  B --> C["👤 Crea o actualiza<br/>el contacto en HubSpot"]
  B -. "Posible spam" .-> I["🗑️ Aviso en Slack<br/>para revisarlo"]
  C --> D{"¿Ya tiene un<br/>negocio abierto?"}
  D -- "No" --> E["💼 Crea el negocio"]
  D -- "Sí" --> F["📎 Suma la consulta<br/>al que ya existe"]
  E --> G["💬 Slack + ✉️ mail"]
  F --> G
  C -. "HubSpot falla" .-> H["🛟 Los datos llegan<br/>igual por Slack"]
```

## Detalles que hacen la diferencia

- **Ningún lead se pierde:** si HubSpot no responde, el equipo recibe la consulta completa por Slack para cargarla a mano. Si tampoco responde Slack, una alerta de Telegram dice dónde recuperarla.
- **El spam no se descarta a ciegas:** lo que el filtro separa llega a Slack con el motivo, por si era una consulta real.
- **Prioridad automática** según presupuesto y plazo, para contestar primero lo más importante.
- **Sin contactos duplicados:** si la misma persona vuelve a escribir, se actualiza su ficha y la consulta se suma a su negocio abierto.
- **Preparado para el futuro:** usa la API de HubSpot con versión por fecha (`2026-09`). HubSpot deja de dar soporte a las versiones v1 a v4 en septiembre de 2027.
- **Seguro:** lo que escribe el cliente se trata siempre como texto, así nadie puede colar links ocultos ni menciones en Slack.

## Qué se puede adaptar

Las preguntas del formulario, los criterios de prioridad, los textos y los avisos. También se puede conectar otro formulario (Typeform, WordPress, Webflow) u otro CRM (Pipedrive, Zoho, Notion).

## Tecnologías

**n8n** · HubSpot CRM API · Slack API · Gmail API · Telegram Bot API · JavaScript · Docker

## Contenido

| Carpeta | Qué hay |
|---|---|
| `workflows/es` · `workflows/en` | Workflows para importar en n8n, en español e inglés |
| `scripts/` | Generador de los workflows y subida a n8n por API |
| `pruebas/` | Pruebas de la lógica y del flujo completo dentro de n8n |
| `docs/instalacion.md` | Cómo instalarlo paso a paso |
| `video/` | Scripts que graban el formulario y editan el video de la demo |

---

## ¿Querés algo así para tu negocio?

Armo automatizaciones a medida: conecto las herramientas que ya usás para que las tareas repetitivas se hagan solas.

- 💼 **Workana:** [workana.com/freelancer/martin-esperon](https://www.workana.com/freelancer/009aa7d8aa1149875d57fd5fcace7550)
- 🟢 **Fiverr:** [fiverr.com/martinesperon](https://www.fiverr.com/martinesperon)
- ✨ **Contra:** [contra.com/martin_esperon](https://contra.com/martin_esperon_9c2u0b93)
- 🇪🇸 **Malt:** [malt.com/profile/martinesperon](https://www.malt.com/profile/martinesperon)
- 🔗 **LinkedIn:** [linkedin.com/in/martín-esperon](https://www.linkedin.com/in/mart%C3%ADn-esperon-302377259/)
- ✉️ **Mail:** [martin.esperon133@gmail.com](mailto:martin.esperon133@gmail.com)

---

## 🇬🇧 In English

**Every website inquiry is saved in HubSpot, your team is notified on Slack right away, and the client gets an instant welcome email.** Contacts are never duplicated, leads are prioritized by budget and timeline, and if HubSpot is down the details still reach your team on Slack. Import the workflows from `workflows/en`. [Watch the 45-second demo](https://youtu.be/1IO4qODU6qQ).

**Want something like this for your business?** Reach me on [Fiverr](https://www.fiverr.com/martinesperon), [Contra](https://contra.com/martin_esperon_9c2u0b93) or [Malt](https://www.malt.com/profile/martinesperon).
