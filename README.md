# Facturas y cobros

A private department for [ChatGPT Sites](https://learn.chatgpt.com/docs/sites) that helps a small business see who owes it money and what is coming. In Spanish and English. By [Nuestra Oferta](https://nuestraoferta.com).

**Para instalarlo**, abre [chatgpt.com](https://chatgpt.com) en el navegador de tu computadora y pega esta línea en un chat nuevo. Necesitas ChatGPT Plus o un plan superior.

```text
@Sites Abre https://github.com/custsees/depto-facturas y sigue INSTALAR.md para crear mi sitio privado.
```

## What it does

- **Invoices:** drafts, exact totals, automatic numbers, and a page to print or save as PDF in the customer's language.
- **Payments:** full or partial. A payment can't exceed the balance, and a mistake is voided, never erased.
- **Reminders:** in the customer's language. The person approves each one and sends it from their own WhatsApp or email.
- **Next 30 days:** money expected in and out. Overdue invoices stay apart, because nobody knows when they will be paid.
- **The office:** a 3D map where the papers, folders and lights come from real records.
- **Backup:** one file with everything, which restores into an empty department.

## What the ChatGPT assistant can do

| Level the person chooses | Reads | Saves drafts | Proposes payments |
| --- | --- | --- | --- |
| Solo lectura (default) | Yes | No | No |
| Borradores | Yes | Yes | No |
| Con tu aprobación | Yes | Yes | Yes |

The site enforces the level. No tool approves, confirms, sends or deletes anything: only a person can, on the page.

## Limits

One owner per site, US dollars, one tax rate per invoice. It doesn't take payments, send messages or give tax, legal or financial advice. Don't store card numbers, health details, Social Security numbers or information about children.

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
| `src/mcp.js` | The assistant's tools and limits |
| `src/client/` | What runs in the browser, including the 3D office |
| `drizzle/` | The tables |

`src/client/three.js` holds only the parts of three.js 0.188.0 that the office uses. To rebuild it, export the names that `oficina.js` imports from an entry file and run `esbuild entry.js --bundle --minify --format=esm --legal-comments=inline`.

## License

[MIT](LICENSE). The licenses of three.js and the Instrument Serif font are in [LICENCIAS.md](LICENCIAS.md).
