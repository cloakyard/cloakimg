import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { TapFixPanel } from "./TapFixPanel";

const model = vi.hoisted(() => ({
  source: {},
  faces: vi.fn(),
  mask: vi.fn(),
  requestFaces: vi.fn(),
  requestMask: vi.fn(),
}));
vi.mock("../EditorContext", () => ({
  useEditorReadOnly: () => ({ doc: { working: model.source } }),
}));
vi.mock("../ai/capabilities/detect-face/hook", () => ({
  useDetectFaces: () => ({
    state: { status: "idle" },
    peek: model.faces,
    requestExplicit: model.requestFaces,
  }),
}));
vi.mock("../ai/useSubjectMask", () => ({
  useSubjectMask: () => ({
    state: { status: "idle" },
    peek: model.mask,
    requestExplicit: model.requestMask,
  }),
}));

function pendingRequest() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("Tap to fix analysis", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    model.faces.mockReturnValue(null);
    model.mask.mockReturnValue(null);
  });

  it("distinguishes unanalysed photos, no matches, and actual detections", () => {
    const view = render(<TapFixPanel />);
    expect(screen.getByRole("status")).toHaveTextContent("Faces not checked");
    expect(screen.getByRole("status").querySelector("svg")).toBeNull();
    model.faces.mockReturnValue([]);
    view.rerender(<TapFixPanel />);
    expect(screen.getByRole("status")).toHaveTextContent("No faces found");
    model.faces.mockReturnValue([{}, {}]);
    model.mask.mockReturnValue({});
    view.rerender(<TapFixPanel />);
    expect(screen.getByRole("status")).toHaveTextContent("2 faces found");
    expect(screen.getByRole("status")).toHaveTextContent("Subject mapped");
    expect(screen.getByRole("button", { name: "AI ready" })).toBeDisabled();
  });

  it("starts the second model only after the first resolves", async () => {
    const first = pendingRequest();
    model.requestFaces.mockReturnValue(first.promise);
    render(<TapFixPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Warm up AI" }));
    expect(model.requestMask).not.toHaveBeenCalled();
    first.resolve();
    await waitFor(() => expect(model.requestMask).toHaveBeenCalledTimes(1));
  });

  it("does not open a new consent dialog after leaving the tool", async () => {
    const first = pendingRequest();
    model.requestFaces.mockReturnValue(first.promise);
    const view = render(<TapFixPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Warm up AI" }));
    view.unmount();
    first.resolve();
    await first.promise;
    expect(model.requestMask).not.toHaveBeenCalled();
  });
});
