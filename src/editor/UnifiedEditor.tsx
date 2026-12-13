import { useFileDrop } from "../utils/useFileDrop";
import { imageSelectionError } from "../utils/imageSelectionError";
// UnifiedEditor.tsx — The single CloakIMG editor surface.
//
// Mounts the EditorProvider and arranges the chrome around the canvas.
// All real work (image loading, history, mode toggling) lives in the
// context so individual tools can focus on their own concerns.

import { useCallback, useEffect, useState } from "react";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { I } from "../components/icons";
import type { StartChoice } from "../landing/StartModal";
import { Spinner } from "./atoms";
import { BatchCanvas, BatchPanel } from "./BatchView";
import {
  EditorProvider,
  useActiveTool,
  useEditorActions,
  useEditorReadOnly,
  useToolState,
} from "./EditorContext";
// Side-effect import: mutates Fabric's static ownDefaults to apply the
// Air paper-accent to every selectable object's border / handles /
// IText cursor. Must be imported before any Fabric Canvas is created.
import "./fabricDefaults";
import { ExportModal, type ExportSettings } from "./ExportModal";
import { FilePropertiesModal } from "./FilePropertiesModal";
import { HistoryScrubber } from "./HistoryScrubber";
import { MaskConsentHost } from "./ai/ui/MaskConsentHost";
import { DetectFaceConsentHost } from "./ai/capabilities/detect-face/ConsentHost";
import { DepthConsentHost } from "./ai/capabilities/depth/ConsentHost";
import { MobileEditorSurface } from "./MobileEditorSurface";
import { PropertiesPanel } from "./PropertiesPanel";
import { StageHost, StageProvider } from "./StageHost";
import { CompactToolNav } from "./CompactToolNav";
import { ToolRail } from "./ToolRail";
import { ToolSearchModal } from "./ToolSearchModal";
import { ToolStage } from "./ToolStage";
import { TopBar } from "./TopBar";
import { useKeyboardShortcuts } from "./useKeyboardShortcuts";

interface Props {
  initialDoc: StartChoice;
  onExit: () => void;
}

export function UnifiedEditor({ initialDoc, onExit }: Props) {
  // The card-variant ErrorBoundary sits *above* EditorProvider so a
  // render failure inside the editor subtree (a fabric internal, an
  // AI worker callback that arrives mid-render, the rare consent-flow
  // race that the user reported on first model download) recovers in
  // place rather than tripping the app-level modal boundary's "Go to
  // home" route. Default primary action is "Try again" (key-bump
  // remount); the secondary "Back to start" calls onExit so the user
  // chooses landing only if they explicitly want to bail.
  return (
    <ErrorBoundary
      variant="card"
      subsystem="panel"
      secondaryAction={{
        label: "Back to start",
        onClick: onExit,
        icon: <I.ArrowRight size={14} style={{ transform: "scaleX(-1)" }} />,
      }}
    >
      <EditorProvider initialDoc={initialDoc} onExit={onExit}>
        <StageProvider>
          <EditorShell />
        </StageProvider>
      </EditorProvider>
    </ErrorBoundary>
  );
}

