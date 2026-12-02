// Real crop movement and near-handle resizing with mouse, phone, tablet and hybrid input.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import puppeteer from "puppeteer-core";

const browser = await puppeteer.launch({
  executablePath:
    process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
const fixture = resolve(import.meta.dirname, "fixtures/orange.webp");
const baseUrl = process.env.BASE_URL || "http://localhost:5173";

function cropBounds(page) {
  return page.evaluate(() =>
    Object.fromEntries(
      ["width", "height", "X", "Y"].map((name) => [
        name,
        Number(document.querySelector(`input[aria-label="Crop ${name}"]`).value),
      ]),
    ),
  );
}

// The fixture is orange, so the last blue run in its centre scanline identifies
// the right-middle handle. Read the rendered position at the current scale.
function rightHandle(page) {
  return page.$eval("canvas.lower-canvas", (canvas) => {
    const y = Math.floor(canvas.height / 2);
    const row = canvas.getContext("2d").getImageData(0, y, canvas.width, 1).data;
    let start = -1;
    let end = -1;
    for (let x = 0; x < canvas.width; x++) {
      const r = row[x * 4],
        g = row[x * 4 + 1],
        b = row[x * 4 + 2];
      if (b > 145 && b > g + 60 && g > r + 20 && row[x * 4 + 3] > 180) {
        if (x > end + 2) start = x;
        end = x;
      }
    }
    if (start < canvas.width / 2) throw new Error("Right crop handle is missing");
    const bounds = canvas.getBoundingClientRect();
    return {
      x: bounds.left + (((start + end + 1) / 2) * bounds.width) / canvas.width,
      y: bounds.top + (y * bounds.height) / canvas.height,
      centreX: bounds.left + bounds.width / 2,
    };
  });
}

async function drag(page, cdp, touch, x, y, dx) {
  if (touch) {
    const point = (x) => [{ x, y, id: 1 }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: point(x) });
    for (let i = 1; i <= 7; i++)
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: point(x + (dx * i) / 7),
      });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y, { steps: 7 });
    await page.mouse.up();
  }
}

try {
  for (const [name, width, height, startsWithTouch, dragWithTouch] of [
    ["mouse", 1440, 900, false, false],
    ["phone", 390, 844, true, true],
    ["tablet", 1100, 900, true, true],
    ["hybrid laptop", 1100, 900, false, true],
  ]) {
    const page = await browser.newPage();
    await page.setViewport({ width, height, hasTouch: startsWithTouch, deviceScaleFactor: 1 });
    await page.goto(baseUrl);
    await (await page.waitForSelector("input[type=file]")).uploadFile(fixture);
    await page.waitForSelector("canvas.upper-canvas");
    if (await page.$(".editor-toolrail")) {
      await page.locator('.editor-toolrail button[aria-label="Crop & rotate"]').click();
    } else {
      await page.locator('::-p-aria([name="Open tools"][role="button"])').click();
      await page.locator('::-p-aria([name="Crop & rotate"][role="option"])').click();
    }
    await page.waitForSelector('input[aria-label="Crop width"]');
    const bounds = await cropBounds(page);
    const handle = await rightHandle(page);
    const cdp = await page.createCDPSession();
    if (dragWithTouch && !startsWithTouch)
      await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    const history = () => page.evaluate(() => window.__editorDebug?.historyLength());
    const before = await history();
    await drag(page, cdp, dragWithTouch, Math.round(handle.x - 20), Math.round(handle.y), -35);
    const resized = await cropBounds(page);
    if (dragWithTouch) {
      assert.ok(resized.width < bounds.width, `${name} should grab the handle`);
      assert.equal(resized.X, bounds.X);
    } else {
      assert.equal(resized.width, bounds.width);
      assert.ok(resized.X < bounds.X, "The mouse should move the crop at this distance");
    }

    await drag(page, cdp, dragWithTouch, Math.round(handle.centreX), Math.round(handle.y), 20);
    const moved = await cropBounds(page);
    assert.ok(moved.X > resized.X, `${name} should move the crop from its centre`);
    assert.equal(moved.width, resized.width);
    // The debug history reader is available when running against a dev server.
    if (before !== undefined) assert.equal(await history(), before);
    console.log(`PASS ${name}: crop handle and centre drags`);
    await page.close();
  }
} finally {
  await browser.close();
}
