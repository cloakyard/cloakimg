import { act, fireEvent, render, screen } from "@testing-library/react";
import type { RegisterSWOptions } from "virtual:pwa-register/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { ReloadPrompt } from "./ReloadPrompt";
const pwa = vi.hoisted(() => ({
  useRegisterSW: vi.fn(),
  setNeedRefresh: vi.fn(),
  setOfflineReady: vi.fn(),
}));
vi.mock("virtual:pwa-register/react", () => ({ useRegisterSW: pwa.useRegisterSW }));
function setup({ needRefresh = false, offlineReady = false, deferUpdate = false } = {}) {
  pwa.useRegisterSW.mockReturnValue({
    needRefresh: [needRefresh, pwa.setNeedRefresh],
    offlineReady: [offlineReady, pwa.setOfflineReady],
  });
  return render(<ReloadPrompt deferUpdate={deferUpdate} />);
}
function registerWorker() {
  const worker = Object.assign(new EventTarget(), {
    state: "installed",
    postMessage: vi.fn(),
  });
  const registration = Object.assign(new EventTarget(), {
    waiting: worker,
    active: null,
    installing: null,
    update: vi.fn().mockResolvedValue(undefined),
  });
  const options = pwa.useRegisterSW.mock.calls[0]?.[0] as RegisterSWOptions;
  act(() =>
    options.onRegisteredSW?.("/sw.js", registration as unknown as ServiceWorkerRegistration),
  );
  return { worker, registration, options };
}
describe("ReloadPrompt", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: Object.assign(new EventTarget(), { controller: null }),
    });
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(navigator, "serviceWorker");
  });
  it("stays hidden until the worker reports a user-facing state", () => {
    setup();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
  it("announces honest caching and pauses dismissal for pointer and focus", () => {
    vi.useFakeTimers();
    setup({ offlineReady: true });
    const notice = screen.getByRole("region");
    expect(notice).toHaveTextContent("Core app cached");
    expect(notice).toHaveTextContent("Some features may still need a connection");
    fireEvent.pointerEnter(notice);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(pwa.setOfflineReady).not.toHaveBeenCalled();
    fireEvent.pointerLeave(notice);
    fireEvent.focus(screen.getByRole("button"));
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(pwa.setOfflineReady).not.toHaveBeenCalled();
    fireEvent.blur(screen.getByRole("button"));
    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(pwa.setOfflineReady).toHaveBeenCalledWith(false);
  });
  it("guards repeat updates, retains focusability and hides decorative icons", () => {
    vi.useFakeTimers();
    setup({ needRefresh: true });
    const { worker } = registerWorker();
    const update = screen.getByRole("button", { name: "Update and reload" });
    fireEvent.click(update);
    fireEvent.click(update);
    expect(worker.postMessage).toHaveBeenCalledTimes(1);
    expect(worker.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
    expect(update).toHaveAttribute("aria-disabled", "true");
    expect(update).toHaveTextContent("Updating…");
    for (const svg of screen.getByRole("region").querySelectorAll("svg"))
      expect(svg).toHaveAttribute("aria-hidden", "true");
  });
  it("retains work and offers retry after activation failure", async () => {
    vi.useFakeTimers();
    setup({ needRefresh: true });
    const { worker } = registerWorker();
    worker.postMessage.mockImplementationOnce(() => {
      throw new Error("unavailable");
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Update and reload" }));
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Your work is still here");
    const retry = screen.getByRole("button", { name: "Try again" });
    expect(retry).not.toBeDisabled();
    fireEvent.click(retry);
    expect(worker.postMessage).toHaveBeenCalledTimes(2);
  });
  it("waits for the selected worker and offers retry when activation stalls", () => {
    vi.useFakeTimers();
    setup({ needRefresh: true });
    const { worker } = registerWorker();
    fireEvent.click(screen.getByRole("button", { name: "Update and reload" }));
    worker.state = "activating";
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByRole("button", { name: "Updating…" })).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(13_000);
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Your work is still here");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
  it("defers activation while editing and ignores another tab's activation", () => {
    setup({ needRefresh: true, deferUpdate: true });
    const { worker } = registerWorker();
    const update = screen.getByRole("button", { name: "Update and reload" });
    fireEvent.click(update);
    expect(worker.postMessage).not.toHaveBeenCalled();
    expect(screen.getByRole("region")).toHaveTextContent("return home to update");
    const options = pwa.useRegisterSW.mock.calls[0]?.[0] as RegisterSWOptions;
    act(() => options.onNeedReload?.());
    expect(pwa.setNeedRefresh).toHaveBeenCalledWith(true);
    expect(worker.postMessage).not.toHaveBeenCalled();
  });
  it("keeps a pending update available after Later and returning from an editor", () => {
    const view = setup({ needRefresh: true });
    fireEvent.click(screen.getByRole("button", { name: "Dismiss update notification" }));
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(pwa.setNeedRefresh).not.toHaveBeenCalled();
    view.rerender(<ReloadPrompt deferUpdate />);
    view.rerender(<ReloadPrompt />);
    expect(screen.getByRole("button", { name: "Update and reload" })).toBeInTheDocument();
  });
  it("checks for a deployed worker on foreground, throttled to once a minute", async () => {
    setup();
    const { registration } = registerWorker();
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await Promise.resolve();
    });
    window.dispatchEvent(new Event("focus"));
    expect(registration.update).toHaveBeenCalledTimes(1);
  });
});
