// Tests for DropZone — focused on the thumbnail-preview path.
//
// Two decode branches in production:
//   • Browser-native (JPEG / PNG / WebP / AVIF / GIF):
//     URL.createObjectURL → <img src> (synchronous).
//   • HEIC / HEIF: local libheif WASM → ImageBitmap → canvas → data URL (async).
//
// The HEIC branch can't fully resolve under jsdom (canvas getContext
// returns null and libheif's wasm doesn't load), but we can still
// assert: the right detection fires, decodeHeic gets called, the
// loading state surfaces, and we never accidentally hand a HEIC blob
// URL to <img> (which would render a broken-image glyph).
//
// We mock decodeHeic to keep tests fast and deterministic, and let
// isHeicFile run real so we exercise the actual extension / MIME
// detection logic that ships in production.

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

// Mock decodeHeic only — keep isHeicFile real so the format-detection
// branches below exercise the production logic.
vi.mock("../editor/heicDecoder", async () => {
  const actual =
    await vi.importActual<typeof import("../editor/heicDecoder")>("../editor/heicDecoder");
  return {
    ...actual,
    decodeHeic: vi.fn(async () => {
      // ImageBitmap is a host class we can't instantiate. The DropZone
      // duck-types width/height/close, so this shape is enough for the
      // code path through canvas drawing (which then early-returns in
      // jsdom because getContext returns null).
      return { width: 1200, height: 1600, close: () => undefined } as unknown as ImageBitmap;
    }),
  };
});

import { decodeHeic } from "../editor/heicDecoder";
import { DropZone } from "./DropZone";

// Vitest's object URL bridge cannot read jsdom 31.3's Blob storage.
// Keep a distinct URL for each preview so cleanup can be checked directly.
const createObjectURL = vi.fn(() => `blob:${crypto.randomUUID()}`);
const revokeObjectURL = vi.fn();

