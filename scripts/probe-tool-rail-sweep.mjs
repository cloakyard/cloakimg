// probe-tool-rail-sweep.mjs — Click every tool in the rail in order
// and assert the panel renders + no console errors. Catches regressions
// from the StickerTool → EmojiTool refactor and any other broken
// imports / case mismatches in the ToolStage / ToolControls switches.
//
// Usage:
//   pnpm exec vp dev                           # in another shell
//   BASE_URL=http://localhost:5173 \
//     node scripts/probe-tool-rail-sweep.mjs

import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const chromePath =
  process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const baseUrl = process.env.BASE_URL || "http://localhost:5173";
const localPhoto = resolve(ROOT, "test-fixtures/00554.jpg");
const fixture = existsSync(localPhoto) ? localPhoto : resolve(__dirname, "fixtures/orange.webp");

if (!existsSync(chromePath) || !existsSync(fixture)) {
  console.error("Chrome or test fixture missing");
  process.exit(1);
}

const TOOLS = [
  "Move",
  "Tap to fix",
  "Crop",
  "Perspective",
  "Adjust",
  "Time of day",
  "Relight",
  "Filters",
  "Levels",
  "Selective",
  "Spot heal",
  "Portrait blur",
  "Remove BG",
  "Redact",
  "Text",
  "Shapes",
  "Draw",
  "Emoji",
  "Watermark",
  "Pen",
  "Place image",
  "Color picker",
  "Resize",
  "ID photo sheet",
  "Frame",
  "Border",
];

const profileDir = mkdtempSync(resolve(tmpdir(), "cloakimg-sweep-"));
const browser = await puppeteer.launch({
  executablePath: chromePath,
  headless: true,
  // Keep the desktop workbench composition while enabling coarse-pointer
  // media queries. This catches controls that look tidy with a mouse but
  // miss the 44px touch contract on tablets and touch-screen laptops.
  defaultViewport: { width: 1400, height: 900, hasTouch: true, isMobile: false },
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", `--user-data-dir=${profileDir}`],
});

const page = await browser.newPage();
const pageErrors = [];
page.on("pageerror", (err) => pageErrors.push({ message: err.message, stack: err.stack }));
const consoleErrors = [];
const modelRequests = [];
page.on("request", (request) => {
  if (/huggingface|models\/.*\.(onnx|tflite)/.test(request.url()))
    modelRequests.push(request.url());
});
page.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(msg.text());
});

await page.goto(baseUrl, { waitUntil: "networkidle2", timeout: 30000 });

await page.evaluate(() => {
  const btn = Array.from(document.querySelectorAll("button")).find((b) =>
    /Open editor/i.test(b.textContent ?? ""),
  );
  btn?.click();
});
await new Promise((r) => setTimeout(r, 1200));

await page.waitForSelector('input[type="file"]', { timeout: 10000 });
const fileInputs = await page.$$('input[type="file"]');
const modalInput = fileInputs.at(-1);
if (!modalInput) throw new Error("Modal file input missing");
await modalInput.uploadFile(fixture);
await page.waitForFunction(
  () =>
    Array.from(document.querySelectorAll("button")).some((b) =>
      /Open in editor/i.test(b.textContent ?? ""),
    ),
  { timeout: 15000 },
);
await page.evaluate(() => {
  const btn = Array.from(document.querySelectorAll("button")).find((b) =>
    /Open in editor/i.test(b.textContent ?? ""),
  );
  btn?.click();
});
await new Promise((r) => setTimeout(r, 4000));

