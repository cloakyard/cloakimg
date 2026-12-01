import { generateFavicon } from "@vite-pwa/assets-generator/api";
import { copyFile, readFile, writeFile } from "node:fs/promises";

const icons = new URL("../public/icons/", import.meta.url);
const master = await readFile(new URL("cloakimg-square.svg", icons), "utf8");
const motif = '<g id="motif">';
const tile = '<g clip-path="url(#tile-clip)">';
const contour = /^[ \t]*<path [^>]*class="air-icon-contour[^"]*"[^>]*\/>\r?\n/m;

if (!master.includes(motif) || !master.includes(tile) || !contour.test(master)) {
  throw new Error("The square master must contain the Air field, contour and foreground.");
}

// A platform mask supplies the outer corners. Fit the entire drawing and its
// glass shadow inside the 40%-radius circle guaranteed by maskable launchers.
const fullBleed = master
  .replace(tile, "<g>")
  .replace(contour, "")
  .replace(motif, '<g id="motif" transform="translate(64 64) scale(.74) translate(-64 -64)">');

await writeFile(new URL("logo.svg", icons), fullBleed);
await copyFile(new URL("../cloakimg-mark.svg", icons), new URL("favicon.svg", icons));

// Legacy browsers select one 48px circular image from the ICO container.
const circle = await readFile(new URL("../cloakimg-mark-light.svg", icons), "utf8");
const favicon = circle.replace(/<svg\b[^>]*>/, (tag) =>
  tag.replace(/(width|height)="\d+"/g, '$1="48"'),
);
await writeFile(new URL("favicon.ico", icons), await generateFavicon("png", Buffer.from(favicon)));
