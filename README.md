# Oficina de finanzas

A private finance office for [ChatGPT Sites](https://learn.chatgpt.com/docs/sites) that helps a small business see who owes it money and what is coming. In Spanish and English. By [Nuestra Oferta](https://nuestraoferta.com).

**Para instalarlo**, abre [chatgpt.com](https://chatgpt.com) en el navegador de tu computadora y adjunta el archivo ZIP de esta oficina en un chat nuevo y pega esta línea. Necesitas ChatGPT Plus o un plan superior.

```text
@Sites Usa el archivo ZIP que adjunté y sigue INSTALAR.md para crear mi sitio privado.
```

## What it does

One page shows a 3D finance office with five areas around Nora, who coordinates it. Each area has its own color, the same in the drawing, the lists and its pages. Tap one to see its numbers and what it can do.

- **Invoices:** drafts, exact totals, automatic numbers, and a page to print or a PDF to download, in the customer's language, with the owner's logo.
- **Estimates:** a price before the invoice, with a message ready to send. The owner notes the customer's answer, and one tap turns a yes into an invoice.
- **Deposits:** an amount or a part of the total, on estimates and invoices. Any payment counts toward it.
- **Collections:** who owes, since when, and reminders in the customer's language. The person approves each one and sends it from their own WhatsApp or email.
- **Payments:** full or partial. A payment can't exceed the balance, and a mistake is voided, never erased. The owner can add a payment link from their own PayPal, Stripe or Square account, and it appears as a button on what the customer receives.
- **Bills:** what the business has to pay and when, including the ones that repeat.
- **Helpers:** what the business paid each person who helps on a job, the year's total, and whether it has their W-9. The form itself and its tax number are never stored.
- **Taxes:** the owner chooses what part of each payment to set aside, and the site says how much is left to save. Sales tax is set aside in full. One Excel file holds the year for the accountant, in Spanish or English.
- **Services and messages:** a starter pack for cleaning, construction, food, daycare, lawn care or beauty fills the list of services with example prices, and four messages to send. The owner edits everything, and one tap adds a service to an invoice.
- **Cash flow:** money expected in and out over the next 30 days. Overdue invoices stay apart, because nobody knows when they will be paid. Money set aside for taxes doesn't count.

**Tu día** says what to do today: bills about to be due, overdue invoices without a reminder, accepted estimates without an invoice, missing deposits, and days when money runs short. Everything that waits for a decision appears under **Necesita tu decisión**. One backup file holds everything and restores into an empty office. The page shows the city at night, or by day if the person prefers it.

**Ideas de Nora** (`/ideas`) helps the owner run the business better, in three parts:

- **From the numbers:** eight rules in `src/datos/ideas.js` look at the invoices, estimates, payments and services, and the page shows three ideas at most, such as an accepted estimate without an invoice, a customer who hasn't come back in two months, or a service billed below its price. Free, and without a key.
- **For the trade:** written tips for the time of the year in `src/consejos.js`, for the six trades, plus general ones for any other. Most have a message ready to send.
- **Questions:** with the owner's OpenAI key, Nora can also search the internet, and shows the pages she used.

The owner taps **La voy a hacer**, the site gets the next step ready, and later the page says what changed in those same records since then. It says what happened, not why. The ideas promise no results and give no tax, loan or legal advice.

**Tu mensaje de la mañana** (`/manana`) has the same facts as **Tu día**, in a few lines. A site can't wake up by itself, so the schedule is a scheduled task in the owner's ChatGPT, or an [automation of the site](https://help.openai.com/en/articles/20001339): the page gives the request that creates it, to copy and paste, and says whether today's message was picked up.

## Questions and tasks

| Way | Needs | Cost |
| --- | --- | --- |
| One-tap questions | Nothing. The site calculates the answer | None |
| Free questions and tasks, on the page | The owner's OpenAI key, saved as the secret `OPENAI_API_KEY` | Billed by OpenAI by use |
| Questions and tasks from any ChatGPT chat | The site's plugin, installed in ChatGPT | Included in the plan |

On the page, the site's server calls OpenAI's [Responses API](https://developers.openai.com/api/docs/guides/migrate-to-responses) with `store: false`. The question, recent answers and the records it needs go to OpenAI. The key never reaches the browser. The site stops at 60 of these questions a day. Set a hard spending limit at OpenAI too. The page `/clave` guides the owner through creating the key, saving it and publishing again, and tests it with a real question. Without a key, free questions wait under **Tareas** until ChatGPT answers them.

When a question needs information from outside, the site makes one [web search](https://developers.openai.com/api/docs/guides/tools-web-search) with OpenAI, of three steps at most, in a separate call that never sees the business's records (`src/internet.js`). Before sending the search, the site refuses it if it has a name from the records, an amount, a phone or an email. After it, the assistant can only read, so nothing written on a web page can save or send anything. Each source is a link next to what it supports. OpenAI charges for the search apart from the model.

The box also takes a photo or a voice note, up to two minutes. OpenAI turns the voice note into text and then it is a question like any other. A photo goes with the question. The site keeps the text, never the photo or the recording. Without a key, the owner can send either one to the plugin in ChatGPT.

The page `/trabajo` ("Quién hizo qué") shows each agent's work by day, from the activity record and the answered questions. What someone only asks in a ChatGPT chat is not recorded, so it doesn't appear there.

## What the team can do

| Level the person chooses | Reads | Saves drafts | Proposes payments |
| --- | --- | --- | --- |
| Solo lectura (default) | Yes | No | No |
| Borradores | Yes | Yes | No |
| Con tu aprobación | Yes | Yes | Yes |

The site enforces the level. No tool approves, confirms, sends or deletes anything: only a person can, on the page. A bill the team reads from a photo or a note counts for nothing until the person adds it, and they can correct it first. The payment link and the logo are also set only on the page, and the site refuses a reminder or a note from an assistant with any other link.

## Updates

The office checks `https://comunidad.nuestraoferta.online/productos/finanzas/novedades.json` once a day (a copy of [`novedades.json`](novedades.json)) and tells its owner what a new version brings. They can install it, leave it for later, skip it, or turn the notices off. It sends nothing about the business and never installs anything by itself.

The page `/actualizar` answers one question: is there something new? If there is, it says what each thing improves, with three choices: get it, later, or no. Getting it takes four steps, each with one button. Below, what the office already does, by area, with how to use it. Version numbers, skipped versions and the notices wait under **Más opciones**. It reads all of that from `novedades.json`, so write it for someone who has never heard the word version.

In a ChatGPT chat with the site's plugin, the assistant answers the question first and then mentions the new version in one line, once a week at most. If the person wants to see it, a card shows what it brings with before and after pictures (`src/tarjeta.js`, an [MCP Apps](https://modelcontextprotocol.io/extensions/apps/overview) card), and the update can start in that same chat. Chats that can't show cards get the same news in words.

To install one, the owner downloads the new ZIP from [Mis departamentos](https://comunidad.nuestraoferta.online/mis-departamentos) with their email, attaches it in a chat, and ChatGPT follows [ACTUALIZAR.md](ACTUALIZAR.md). The ZIP carries every earlier version in `anteriores.json`. `scripts/actualizar.mjs` compares the version they installed, their copy and the new version. Files only they changed stay, changes that fit together are combined, and ChatGPT asks about the rest. `src/personal/` holds the owner's colors, names, texts and instructions, and an update never touches it.

### Rules that change every year

`src/datos/impuestos.js` holds the IRS figures the site mentions: the yearly amount that brings up the 1099-NEC notice (`UMBRALES`) and the dates to pay during the year (`FECHAS`). Check them on irs.gov each December. A year that is missing uses the last amount known, and shows no dates.

### Releasing a version

1. Change the number in `src/version.js` and `package.json`, and add an entry at the top of `novedades.json`, in both languages and without technical words. In `funciones`, say for each feature how it helps (`mejora`), how it is used (`uso`) the page where it is (`ruta`) and its area (`area`: one of the five, `nora` or `negocio`). Use `importante` only for errors in money, data or security.
2. If the change can be seen, take before and after pictures with the example data, never with real records. Add what each one shows to the entry (`antes` and `despues`, in both languages) and push the files to the branch `fotos` of this repository: `<version>/antes-es.webp`, `despues-es.webp`, `antes-en.webp` and `despues-en.webp`, 960 by 600 and under 150 KB, with a `README.md` that shows them. An installed office downloads them only when someone looks.
3. Database changes only add: a new file in `drizzle/`, with a default value for every new column. Never edit a published file. The previous version must keep working with the new tables, because that is how a person goes back.
4. A big feature that changes how the office already works arrives turned off, with a switch in **Mi negocio**. One that only adds pages doesn't need it.
5. Before changing the tables again, save a copy from the last version in `test/versiones/` and add it to `PUBLICADAS` in `test/actualizar.test.mjs`.
6. Run `npm test` and push the release commit as the branch `version-<version>`. Never change a `version-` branch after that, because the ZIP takes the earlier versions from them. Then merge to `main`.
7. In the website's repository (`custsees/nuestra-oferta-agents-landing`), run `node scripts/empaquetar-producto.mjs finanzas <path to this repository> version-<version>`. It makes the ZIP and copies the news and pictures. Point `app/content/customer-products.ts` to the new ZIP and publish: that is when offices learn about the version.

## Limits

One owner per site, US dollars, one tax rate per invoice. The site is private, so customers can't open it: they receive a message or a PDF, and the owner records their answer and their payments. It doesn't take payments, send messages or give tax, legal or financial advice. The tax folder organizes what the owner noted: it doesn't work out what they owe. Don't store card numbers, health details, Social Security numbers or information about children.

## For developers

It needs Node.js 22.13 or newer and has no packages to install.

| Command | Result |
| --- | --- |
| `npm test` | Runs the tests |
| `npm run build` | Creates `dist/` in the layout Sites publishes |

| Path | What it holds |
| --- | --- |
| `src/index.js` | The server: which page or action answers each address |
| `src/datos/` | Database queries and the rules about money |
| `src/paginas/` | The pages |
| `src/textos.js` | Every text, in both languages |
| `src/herramientas.js` | What the assistants can do, and their limits |
| `src/clave.js` | Whether the site sees the owner's key, and whether it works |
| `src/nora.js` | Answers questions and tasks: one-tap, or with OpenAI |
| `src/manana.js` | What the morning message says |
| `src/paquetes.js` | The starter packs, by trade |
| `src/contador.js` | The Excel file for the accountant, written by `src/excel.js` |
| `src/mcp.js` | The same tools, for ChatGPT |
| `src/tarjeta.js` | The card a chat shows with what a version brings |
| `src/client/` | What runs in the browser, including the 3D office |
| `drizzle/` | The tables |

### The look

`src/paginas/estilo.js` holds four ideas, and `test/paginas.test.mjs` checks the first two:

- **Spaces:** multiples of 8 points (`.5rem`), and 4 inside small things.
- **Letters:** four sizes, `--t1` to `--t4`. Weight and color do the rest.
- **Glass:** `--vidrio` floats over the city and `--capa` goes on top of it. It turns solid for people who ask their device for less transparency or more contrast.
- **Light:** `src/client/ciudad.css` holds the picture of the city, by night and by day, as text so that updates can copy it. In the 3D office, the moon and a lamp over each desk light the night.

`src/client/three.js` holds only the parts of three.js 0.188.0 that the office uses. To rebuild it, export the names that `oficina.js` imports (`RoundedBoxGeometry` comes from `three/examples/jsm/geometries/RoundedBoxGeometry.js`) from an entry file and run `esbuild entry.js --bundle --minify --format=esm --legal-comments=inline`.

## License

[MIT](LICENSE). The licenses of three.js and the Figtree font are in [LICENCIAS.md](LICENCIAS.md).
