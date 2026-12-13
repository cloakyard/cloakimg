// Tests for the depth-estimation model registry. Pure data + selectors,
// no canvas — pins the tier contract the CapabilityService + consent
// modal depend on, mirroring the guarantees bgModels relies on.

import { describe, expect, it } from "vite-plus/test";
import { ACTIVE_DEPTH_FAMILY, getDepthInferenceLongEdge, bytesForDepthModel } from "./depthModels";

describe("depth model registry", () => {
  it("exposes at least one tier, ordered small → large by bytes", () => {
    const tiers = ACTIVE_DEPTH_FAMILY.tiers;
    expect(tiers.length).toBeGreaterThan(0);
    for (let i = 1; i < tiers.length; i++) {
      expect(tiers[i]!.bytes).toBeGreaterThan(tiers[i - 1]!.bytes);
    }
  });

  it("each tier's bytes match mb * 1024 * 1024", () => {
    for (const t of ACTIVE_DEPTH_FAMILY.tiers) {
      expect(t.bytes).toBe(t.mb * 1024 * 1024);
    }
  });

  it("each tier's index matches its position in the family array", () => {
    ACTIVE_DEPTH_FAMILY.tiers.forEach((t, i) => {
      expect(t.index).toBe(i);
    });
  });

  it("every tier carries an HF repo + dtype the worker can drive", () => {
    for (const t of ACTIVE_DEPTH_FAMILY.tiers) {
      expect(t.repo).toMatch(/\S/);
      expect(t.dtype).toMatch(/\S/);
    }
  });

  it("tier ids are unique", () => {
    const ids = ACTIVE_DEPTH_FAMILY.tiers.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("exactly one tier is marked recommended", () => {
    const recommended = ACTIVE_DEPTH_FAMILY.tiers.filter((t) => t.recommended);
    expect(recommended).toHaveLength(1);
  });

  it("uses the registered size for download progress and zero for unknown models", () => {
    for (const tier of ACTIVE_DEPTH_FAMILY.tiers) {
      expect(bytesForDepthModel(tier.repo, tier.dtype)).toBe(tier.bytes);
    }
    expect(bytesForDepthModel("missing", "q8")).toBe(0);
  });

  it("inference long-edge is a positive number", () => {
    expect(getDepthInferenceLongEdge()).toBeGreaterThan(0);
  });
});
