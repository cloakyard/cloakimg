import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { Landing } from "./Landing";

// Actual motion and replay run in the production browser gate.
vi.mock("../../docs/air/artwork.mjs", () => ({
  mountAirArtwork: () => ({ destroy() {} }),
}));

describe("Landing", () => {
  it("renders the photo entry, local-processing facts and the Cloakyard-family mark", () => {
    render(<Landing onStart={() => undefined} />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Your photos. Your way.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Browse files" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Your photos stay on your device." }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("CloakIMG home").querySelector("img")).toHaveAttribute(
      "src",
      "/composer/cloakimg-light.webp",
    );
    expect(screen.queryByLabelText("Product context")).not.toBeInTheDocument();
  });

  it("adjusts only the sample print and returns focus to the slider on reset", () => {
    const onStart = vi.fn();
    const onIntent = vi.fn();
    render(<Landing onStart={onStart} onIntent={onIntent} />);

    const slider = screen.getByRole("slider", { name: "Saturation" });
    const print = screen.getByRole("img", { name: /sailboat off the coast/ });
    // The Composer hero cannot supply definitions for the independent colour study.
    expect(print.querySelector("image")).toHaveAttribute(
      "href",
      expect.stringContaining("data:image/svg+xml"),
    );
    expect(print.querySelector("clipPath#photo-window rect")).toBeInTheDocument();
    fireEvent.change(slider, { target: { value: "-100" } });
    expect(print.querySelector("feColorMatrix")).toHaveAttribute("values", "0");
    expect(slider).toHaveAttribute("aria-valuetext", "−100, monochrome");
    fireEvent.click(screen.getByRole("button", { name: "Reset saturation" }));
    expect(print.querySelector("feColorMatrix")).toHaveAttribute("values", "1");
    expect(slider).toHaveFocus();
    expect(onIntent).not.toHaveBeenCalled();
    expect(onStart).not.toHaveBeenCalled();
  });

  it("toggles cut guides on the sample sheet without starting a project", () => {
    const onStart = vi.fn();
    const onIntent = vi.fn();
    render(<Landing onStart={onStart} onIntent={onIntent} />);

    const guides = screen.getByRole("button", { name: "Cut guides", pressed: true });
    fireEvent.click(guides);
    expect(guides.closest("figure")).toHaveAttribute("data-guides", "false");
    expect(guides).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(guides);
    expect(guides.closest("figure")).toHaveAttribute("data-guides", "true");
    expect(onStart).not.toHaveBeenCalled();
    expect(onIntent).not.toHaveBeenCalled();
  });

  it("opens the shared project dialog and reports intent before starting", () => {
    const onIntent = vi.fn();
    render(<Landing onStart={() => undefined} onIntent={onIntent} />);

    fireEvent.click(screen.getByRole("button", { name: "Open editor" }));

    expect(onIntent).toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Start a new project" })).toHaveAttribute(
      "aria-modal",
      "true",
    );
    expect(screen.getByText("Files never leave your browser")).toBeInTheDocument();
  });
});
