import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, it, expect, vi } from "vite-plus/test";
import { NumberField } from "./NumberField";
describe("precision input", () => {
  it.each([{ isComposing: true }, { keyCode: 229 }])(
    "keeps a numeric draft while confirming composition (%j)",
    (composition) => {
      const commit = vi.fn();
      render(<NumberField label="Width" value={320} min={1} max={4096} onCommit={commit} />);
      const input = screen.getByRole("spinbutton", { name: "Width" });
      fireEvent.change(input, { target: { value: "640" } });
      fireEvent.keyDown(input, { key: "Enter", ...composition });
      expect(commit).not.toHaveBeenCalled();
      expect(input).toHaveValue(640);
      fireEvent.keyDown(input, { key: "Enter" });
      expect(commit).toHaveBeenCalledExactlyOnceWith(640);
    },
  );
  it("retains partial and out-of-range drafts without coercing or editing the image", () => {
    const commit = vi.fn();
    render(
      <NumberField
        label="Exposure"
        value={0}
        min={-2}
        max={2}
        step={0.1}
        unit="EV"
        onCommit={commit}
      />,
    );
    const input = screen.getByRole("spinbutton");
    for (const value of ["", "2.5", "0.15"]) {
      fireEvent.change(input, { target: { value } });
      fireEvent.blur(input);
      expect(input).toHaveValue(value === "" ? null : Number(value));
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(commit).not.toHaveBeenCalled();
    }
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input).toHaveValue(0);
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("lets Escape reach the dialog once a draft has been reverted", () => {
    const parentKey = vi.fn();
    render(
      <div onKeyDown={parentKey}>
        <NumberField label="Width" value={320} min={1} max={4096} onCommit={vi.fn()} />
      </div>,
    );
    const input = screen.getByRole("spinbutton", { name: "Width" });
    fireEvent.change(input, { target: { value: "300" } });
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input).toHaveValue(320);
    expect(parentKey).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: "Escape" });
    expect(parentKey).toHaveBeenCalledOnce();
  });
  it("commits one signed value on Enter and preserves keyboard precision", async () => {
    const commit = vi.fn();
    function Field() {
      const [value, set] = useState(0);
      return (
        <NumberField
          label="Exposure"
          value={value}
          min={-2}
          max={2}
          step={0.1}
          onCommit={(v) => {
            set(v);
            commit(v);
          }}
        />
      );
    }
    const user = userEvent.setup();
    render(<Field />);
    const input = screen.getByRole("spinbutton");
    await user.click(input);
    await user.clear(input);
    await user.type(input, "-1.2{Enter}");
    expect(commit).toHaveBeenCalledExactlyOnceWith(-1.2);
    await user.click(input);
    // JSDOM has no native keyboard default action; browser journeys exercise it.
    fireEvent.keyDown(input, { key: "ArrowUp" });
    fireEvent.change(input, { target: { value: "-1.1" } });
    fireEvent.keyUp(input, { key: "ArrowUp" });
    expect(input).toHaveValue(-1.1);
    await user.keyboard("{Shift>}{ArrowUp}{/Shift}");
    expect(input).toHaveValue(-0.1);
  });
});
