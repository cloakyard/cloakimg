// TapFixPanel.tsx — Lightweight intro card for the Tap-to-Fix tool.
// The real interaction happens on the canvas (TapFixTool); this panel
// just sets expectations and surfaces a "warm up the AI" button so
// users who want instant tap response can prime the models before
// they start clicking.
//
// Kept deliberately minimal: every line of UI here is a line of UI
// competing with the tool's "tap anything" promise. The user should
// read the panel once, look at the canvas, and not need to come back.

import { useEffect, useRef } from "react";
import { I } from "../../components/icons";
import { useEditorReadOnly } from "../EditorContext";
import { useDetectFaces } from "../ai/capabilities/detect-face/hook";
import { useSubjectMask } from "../ai/useSubjectMask";

export function TapFixPanel() {
  const { doc } = useEditorReadOnly();
  const subjectMask = useSubjectMask();
  const faces = useDetectFaces();
  const subjectReady = !!subjectMask.peek();
  const detections = faces.peek();
  const facesReady = detections !== null;

  const source = doc?.working;
  const currentSource = useRef(source);
  useEffect(() => {
    currentSource.current = source;
    return () => {
      currentSource.current = undefined;
    };
  }, [source]);
  const busy = [faces.state.status, subjectMask.state.status].some(
    (status) => status === "needs-consent" || status === "loading",
  );

  const primeAll = async () => {
    // Each service owns its consent dialog. Let the first request settle before
    // asking about the second model, and stop if the user leaves this photo.
    try {
      if (!facesReady) await faces.requestExplicit();
      if (source && currentSource.current === source && !subjectReady) {
        await subjectMask.requestExplicit();
      }
    } catch {
      // Dismissal ends this warm-up. Service errors remain available for retry.
    }
  };

  return (
    <>
      <div className="flex items-start gap-2 air-radius-panel border border-border-soft bg-surface-soft px-3 py-2.5">
        <I.Wand size={14} className="mt-0.5 shrink-0 text-text" />
        <div className="flex-1 text-[0.8125rem] leading-relaxed text-text">
          <div className="font-medium">Tap anything on the photo.</div>
          <div className="mt-1 text-text-muted">
            CloakIMG figures out what you tapped and offers 2–3 things to do with it. Tap a face →
            redact options. Tap the subject → background tools. Tap anywhere else → spot heal.
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5" role="status">
        <ReadinessChip
          label={
            detections !== null
              ? detections.length === 0
                ? "No faces found"
                : `${detections.length} ${detections.length === 1 ? "face" : "faces"} found`
              : faces.state.status === "loading"
                ? "Checking faces…"
                : faces.state.status === "error"
                  ? "Face check failed"
                  : "Faces not checked"
          }
          ready={facesReady}
        />
        <ReadinessChip
          label={
            subjectReady
              ? "Subject mapped"
              : subjectMask.state.status === "loading"
                ? "Mapping subject…"
                : subjectMask.state.status === "error"
                  ? "Subject mapping failed"
                  : "Subject not mapped"
          }
          ready={subjectReady}
        />
      </div>

      {!doc ? null : (
        <button
          type="button"
          onClick={primeAll}
          disabled={busy || (facesReady && subjectReady)}
          className="air-button img-control--compact justify-center"
        >
          <I.Sparkles size={16} />
          {facesReady && subjectReady ? "AI ready" : busy ? "Warming up…" : "Warm up AI"}
        </button>
      )}

      <div className="text-[0.8125rem] leading-relaxed text-text-muted">
        Warming up runs both models on this image once so the next tap is instant. You can also just
        tap — the models run on demand the first time you need them.
      </div>
    </>
  );
}

function ReadinessChip({ label, ready }: { label: string; ready: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 air-radius-chip border px-2 py-px text-[0.8125rem] font-medium ${
        ready
          ? "border-[var(--air-success)] bg-[var(--air-success-soft)] text-success"
          : "border-border-soft bg-page-bg text-text-muted"
      }`}
    >
      {ready && <I.Check size={12} stroke={2.5} aria-hidden="true" />}
      {label}
    </span>
  );
}
