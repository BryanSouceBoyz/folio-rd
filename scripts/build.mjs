import { build } from "esbuild";
import { mkdir, writeFile, readFile, copyFile, cp } from "node:fs/promises";
import { existsSync } from "node:fs";

await mkdir("dist/server", { recursive: true });
const result = await build({
  entryPoints: ["web/App.tsx"],
  bundle: true,
  minify: true,
  write: false,
  target: "es2022",
  outfile: "app.js",
  jsx: "automatic",
  loader: { ".woff2": "dataurl" },
  legalComments: "inline",
});
const files = {
  "/": await readFile("web/index.html", "utf8"),
  "/marca.svg": await readFile("web/marca.svg", "utf8"),
};
for (const f of result.outputFiles) files[f.path.endsWith(".js") ? "/app.js" : "/app.css"] = f.text;
const packed = JSON.stringify(files);
await writeFile("dist/local-assets.json", packed);
await build({
  entryPoints: ["server/worker.ts"],
  bundle: true,
  format: "esm",
  platform: "neutral",
  outfile: "dist/server/index.js",
  target: "es2022",
  define: { ASSETS: packed },
});
if (existsSync(".openai/hosting.json")) {
  await mkdir("dist/.openai", { recursive: true });
  await copyFile(".openai/hosting.json", "dist/.openai/hosting.json");
  await cp("drizzle", "dist/drizzle", { recursive: true });
}