function EditorShell() {
  // The chrome reads only the read-only + actions slices plus the cheap
  // `activeTool` primitive (the rail) — never the live tool state — so it
  // no longer re-renders on every slider tick. The one consumer that
  // needs live tool state (keyboard shortcuts) lives in its own
  // null-rendering child below.
  const { layout, mode, loading, busyLabel, error, exportOpen, canCancelCurrentTool } =
    useEditorReadOnly();
  const { setActiveTool, cancelCurrentTool, closeExport, undo, redo, replaceWithFile } =
    useEditorActions();
  const activeTool = useActiveTool();
  const isMobile = layout === "mobile";
  const isTablet = layout === "tablet";

  const [exportSettings, setExportSettings] = useState<ExportSettings>({
    format: 2, // WebP
    quality: 0.82,
    sizeBucket: 1,
  });
  const [intakeError, setIntakeError] = useState("");
  const [filePropsOpen, setFilePropsOpen] = useState(false);
  const [moveRequest, setMoveRequest] = useState(0);
  const [toolSearchOpen, setToolSearchOpen] = useState(false);
  const [toolSearchKeyboardOpen, setToolSearchKeyboardOpen] = useState(false);

  const openToolSearch = useCallback((keyboard: boolean) => {
    setToolSearchKeyboardOpen(keyboard);
    setToolSearchOpen(true);
  }, []);

  // Cmd/Ctrl+Z and Cmd/Ctrl+Shift+Z global shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.ctrlKey || e.metaKey;
      if (!meta || e.key.toLowerCase() !== "z") return;
      e.preventDefault();
      if (e.shiftKey) void redo();
      else void undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [redo, undo]);

  // Esc on desktop/tablet → cancel the current tool session. Mirrors
  // mobile's ✕ tap (which `MobileEditorSurface` already wires up
  // separately on its open-panel listener). Skipped when:
  //   • The active tool has no rollback-able work (`canCancelCurrentTool`
  //     is false) — Esc shouldn't blank a clean session.
  //   • The user is typing in an input / textarea / Fabric IText editor
  //     — Esc there cancels the input edit, not the whole tool.
  //   • A modal is open (Export, FileProps, Privacy) — they own their
  //     own Esc handling and should take priority.
  useEffect(() => {
    if (isMobile) return;
    if (!canCancelCurrentTool) return;
    if (exportOpen || filePropsOpen || toolSearchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key !== "Escape" ||
        e.defaultPrevented ||
        document.querySelector('[role="dialog"], [role="listbox"]')
      )
        return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          'input, textarea, [contenteditable=true], [role="combobox"], [role="listbox"], [role="option"], [role="dialog"], [role="menu"]',
        )
      )
        return;
      e.preventDefault();
      void cancelCurrentTool();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    isMobile,
    canCancelCurrentTool,
    exportOpen,
    filePropsOpen,
    toolSearchOpen,
    cancelCurrentTool,
  ]);

  // CloakPDF parity: ⌘K / Ctrl+K opens the searchable tool index.
  // The same catalogue remains available from a hardware keyboard at every width.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== "k") {
        return;
      }
      if (exportOpen || filePropsOpen || toolSearchOpen) return;
      event.preventDefault();
      openToolSearch(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [exportOpen, filePropsOpen, toolSearchOpen, openToolSearch]);

  const canReplace = mode === "single" && !loading && !busyLabel && !exportOpen && !toolSearchOpen;
  const openReplacement = useCallback(
    async (files: File[]) => {
      if (!files.length) return;
      const problem = imageSelectionError(files, false);
      setIntakeError(problem ?? "");
      if (problem) return;
      try {
        await replaceWithFile(files[0]);
      } catch (err) {
        setIntakeError(err instanceof Error ? err.message : "Choose another image.");
      }
    },
    [replaceWithFile],
  );

  useEffect(() => {
    if (!canReplace || filePropsOpen) return;
    const onPaste = (event: ClipboardEvent) => {
      if (
        (event.target as Element | null)?.closest?.(
          'input, textarea, [contenteditable], [role="dialog"]',
        )
      )
        return;
      const files = Array.from(event.clipboardData?.files ?? []).filter((file) =>
        file.type.startsWith("image/"),
      );
      if (!files.length) return;
      event.preventDefault();
      void openReplacement(files);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [canReplace, filePropsOpen, openReplacement]);

  const drop = useFileDrop(openReplacement, canReplace && !filePropsOpen);

  return (
    <main
      {...drop.handlers}
      data-file-hover={drop.over ? "Release to replace image" : undefined}
      className="editor-shell air-safe-frame relative h-full w-full overflow-hidden font-sans text-text"
    >
      <h1 className="sr-only">CloakIMG editor</h1>
      <KeyboardShortcuts />
      <div className="relative flex h-full w-full flex-col">
        {intakeError && mode === "single" && (
          <div className="flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-2">
            <span role="alert">{intakeError}</span>
            <button
              type="button"
              className="air-button air-button--quiet img-control--compact"
              onClick={() => setIntakeError("")}
            >
              Dismiss
            </button>
          </div>
        )}
        {error && <ErrorBanner message={error} />}
        {loading && <LoadingBanner />}
        {busyLabel && <BusyOverlay label={busyLabel} />}

        <TopBar onShowFileProps={() => setFilePropsOpen(true)} />
        <div className={`flex min-h-0 flex-1 ${isMobile && mode === "batch" ? "flex-col" : ""}`}>
          {isTablet && mode === "single" ? (
            <CompactToolNav
              vertical
              activeTool={activeTool}
              onSelect={setActiveTool}
              onOpenSearch={() => openToolSearch(false)}
            />
          ) : (
            !isMobile &&
            mode === "single" && (
              <ToolRail
                activeTool={activeTool}
                onSelect={setActiveTool}
                onOpenSearch={() => openToolSearch(false)}
              />
            )
          )}

          <div className="editor-stage-column flex min-h-0 min-w-0 flex-1 flex-col">
            {mode === "batch" ? (
              <BatchCanvas isMobile={isMobile} />
            ) : isMobile ? (
              // Portrait stacks controls; short landscape keeps the photo alongside them.
              <div className="editor-mobile-stage-layout flex min-h-0 flex-1 flex-col">
                <div
                  data-air-notice-preview=""
                  className="editor-mobile-stage flex min-h-0 flex-1 flex-col overflow-hidden"
                >
                  <StageHost />
                  <ToolStage />
                </div>
                {mode === "single" && (
                  <MobileEditorSurface
                    moveRequest={moveRequest}
                    onOpenSearch={() => openToolSearch(false)}
                  />
                )}
              </div>
            ) : (
              // StageHost mounts the live ImageCanvas + Fabric instance
              // exactly once; ToolStage renders only the active tool's
              // hook bindings (no canvas of its own), so swapping tools
              // doesn't tear down the canvas. This is what eliminates
              // the flash on tool change.
              //
              // HistoryScrubber sits below the canvas as a flex-shrink-0
              // row so the canvas above it (flex-1) reclaims any space
              // the scrubber doesn't use; when the scrubber returns null
              // (no history yet, or mobile) the layout is identical to
              // pre-scrubber chrome.
              <div className="flex min-h-0 flex-1 flex-col">
                <div data-air-notice-preview="" className="flex min-h-0 flex-1 flex-col">
                  <StageHost />
                  <ToolStage />
                </div>
                <HistoryScrubber />
              </div>
            )}
          </div>

          {!isMobile && mode === "single" && <PropertiesPanel collapsed={isTablet} />}
          {mode === "batch" && <BatchPanel collapsed={isTablet} compact={isMobile} />}
        </div>
      </div>

      {exportOpen && (
        <ExportModal
          layout={layout}
          settings={exportSettings}
          onPatch={(next) => setExportSettings((prev) => ({ ...prev, ...next }))}
          onClose={closeExport}
        />
      )}

      {filePropsOpen && (
        <FilePropertiesModal
          onReplace={canReplace ? openReplacement : undefined}
          layout={layout}
          onClose={() => setFilePropsOpen(false)}
        />
      )}

      {toolSearchOpen && mode === "single" && (
        <ToolSearchModal
          keyboard={toolSearchKeyboardOpen}
          onClose={() => setToolSearchOpen(false)}
          onSelect={async (id) => {
            await setActiveTool(id);
            if (id === "move") setMoveRequest((value) => value + 1);
          }}
        />
      )}

      {/* Silent boundary — a render failure in the AI consent subtree
          (model download race, worker crash, etc.) blanks just this
          host. The next user-driven AI interaction remounts it with
          fresh state. Editor remains fully usable around it. */}
      <ErrorBoundary variant="silent" subsystem="consent">
        <MaskConsentHost />
        <DetectFaceConsentHost />
        <DepthConsentHost />
      </ErrorBoundary>
    </main>
  );
}

// Keyboard shortcuts need the *live* tool state (e.g. nudging values,
// reading the active tool), so this subscriber re-renders on every
// slider tick. Isolating it in its own null-rendering component keeps
// that per-tick churn off the whole EditorShell chrome tree.
function KeyboardShortcuts() {
  const toolState = useToolState();
  const { setActiveTool, patchTool, getFabricCanvas, commit, setView } = useEditorActions();
  const resetZoom = useCallback(
    (target: "fit" | "100") => {
      // `view.zoom` is a multiplier on top of fit-scale; 1 === fit.
      // The "100" preset is a coarse "zoom in" — true 1:1 pixels would
      // need the live container size which the canvas owns.
      setView((v) => ({
        ...v,
        zoom: target === "fit" ? 1 : 2.5,
        panX: 0,
        panY: 0,
      }));
    },
    [setView],
  );
  useKeyboardShortcuts({
    setActiveTool,
    patchTool,
    resetZoom,
    toolState,
    getFabricCanvas,
    commit,
  });
  return null;
}

function LoadingBanner() {
  return (
    <div className="absolute inset-0 z-200 flex items-center justify-center bg-page-bg">
      <Spinner label="Loading image…" />
    </div>
  );
}

/** Translucent overlay shown while a heavy operation (e.g. baking a
 *  Filter preset into history at full resolution) is blocking the
 *  main thread. Lighter than `LoadingBanner` so the editor stays
 *  visible behind the spinner — the user knows what's being worked
 *  on, just that they can't interact for a moment. */
function BusyOverlay({ label }: { label: string }) {
  return (
    <div
      className="absolute inset-0 z-150 flex items-center justify-center bg-[var(--air-scrim)]"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="flex items-center gap-3 air-radius-panel border border-border bg-surface px-5 py-4 shadow-[var(--air-shadow-menu)]">
        <Spinner size={22} />
        <span className="text-[0.8125rem] font-medium text-text">{label}</span>
      </div>
    </div>
  );
}

function ErrorBanner({ message }: { message: string }) {
  const { exit } = useEditorActions();
  return (
    <div className="absolute inset-0 z-200 flex items-center justify-center bg-[var(--air-scrim)] px-6">
      <div
        role="alert"
        className="flex w-full max-w-sm flex-col items-center gap-5 air-radius-panel border border-border bg-surface px-7 py-8 text-center shadow-[var(--air-shadow-dialog)]"
      >
        <div className="cloak-dialog__icon h-14 w-14">
          <I.Triangle size={26} stroke={1.75} />
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="text-[1.25rem] font-medium tracking-tight">Couldn't open this image</div>
          <div className="text-[0.8125rem] leading-relaxed text-text-muted">
            The file may be corrupted, in an unsupported format, or no longer available on this
            device.
          </div>
          {message && (
            <div className="tabular-nums mt-2 max-h-20 overflow-auto rounded-md border border-border-soft bg-page-bg px-2.5 py-1.5 text-left text-[0.8125rem] wrap-break-word text-text-muted">
              {message}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={exit}
          className="air-button air-button--primary img-control--compact w-full justify-center"
        >
          <I.ArrowRight size={14} style={{ transform: "scaleX(-1)" }} />
          Back to start
        </button>
      </div>
    </div>
  );
}