let fails = 0;
for (const label of TOOLS) {
  const clicked = await page.evaluate((l) => {
    const btn = Array.from(
      document.querySelectorAll('[aria-label="Editor tools"] button[aria-pressed]'),
    ).find((button) =>
      button.getAttribute("aria-label")?.toLowerCase().startsWith(l.toLowerCase()),
    );
    if (!btn) return false;
    btn.click();
    return true;
  }, label);
  if (!clicked) {
    console.error(`  ✗ ${label}: button not found`);
    fails++;
    continue;
  }
  // Crop and frame may finish an asynchronous canvas operation before
  // switching. Wait for the actual inspector, including its lazy controls.
  await page.waitForFunction(
    (name) => {
      const selected = document.querySelector('.editor-toolrail [aria-pressed="true"]');
      return (
        selected?.getAttribute("aria-label")?.toLowerCase().startsWith(name.toLowerCase()) &&
        !document.querySelector("[data-tool-panel-loading]") &&
        document.querySelector(".editor-properties .air-scroll")
      );
    },
    { timeout: 15000 },
    label,
  );
  // A fresh profile requires first-use consent for depth and subject
  // masking. Decline both and verify that no model was requested.
  const prompt =
    label === "Relight"
      ? "cloak-capability-consent-title"
      : label === "Portrait blur"
        ? "cloak-mask-consent-title"
        : null;
  if (prompt) {
    const dialog = `[role="dialog"][aria-labelledby="${prompt}"]`;
    await page.locator(dialog + " button::-p-text(Not now)").click();
    await page.waitForSelector(dialog, { hidden: true });
  }
  // Unexpected dialogs must still fail the sweep.
  const state = await page.evaluate((l) => {
    const norm = (s) => (s ?? "").toLowerCase();
    const isVisible = (element) => {
      // The visible select trigger owns the touch target. Native form and
      // autofill mirrors are outside both the accessibility tree and Tab order.
      if (element.matches('.select-control :is(input, select)[aria-hidden="true"][tabindex="-1"]'))
        return false;
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        style.display !== "none" &&
        style.visibility !== "hidden"
      );
    };
    const accessibleName = (element) => {
      const direct = element.getAttribute("aria-label")?.trim();
      if (direct) return direct;

      const labelledBy = element.getAttribute("aria-labelledby");
      if (labelledBy) {
        const referenced = labelledBy
          .split(/\s+/)
          .map((id) => document.getElementById(id)?.textContent?.trim() ?? "")
          .filter(Boolean)
          .join(" ");
        if (referenced) return referenced;
      }

      if (element instanceof HTMLInputElement || element instanceof HTMLSelectElement) {
        const labels = Array.from(element.labels ?? [])
          .map((label) => label.textContent?.trim() ?? "")
          .filter(Boolean)
          .join(" ");
        if (labels) return labels;
      }

      return (
        element.textContent?.trim() ||
        element.getAttribute("title")?.trim() ||
        element.getAttribute("alt")?.trim() ||
        ""
      );
    };
    const active = Array.from(document.querySelectorAll(".editor-toolrail button")).some(
      (button) =>
        button.getAttribute("aria-pressed") === "true" &&
        norm(button.getAttribute("aria-label")).includes(l.toLowerCase()),
    );
    const panelScroller = document.querySelector(".editor-properties .air-scroll");
    const panelRect = panelScroller?.getBoundingClientRect();
    const escapedControls =
      panelScroller && panelRect
        ? Array.from(
            panelScroller.querySelectorAll(
              'button, input, select, textarea, [role="slider"], [role="tab"], [role="radio"]',
            ),
          )
            .filter((control) => {
              const rect = control.getBoundingClientRect();
              return (
                isVisible(control) &&
                rect.right > panelRect.left &&
                rect.left < panelRect.right &&
                !control.closest(".overflow-x-auto")
              );
            })
            .filter((control) => {
              const rect = control.getBoundingClientRect();
              return rect.left < panelRect.left - 1 || rect.right > panelRect.right + 1;
            })
            .map(
              (control) =>
                control.getAttribute("aria-label") || control.textContent?.trim().slice(0, 40),
            )
        : [];
    const missingNames = panelScroller
      ? Array.from(
          panelScroller.querySelectorAll(
            'button, input, select, textarea, [role="slider"], [role="tab"], [role="radio"], [role="switch"]',
          ),
        )
          .filter((control) => isVisible(control))
          .filter((control) => !accessibleName(control))
          .map((control) => ({
            tag: control.tagName.toLowerCase(),
            type: control.getAttribute("type"),
            role: control.getAttribute("role"),
          }))
      : [];
    const tinyTouchTargets = panelScroller
      ? Array.from(
          panelScroller.querySelectorAll(
            'button, a[href], input:not([type="hidden"]), select, textarea, [role="slider"], [role="switch"]',
          ),
        )
          .filter((control) => isVisible(control))
          .map((control) => {
            // The clickable label includes the border around its transparent radio.
            const target = control.closest("label.air-segment") ?? control;
            const rect = target.getBoundingClientRect();
            return {
              name: accessibleName(control).slice(0, 48),
              width: Math.round(rect.width),
              height: Math.round(rect.height),
            };
          })
          .filter(({ width, height }) => width < 44 || height < 44)
      : [];
    return {
      active,
      canvas: !!document.querySelector("canvas"),
      dialog: document.querySelector('[role="dialog"]')?.textContent?.trim().slice(0, 80) ?? null,
      escapedControls,
      missingNames,
      tinyTouchTargets,
    };
  }, label);
  if (
    !state.canvas ||
    !state.active ||
    state.dialog ||
    state.escapedControls.length > 0 ||
    state.missingNames.length > 0 ||
    state.tinyTouchTargets.length > 0
  ) {
    console.error(`  ✗ ${label}: ${JSON.stringify(state)}`);
    fails++;
    continue;
  }
  console.log(`  ✓ ${label}`);
}

const filteredErrors = pageErrors.filter((e) => !/ResizeObserver|jsdom/.test(e.message));
const filteredConsole = consoleErrors.filter(
  (t) => !/Download the React DevTools|favicon\.ico|Failed to load resource/i.test(t),
);

if (modelRequests.length) {
  console.error("Unexpected model download", modelRequests);
  fails++;
}
if (filteredErrors.length > 0) {
  console.error("\npageerrors:");
  for (const e of filteredErrors) console.error("  ", e.message);
  fails++;
}
if (filteredConsole.length > 0) {
  console.error("\nconsole errors:");
  for (const t of filteredConsole) console.error("  ", t);
  fails++;
}

await browser.close();
if (fails > 0) {
  console.error(`\nFAIL: ${fails} regressions`);
  process.exit(1);
}
console.log(`\nPASS: all ${TOOLS.length} tools click cleanly ✓`);
process.exit(0);