beforeEach(() => {
  vi.spyOn(URL, "createObjectURL").mockImplementation(createObjectURL);
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(revokeObjectURL);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

function makeFile(name: string, type: string, size = 1024): File {
  return new File([new Uint8Array(size)], name, { type });
}

describe("DropZone", () => {
  describe("idle / selected baseline", () => {
    it("idle state renders the default 'Drop an image here' title and the upload icon", () => {
      render(<DropZone onFiles={() => undefined} />);
      expect(screen.getByText(/Drop an image here/i)).toBeInTheDocument();
      expect(screen.queryByRole("img")).toBeNull();
    });

    it("renders the selected file name in single-pick mode", () => {
      const file = makeFile("vacation.jpg", "image/jpeg");
      render(<DropZone onFiles={() => undefined} selectedFile={file} />);
      expect(screen.getByText("vacation.jpg")).toBeInTheDocument();
    });

    it("clearing the selected file revokes the preview (no <img> on next render)", () => {
      const file = makeFile("hero.jpg", "image/jpeg");
      const { rerender } = render(<DropZone onFiles={() => undefined} selectedFile={file} />);
      const preview = screen.getByRole("img").getAttribute("src");
      expect(createObjectURL).toHaveBeenCalledWith(file);
      expect(revokeObjectURL).not.toHaveBeenCalled();
      rerender(<DropZone onFiles={() => undefined} selectedFile={null} />);
      expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith(preview);
      expect(screen.queryByRole("img")).toBeNull();
    });

    // Multi-pick mode is for batch flows (BatchView). The single-image
    // thumbnail must not appear there even if selectedFile sneaks in.
    it("multiple={true} suppresses the thumbnail even if selectedFile is passed", () => {
      const file = makeFile("hero.jpg", "image/jpeg");
      render(<DropZone onFiles={() => undefined} selectedFile={file} multiple />);
      expect(screen.queryByRole("img")).toBeNull();
    });

    it("Browse / Paste action buttons remain available alongside the selected thumbnail", () => {
      const file = makeFile("hero.jpg", "image/jpeg");
      render(<DropZone onFiles={() => undefined} selectedFile={file} />);
      expect(screen.getByRole("button", { name: /Browse files/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Paste from clipboard/i })).toBeInTheDocument();
    });
  });

  // ── Format coverage — browser-native decodable ──────────────────────
  //
  // JPEG / PNG / WebP / AVIF / GIF all flow through the same
  // URL.createObjectURL → <img> path. We pin every popular format here
  // so a regression in the detection branch (e.g. accidentally adding
  // a format to the HEIC path) is caught by a dedicated case.
  describe("native-decodable formats render via createObjectURL", () => {
    const cases: Array<{ name: string; type: string; label: string }> = [
      { name: "hero.jpg", type: "image/jpeg", label: "JPEG" },
      { name: "hero.jpeg", type: "image/jpeg", label: "JPEG (.jpeg ext)" },
      { name: "hero.png", type: "image/png", label: "PNG" },
      { name: "hero.webp", type: "image/webp", label: "WebP" },
      { name: "hero.avif", type: "image/avif", label: "AVIF" },
      { name: "hero.gif", type: "image/gif", label: "GIF" },
    ];

    for (const { name, type, label } of cases) {
      it(`${label}: renders <img> with a blob: src`, () => {
        const file = makeFile(name, type);
        render(<DropZone onFiles={() => undefined} selectedFile={file} />);
        const img = screen.getByRole("img");
        expect(img.getAttribute("src") ?? "").toMatch(/^blob:/);
        expect(decodeHeic).not.toHaveBeenCalled();
      });
    }

    it("native-format thumbnails use the Air preview frame and selected check", () => {
      const file = makeFile("hero.png", "image/png");
      const { container } = render(<DropZone onFiles={() => undefined} selectedFile={file} />);
      const img = screen.getByRole("img");
      expect(img.closest(".img-dropzone__preview")).not.toBeNull();
      expect(container.querySelector(".img-dropzone__preview svg")).not.toBeNull();
    });
  });

  // ── Format coverage — HEIC / HEIF (local libheif path) ──────────────
  //
  // The bug that prompted this work: an iPhone HEIC drop showed only
  // the FileImage icon and the user couldn't tell whether the right
  // photo was queued. The fix routes HEIC through local libheif WASM. These
  // tests pin every detection branch + the loading state, so a future
  // refactor can't silently regress to "always FileImage for HEIC".
  describe("HEIC / HEIF formats route through the local codec", () => {
    const heicCases: Array<{ name: string; type: string; label: string }> = [
      { name: "IMG_1804.heic", type: "image/heic", label: ".heic + image/heic" },
      { name: "IMG_1804.HEIC", type: "image/heic", label: "uppercase .HEIC extension" },
      { name: "scan.heif", type: "image/heif", label: ".heif + image/heif" },
      // Safari often reports "" for HEIC dragged from Photos.app — the
      // extension alone must drive detection.
      { name: "photo.heic", type: "", label: "extension-only (Safari empty type)" },
      // Multi-image HEIF burst — the type variant must also detect.
      { name: "burst.heic", type: "image/heic-sequence", label: "image/heic-sequence" },
      { name: "burst.heif", type: "image/heif-sequence", label: "image/heif-sequence" },
      // Type-only signal: no extension, content-type set by some upload
      // pipelines.
      { name: "blob-from-clipboard", type: "image/heic", label: "type-only (no extension)" },
    ];

    for (const { name, type, label } of heicCases) {
      it(`${label}: triggers decodeHeic and never hands a blob: URL to <img>`, async () => {
        const file = makeFile(name, type);
        render(<DropZone onFiles={() => undefined} selectedFile={file} />);
        // A single live region reports the decode phase without duplicate announcements.
        expect(screen.getByRole("status")).toHaveTextContent("Decoding HEIC preview…");
        expect(decodeHeic).toHaveBeenCalledTimes(1);
        await waitFor(() => {
          expect(screen.getByRole("status")).toBeEmptyDOMElement();
        });
        // Even after decode resolves, no <img> in jsdom because the
        // canvas getContext returns null — DropZone falls back to the
        // FileImage icon. The crucial guard is that we never assigned
        // the *file's* blob URL to <img>, which would render a broken-
        // image glyph in real browsers.
        const img = screen.queryByRole("img");
        if (img) {
          expect(img.getAttribute("src") ?? "").not.toMatch(/^blob:/);
        }
      });
    }

    it("a JPEG sneaking in does NOT trigger decodeHeic (negative control)", () => {
      const file = makeFile("hero.jpg", "image/jpeg");
      render(<DropZone onFiles={() => undefined} selectedFile={file} />);
      expect(decodeHeic).not.toHaveBeenCalled();
    });

    it("file change cancels the prior HEIC decode (no stale preview after switch)", async () => {
      const heic = makeFile("first.heic", "image/heic");
      const jpeg = makeFile("second.jpg", "image/jpeg");
      const { rerender } = render(<DropZone onFiles={() => undefined} selectedFile={heic} />);
      expect(decodeHeic).toHaveBeenCalledTimes(1);
      rerender(<DropZone onFiles={() => undefined} selectedFile={jpeg} />);
      // The JPEG path is synchronous — its blob: <img> shows up
      // immediately, and the in-flight HEIC decode's settle callback
      // is no-op'd by the cancel flag.
      const img = screen.getByRole("img");
      expect(img.getAttribute("src") ?? "").toMatch(/^blob:/);
      // No double-call: one decode for the original HEIC, none for the
      // replacement JPEG.
      expect(decodeHeic).toHaveBeenCalledTimes(1);
    });
  });
});

describe("file acquisition recovery", () => {
  it("rejects empty, wrong-type and multi-file selections without replacing the current image", () => {
    const onFiles = vi.fn();
    const { container } = render(
      <DropZone onFiles={onFiles} selectedFile={makeFile("kept.png", "image/png")} />,
    );
    const input = container.querySelector("input")!;
    fireEvent.change(input, { target: { files: [makeFile("empty.png", "image/png", 0)] } });
    expect(screen.getByRole("status")).toHaveTextContent("image is empty");
    fireEvent.change(input, { target: { files: [makeFile("notes.txt", "text/plain")] } });
    expect(screen.getByRole("status")).toHaveTextContent("Choose an image file");
    fireEvent.change(input, {
      target: { files: [makeFile("a.png", "image/png"), makeFile("b.png", "image/png")] },
    });
    expect(screen.getByRole("status")).toHaveTextContent("one image at a time");
    expect(screen.getByText("kept.png")).toBeInTheDocument();
    expect(onFiles).not.toHaveBeenCalled();
    const valid = makeFile("next.png", "image/png");
    fireEvent.change(input, { target: { files: [valid] } });
    expect(onFiles).toHaveBeenCalledWith([valid]);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("reports denied and empty clipboard reads with Browse still available", async () => {
    const read = vi.fn().mockRejectedValueOnce(new Error("denied")).mockResolvedValueOnce([]);
    vi.stubGlobal("navigator", { clipboard: { read } });
    try {
      render(<DropZone onFiles={() => undefined} />);
      fireEvent.click(screen.getByRole("button", { name: "Paste from clipboard" }));
      await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("couldn’t be read"));
      fireEvent.click(screen.getByRole("button", { name: "Paste from clipboard" }));
      await waitFor(() =>
        expect(screen.getByRole("status")).toHaveTextContent("No image was found"),
      );
      expect(screen.getByRole("button", { name: "Browse files" })).toBeEnabled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each(["browse", "replacement", "unmount"])(
    "drops a pending clipboard result after %s and ignores duplicate reads",
    async (interruption) => {
      let resolveRead!: (items: unknown[]) => void;
      const read = vi.fn(
        () =>
          new Promise((resolve) => {
            resolveRead = resolve;
          }),
      );
      vi.stubGlobal("navigator", { clipboard: { read } });
      const onFiles = vi.fn();
      try {
        const view = render(<DropZone onFiles={onFiles} />);
        const button = screen.getByRole("button", { name: "Paste from clipboard" });
        fireEvent.click(button);
        fireEvent.click(button);
        expect(read).toHaveBeenCalledTimes(1);
        if (interruption === "browse")
          fireEvent.click(screen.getByRole("button", { name: "Browse files" }));
        else if (interruption === "replacement")
          view.rerender(
            <DropZone onFiles={onFiles} selectedFile={makeFile("new.png", "image/png")} />,
          );
        else view.unmount();
        await act(async () =>
          resolveRead([
            {
              types: ["image/png"],
              getType: async () => new Blob(["image"], { type: "image/png" }),
            },
          ]),
        );
        expect(onFiles).not.toHaveBeenCalled();
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );
});
