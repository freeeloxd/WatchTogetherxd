import { build } from "esbuild"
import { compile } from "tailwindcss"
import { readFile, writeFile } from "node:fs/promises"

await build({
  entryPoints: ["background.tsx"], outfile: "public/kinetic.js",
  bundle: true, minify: true, define: { "process.env.NODE_ENV": '"production"' }
})
// Only emit utilities used by the background. Preflight would reset the site's controls.
const css = await compile(await readFile("background.css", "utf8"))
const source = await readFile("components/ui/kinetic-grid.tsx", "utf8")
await writeFile("public/kinetic.css", css.build([...source.matchAll(/className=(?:\{cn\()?"([^"\n]+)"/g)].flatMap(([, value]) => value.split(" "))))
