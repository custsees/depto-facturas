To install this office, follow `INSTALAR.md` in order. Copy the finished code as it is; don't rewrite it.

To move an installed office to a newer version, follow `ACTUALIZAR.md`. Never replace the whole project with the new code.

When the owner asks for a change of their own:

- Put colors, team names, texts, instructions and styles in `src/personal/ajustes.js`. Updates never touch `src/personal/`.
- If it doesn't fit there, change as few original files as possible and add a line to `src/personal/MIS-CAMBIOS.md` with the file, the change and the reason.
- Name a new table `mi_<name>`, in its own file `drizzle/mi_<number>_<name>.sql`, with an `owner_id` column. Add it to `drizzle/meta/_journal.json` and to `tablas` in `ajustes.js`, so the backup includes it. Never edit, rename or drop an existing table.
- Don't change `src/version.js`.
