// Capture the actual Air editor with a local photographic test fixture.
import { mkdirSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const folder = resolve(process.env.PREVIEW_OUTPUT_DIR || resolve(root, "public"), "screenshots");
mkdirSync(folder, { recursive: true });
const browser = await puppeteer.launch({
  executablePath:
    process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const baseUrl = process.env.BASE_URL || "http://127.0.0.1:5173";
try {
  for (const theme of ["light", "dark"])
    for (const [name, width, height, scale] of [
      ["phone", 390, 844, 2],
      ["desktop", 1440, 900, 1],
    ]) {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.setViewport({
        width,
        height,
        deviceScaleFactor: scale,
        isMobile: width < 768,
        hasTouch: width < 768,
      });
      await page.emulateMediaFeatures([
        { name: "prefers-color-scheme", value: theme },
        { name: "prefers-reduced-motion", value: "reduce" },
      ]);
      await page.evaluateOnNewDocument(() => {
        // Keep capture-only notices and personal drafts out of the isolated fixture.
        Object.defineProperty(navigator, "serviceWorker", { value: undefined });
      });
      await page.goto(baseUrl, { waitUntil: "networkidle2" });
      await (
        await page.$('input[type="file"]')
      ).uploadFile(resolve(root, "scripts/fixtures/orange.webp"));
      await page.waitForSelector('.editor-topbar button[aria-label="Export"]:not(:disabled)');
      if (await page.$(".editor-toolrail")) {
        await page.locator('.editor-toolrail button[aria-label="Adjust"]').click();
      } else {
        await page.locator('button[aria-label="Open tools"]').click();
        await page.locator('[role="option"][aria-label="Adjust"]').click();
        await page.waitForSelector("#tool-search-title", { hidden: true });
      }
      await page.waitForFunction(
        () =>
          !document.querySelector("[data-tool-panel-loading]") &&
          (document.querySelector('.editor-mobile-surface [role="slider"]') ||
            document.querySelector('.editor-properties [role="slider"]')),
      );
      // Fabric enables Export before it paints the first image frame. The center
      // of the fixture is orange in both appearances and viewport layouts.
      await page.waitForFunction(() => {
        const canvas = document.querySelector("canvas.lower-canvas");
        if (!canvas?.width || !canvas.height) return false;
        const [r, g, b, a] = canvas
          .getContext("2d")
          .getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1).data;
        return a === 255 && r > g && g > b && r - b > 100;
      });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(Array.from(document.images, (img) => img.decode()));
        document.activeElement?.blur();
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      });
      await page.mouse.move(0, 0);
      const valid = await page.evaluate(
        () =>
          document.documentElement.scrollWidth === innerWidth &&
          !!document.querySelector("canvas.upper-canvas"),
      );
      if (!valid || errors.length) throw new Error(`Capture failed: ${errors.join("; ")}`);
      const path = resolve(folder, `${name}-${theme}.png`);
      await page.screenshot({ path });
      if (statSync(path).size < 20000) throw new Error(`Empty capture: ${path}`);
      console.log(`Saved ${name} ${theme}: ${width * scale}×${height * scale}`);
      await context.close();
    }
} finally {
  await browser.close();
}
