import { afterEach, expect, it, vi } from "vite-plus/test";

afterEach(() => vi.unstubAllGlobals());

it.each([
  { profile: "phone", width: 390, height: 844, coarse: true, chip: 20 },
  { profile: "tablet", width: 1100, height: 900, coarse: true, chip: 14 },
  { profile: "hybrid laptop", width: 1440, height: 900, coarse: false, chip: 9 },
])("keeps touch and mouse handle targets distinct on a $profile", async (device) => {
  vi.resetModules();
  vi.stubGlobal("window", {
    innerWidth: device.width,
    innerHeight: device.height,
    matchMedia: () => ({ matches: device.coarse }),
  });
  await import("./fabricDefaults");
  const { Rect } = await import("fabric");
  const rect = new Rect();
  const handle = rect.controls.mr;
  const touch = handle.calcCornerCoords(0, rect.touchCornerSize, 0, 0, true, rect);
  const mouse = handle.calcCornerCoords(0, rect.cornerSize, 0, 0, false, rect);
  expect(touch.tr.x - touch.tl.x).toBe(44);
  expect(touch.bl.y - touch.tl.y).toBe(44);
  expect(mouse.tr.x - mouse.tl.x).toBe(device.chip);
});
