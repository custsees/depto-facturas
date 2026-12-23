// Copies the finished code into the layout ChatGPT Sites publishes. No packages needed.
import { cp, mkdir, rm, writeFile } from "node:fs/promises";

await rm("dist", { recursive: true, force: true });
await mkdir("dist/client", { recursive: true });
await mkdir("dist/.openai", { recursive: true });
await cp("src", "dist/server", { recursive: true, filter: (ruta) => !/^src[\\/]client|\.md$/.test(ruta) });
await cp("src/client", "dist/client", { recursive: true });
await cp(".openai/hosting.json", "dist/.openai/hosting.json");
await cp("drizzle", "dist/.openai/drizzle", { recursive: true });
await writeFile("dist/client/robots.txt", "User-agent: *\nDisallow: /\n");
await writeFile(
  "dist/server/wrangler.json",
  JSON.stringify(
    {
      name: "depto-facturas",
      main: "index.js",
      no_bundle: true,
      rules: [{ type: "ESModule", globs: ["**/*.js"] }],
      compatibility_date: "2026-05-15",
      compatibility_flags: ["nodejs_compat"],
      assets: { directory: "../client" },
      d1_databases: [
        {
          binding: "DB",
          database_name: "depto-facturas",
          database_id: "00000000-0000-4000-8000-000000000000",
        },
      ],
    },
    null,
    2,
  ) + "\n",
);
console.log("Listo: dist/");
