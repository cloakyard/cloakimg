// App.tsx — Routes the user from the landing page into the editor with
// the document they chose (uploaded image OR blank canvas at a preset
// size). The editor (and Fabric.js with it) is split into a separate
// chunk via `lazy`, so the landing page only ships the bytes it needs;
// Fabric is fetched in the background as soon as the user starts to
// interact, masking the load behind the StartModal.

import { useAirVisibleViewport } from "../docs/air/visible-viewport.ts";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Spinner } from "./editor/atoms";
import { Landing } from "./landing/Landing";
import { rememberRecent } from "./landing/recents";
import { ReloadPrompt } from "./landing/ReloadPrompt";
import type { StartChoice } from "./landing/StartModal";

const UnifiedEditor = lazy(() =>
  import("./editor/UnifiedEditor").then((m) => ({ default: m.UnifiedEditor })),
);

/** Kick off the editor chunk download as soon as the user signals
 *  intent to enter the editor (opens StartModal, drops a file on the
 *  hero, etc.). The promise is fire-and-forget — the result is
 *  cached by the bundler so React.lazy resolves instantly when the
 *  Suspense boundary renders. */
function preloadEditor() {
  void import("./editor/UnifiedEditor");
}

export function App() {
  useAirVisibleViewport();
  const [choice, setChoice] = useState<StartChoice | null>(null);

  // A missed file drop must not navigate away from the current work. Text and
  // links keep their native drag behaviour; accepted drops stop at DropZone.
  useEffect(() => {
    const preventFileNavigation = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    };
    window.addEventListener("dragover", preventFileNavigation);
    window.addEventListener("drop", preventFileNavigation);
    return () => {
      window.removeEventListener("dragover", preventFileNavigation);
      window.removeEventListener("drop", preventFileNavigation);
    };
  }, []);

  const onStart = useCallback((next: StartChoice) => {
    setChoice(next);
    if (next.kind === "upload") void rememberRecent(next.file);
  }, []);

  // PWA "Open with CloakIMG" path. When the user picks the app from
  // the OS file menu, the LaunchQueue API delivers FileSystemFileHandles
  // here. We resolve each handle to a File and feed it through the same
  // upload flow as drag/drop, skipping the StartModal entirely. Only
  // installed PWAs on Chromium-based browsers expose launchQueue today.
  useEffect(() => {
    const lq = window.launchQueue;
    if (!lq) return;
    lq.setConsumer((params) => {
      const handle = params.files[0];
      if (!handle) return;
      preloadEditor();
      void handle.getFile().then((file) => {
        onStart({ kind: "upload", file });
      });
    });
  }, [onStart]);

  if (!choice) {
    return (
      <>
        <Landing onStart={onStart} onIntent={preloadEditor} />
        <ReloadPrompt />
      </>
    );
  }
  return (
    <>
      <Suspense fallback={<EditorLoading />}>
        <UnifiedEditor initialDoc={choice} onExit={() => setChoice(null)} />
      </Suspense>
      <ReloadPrompt deferUpdate />
    </>
  );
}

function EditorLoading() {
  return (
    <div role="status" className="flex h-full w-full items-center justify-center bg-page-bg">
      <Spinner label="Loading editor…" />
    </div>
  );
}
