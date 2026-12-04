import { useFileDrop } from "../utils/useFileDrop";
import { imageSelectionError } from "../utils/imageSelectionError";
import { useAirPresence } from "../../docs/air/presence.tsx";
import { Menu } from "@base-ui/react/menu";
import { NumberField } from "./NumberField";
// BatchView.tsx — When the user toggles into batch mode, the canvas
// swaps for a thumbnail grid (drag/drop to add files) and the right
// panel becomes a recipe builder of reusable steps.

import {
  type DragEvent as ReactDragEvent,
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import { newStepId, type RecipeStep } from "./batch";
import { DropZone } from "../components/DropZone";
import { useEditor } from "./EditorContext";
import { buildStoreZip } from "./zip";
import { FILTER_PRESETS_RECIPES } from "./tools/filterPresets";
import { I } from "../components/icons";
import { SelectControl } from "./SelectControl";

interface CanvasProps {
  isMobile: boolean;
}

export function BatchCanvas({ isMobile }: CanvasProps) {
  const { batchFiles, batchAddFiles, batchClear, setMode } = useEditor();
  const inputRef = useRef<HTMLInputElement>(null);

  const counts = useMemo(() => countByStatus(batchFiles), [batchFiles]);
  const progress = useMemo(() => {
    if (batchFiles.length === 0) return 0;
    const done = counts.done + counts.error;
    return done / batchFiles.length;
  }, [batchFiles.length, counts.done, counts.error]);

  const [intakeError, setIntakeError] = useState("");
  function addSelection(files: File[]) {
    if (!files.length) return;
    const problem = imageSelectionError(files, true);
    setIntakeError(problem ?? "");
    if (!problem) batchAddFiles(files);
  }

  const drop = useFileDrop(addSelection);

  return (
    <section
      aria-label="Batch drop zone"
      {...drop.handlers}
      data-file-hover={drop.over && batchFiles.length ? "Release to add images" : undefined}
      className={`min-h-0 flex-1 overflow-y-auto bg-page-bg ${isMobile ? "p-3.5" : "p-6"}`}
    >
      {isMobile && (
        <button
          type="button"
          className="air-button img-control--compact mb-3"
          onClick={() => setMode("single")}
        >
          <I.ArrowRight size={16} className="rotate-180" /> Back to photo
        </button>
      )}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-medium">
            {batchFiles.length === 0
              ? "Drag images here to start a batch"
              : `Batch · ${batchFiles.length} file${batchFiles.length === 1 ? "" : "s"}`}
          </div>
          {batchFiles.length > 0 && (
            <div className="text-[0.8125rem] text-text-muted">
              {counts.progress} in progress · {counts.done} done · {counts.queued} queued
              {counts.error > 0 ? ` · ${counts.error} failed` : ""}
            </div>
          )}
        </div>
        {batchFiles.length > 0 && (
          <div className="flex gap-1.5">
            <button
              type="button"
              className="air-button air-button--quiet img-control--compact"
              onClick={batchClear}
            >
              <I.X size={12} /> Clear
            </button>
            <button
              type="button"
              className="air-button img-control--compact"
              onClick={() => inputRef.current?.click()}
            >
              <I.Plus size={12} /> Add files
            </button>
            <input
              ref={inputRef}
              type="file"
              accept="image/*,.heic,.heif"
              multiple
              className="hidden"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                addSelection(files);
                e.target.value = "";
              }}
            />
          </div>
        )}
      </div>

      <div className="relative mb-4 h-1 overflow-hidden rounded-sm bg-border">
        <div
          className="absolute inset-0 origin-left bg-accent"
          style={{
            transform: `scaleX(${progress})`,
            transition: "transform var(--air-motion-dialog) var(--air-ease-out)",
          }}
        />
      </div>

      {intakeError && (
        <p className="img-dropzone__error" role="alert">
          {intakeError}
        </p>
      )}
      {batchFiles.length === 0 ? (
        <DropZone
          multiple
          title="Drop images here to batch-edit"
          subtitle="One or more images · JPG, PNG, WebP, AVIF, GIF, HEIC or HEIF"
          onFiles={addSelection}
        />
      ) : (
        <div
          className="grid gap-2.5"
          style={{
            gridTemplateColumns: isMobile
              ? "repeat(2, minmax(0, 1fr))"
              : "repeat(auto-fill, minmax(140px, 1fr))",
          }}
        >
          {batchFiles.map((f) => (
            <BatchThumb key={f.id} f={f} />
          ))}
        </div>
      )}
    </section>
  );
}

function BatchThumb({ f }: { f: ReturnType<typeof useEditor>["batchFiles"][number] }) {
  return (
    <div className="relative aspect-square overflow-hidden air-radius-panel border border-border bg-surface">
      {f.thumbUrl ? (
        <img
          src={f.thumbUrl}
          alt={f.name}
          width={160}
          height={160}
          className="h-full w-full object-cover"
          style={{ filter: f.status === "queued" ? "opacity(0.6)" : "none" }}
        />
      ) : (
        <div className="h-full w-full bg-page-bg" />
      )}
      {f.status === "progress" && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/35">
          <div className="img-working-spinner h-8 w-8 rounded-full border-[2.5px] border-white/25 border-t-white" />
        </div>
      )}
      {f.status === "done" && f.resultBlobUrl && (
        <a
          href={f.resultBlobUrl}
          download={f.resultName ?? f.name}
          className="absolute top-1.5 right-1.5 inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface text-text no-underline pointer-coarse:h-11 pointer-coarse:w-11"
          aria-label={`Download ${f.resultName ?? f.name}`}
          title="Download"
        >
          <I.Check size={11} stroke={3} />
        </a>
      )}
      {f.status === "error" && (
        <div className="absolute inset-0 flex items-center justify-center bg-danger/40 p-2 text-center text-[0.8125rem] font-medium text-white">
          {f.error ?? "Failed"}
        </div>
      )}
      <div
        className="tabular-nums absolute right-0 bottom-0 left-0 overflow-hidden px-1.5 py-1 text-[0.8125rem] text-white whitespace-nowrap text-ellipsis"
        style={{ background: "linear-gradient(180deg, transparent, rgba(0,0,0,0.6))" }}
      >
        {f.name}
      </div>
    </div>
  );
}

function countByStatus(arr: ReturnType<typeof useEditor>["batchFiles"]) {
  const out = { queued: 0, progress: 0, done: 0, error: 0 };
  for (const f of arr) out[f.status] += 1;
  return out;
}

// ── Recipe panel ────────────────────────────────────────────────────

type StepKind = RecipeStep["kind"];

const STEP_KIND_META: Record<StepKind, { Icon: typeof I.Resize; title: string }> = {
  resize: { Icon: I.Resize, title: "Resize" },
  adjust: { Icon: I.Sliders, title: "Adjust" },
  filter: { Icon: I.Wand, title: "Filter" },
  "strip-metadata": { Icon: I.Tag, title: "Strip metadata" },
  convert: { Icon: I.FileImage, title: "Convert" },
};

const FORMAT_LABELS = ["JPG", "PNG", "WebP", "AVIF", "HEIC"] as const;

function defaultStep(kind: StepKind): RecipeStep {
  const id = newStepId();
  switch (kind) {
    case "resize":
      return { id, kind: "resize", longEdge: 2400 };
    case "adjust":
      return {
        id,
        kind: "adjust",
        vector: [0.5, 0.55, 0.5, 0.55, 0.5, 0.5, 0.55, 0.55, 0.5],
      };
    case "filter":
      return { id, kind: "filter", preset: 1, intensity: 0.65, grain: 0 };
    case "strip-metadata":
      return { id, kind: "strip-metadata" };
    case "convert":
      return { id, kind: "convert", settings: { format: 0, quality: 0.82, sizeBucket: 1 } };
  }
}

function describeStep(step: RecipeStep): string {
  switch (step.kind) {
    case "resize":
      return `Long edge → ${step.longEdge} px`;
    case "adjust":
      return "Custom adjust vector";
    case "filter": {
      const name = FILTER_PRESETS_RECIPES[step.preset]?.name ?? `#${step.preset}`;
      return `${name} · ${Math.round(step.intensity * 100)}%`;
    }
    case "strip-metadata":
      return "GPS · camera · timestamp";
    case "convert": {
      const fmt = FORMAT_LABELS[step.settings.format] ?? "JPG";
      if (fmt === "PNG") return `${fmt} · lossless`;
      if (fmt === "HEIC") return `${fmt} · optimized`;
      return `${fmt} · ${Math.round(step.settings.quality * 100)}%`;
    }
  }
}

export function BatchPanel({
  collapsed = false,
  compact = false,
}: {
  collapsed?: boolean;
  compact?: boolean;
}) {
  const { batchFiles, recipe, setRecipe, runBatch, batchRunning } = useEditor();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const onDragStart = useCallback((e: ReactDragEvent<HTMLElement>, idx: number) => {
    setDragIdx(idx);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(idx));
  }, []);
  const onDragOver = useCallback((e: ReactDragEvent<HTMLElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);
  const onDropStep = useCallback(
    (e: ReactDragEvent<HTMLElement>, target: number) => {
      e.preventDefault();
      const source = parseInt(e.dataTransfer.getData("text/plain") || "-1", 10);
      setDragIdx(null);
      if (Number.isNaN(source) || source === target || source < 0) return;
      setRecipe((prev) => {
        const next = prev.slice();
        const [moved] = next.splice(source, 1);
        if (!moved) return prev;
        next.splice(target, 0, moved);
        return next;
      });
    },
    [setRecipe],
  );

  const doneFiles = batchFiles.filter((f) => f.status === "done" && f.resultBlobUrl);
  const downloadAllZip = useCallback(async () => {
    if (doneFiles.length === 0) return;
    const entries = await Promise.all(
      doneFiles.map(async (f) => {
        const blob = await fetch(f.resultBlobUrl ?? "").then((r) => r.blob());
        return { name: f.resultName ?? f.name, blob };
      }),
    );
    const zip = await buildStoreZip(entries);
    const url = URL.createObjectURL(zip);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cloakimg-batch-${Date.now()}.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }, [doneFiles]);

  return (
    <div
      aria-label="Batch recipe"
      className={`air-scroll min-h-0 flex shrink-0 flex-col overflow-y-auto border-l border-border-soft ${
        compact ? "w-full max-h-[50%] border-t" : collapsed ? "w-72" : "w-82"
      }`}
    >
      <div className="border-b border-border-soft px-4 py-3.5">
        <div className="t-eyebrow mb-1.5 text-[0.8125rem]">Recipe</div>
        <div className="text-sm font-medium">
          Apply to {batchFiles.length === 0 ? "…" : `${batchFiles.length} files`}
        </div>
        <div className="mt-0.75 text-[0.8125rem] text-text-muted">
          Expand a step to edit or reorder. Drag also works.
        </div>
      </div>
      <ul className="m-0 flex list-none flex-col gap-1.5 px-4 py-3.5">
        {recipe.map((step, i) => {
          const meta = STEP_KIND_META[step.kind];
          const expanded = expandedId === step.id;
          return (
            <li
              key={step.id}
              draggable
              onDragStart={(e) => onDragStart(e, i)}
              onDragEnd={() => setDragIdx(null)}
              onDragOver={onDragOver}
              onDrop={(e) => onDropStep(e, i)}
              className="flex flex-col air-radius-panel border border-border-soft bg-page-bg"
              style={{ opacity: dragIdx === i ? 0.4 : 1 }}
            >
              <div className="flex items-stretch">
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={`batch-step-${step.id}`}
                  onClick={() => setExpandedId(expanded ? null : step.id)}
                  className="flex min-w-0 flex-1 cursor-grab items-center gap-2.5 border-none bg-transparent px-3 py-2.5 text-left font-[inherit] text-inherit"
                >
                  <span className="flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-md bg-surface-soft text-text">
                    <meta.Icon size={13} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.8125rem] font-medium">{meta.title}</span>
                    <span className="block text-[0.8125rem] text-text-muted">
                      {describeStep(step)}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRecipe((prev) => prev.filter((s) => s.id !== step.id));
                    if (expandedId === step.id) setExpandedId(null);
                  }}
                  aria-label={`Remove ${meta.title} step`}
                  className="min-w-8 cursor-pointer border-none bg-transparent px-2.5 py-0 text-text-muted pointer-coarse:min-w-11"
                >
                  <I.X size={12} />
                </button>
              </div>
              <BatchStepDetails open={expanded} id={`batch-step-${step.id}`}>
                <div className="flex flex-wrap gap-2 py-2">
                  {([-1, 1] as const).map((direction) => (
                    <button
                      key={direction}
                      type="button"
                      className="air-button air-button--quiet img-control--compact"
                      disabled={
                        batchRunning || (direction === -1 ? i === 0 : i === recipe.length - 1)
                      }
                      aria-label={`Move ${meta.title} ${direction === -1 ? "earlier" : "later"}`}
                      onClick={() =>
                        setRecipe((prev) => {
                          const index = prev.findIndex((item) => item.id === step.id),
                            target = index + direction;
                          if (index < 0 || target < 0 || target >= prev.length) return prev;
                          const next = [...prev];
                          [next[index], next[target]] = [next[target]!, next[index]!];
                          return next;
                        })
                      }
                    >
                      {direction === -1 ? (
                        <I.ChevronDown size={14} className="rotate-180" />
                      ) : (
                        <I.ChevronDown size={14} />
                      )}{" "}
                      {direction === -1 ? "Earlier" : "Later"}
                    </button>
                  ))}
                </div>
                <StepEditor
                  step={step}
                  onChange={(next) =>
                    setRecipe((prev) => prev.map((s) => (s.id === step.id ? next : s)))
                  }
                />
              </BatchStepDetails>
            </li>
          );
        })}

        <li className="list-none">
          <Menu.Root>
            <Menu.Trigger className="air-button img-control--compact w-full justify-center">
              <I.Plus size={12} /> Add step
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner
                className="air-floating-positioner"
                sideOffset={8}
                collisionPadding={16}
                positionMethod="fixed"
                align="start"
              >
                <Menu.Popup className="air-menu" aria-label="Add recipe step">
                  {(["resize", "adjust", "filter", "strip-metadata", "convert"] as StepKind[]).map(
                    (kind) => {
                      const meta = STEP_KIND_META[kind];
                      return (
                        <Menu.Item
                          key={kind}
                          className="air-menu-item"
                          onClick={() => {
                            const step = defaultStep(kind);
                            setRecipe((prev) => [...prev, step]);
                            setExpandedId(step.id);
                          }}
                        >
                          <span className="flex items-center gap-2.5">
                            <meta.Icon size={16} />
                            {meta.title}
                          </span>
                        </Menu.Item>
                      );
                    },
                  )}
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </li>
      </ul>
      <div className="flex-1" />
      <div className="flex flex-col gap-2 border-t border-border-soft px-4 py-3.5">
        <button
          type="button"
          className="air-button air-button--primary img-control--compact justify-center"
          onClick={runBatch}
          disabled={batchFiles.length === 0 || batchRunning}
        >
          <I.Play size={13} /> {batchRunning ? "Running…" : `Run on ${batchFiles.length} files`}
        </button>
        {doneFiles.length > 0 && !batchRunning && (
          <button
            type="button"
            className="air-button img-control--compact justify-center"
            onClick={() => void downloadAllZip()}
          >
            <I.Download size={12} /> Download all ({doneFiles.length}) as .zip
          </button>
        )}
        <div className="text-center text-[0.8125rem] text-text-muted">
          {batchFiles.length === 0
            ? "Drop files in the left panel to start"
            : "Done thumbnails become individual download links"}
        </div>
      </div>
    </div>
  );
}

interface StepEditorProps {
  step: RecipeStep;
  onChange: (next: RecipeStep) => void;
}

/** Reserve the disclosure space on entry; retain it only through the short exit. */
function BatchStepDetails({
  open,
  id,
  children,
}: {
  open: boolean;
  id: string;
  children: ReactNode;
}) {
  const presence = useAirPresence(open, "fade");
  return presence.mounted ? (
    <div
      ref={presence.ref}
      id={id}
      inert={!open}
      aria-hidden={!open}
      className="border-t border-border-soft px-3 pb-3"
    >
      {children}
    </div>
  ) : null;
}

function StepEditor({ step, onChange }: StepEditorProps) {
  if (step.kind === "resize") {
    return (
      <NumberRow
        label="Long edge"
        suffix="px"
        value={step.longEdge}
        min={64}
        max={8192}
        onChange={(n) => onChange({ ...step, longEdge: n })}
      />
    );
  }
  if (step.kind === "filter") {
    return (
      <>
        <SelectRow
          label="Preset"
          value={step.preset}
          options={FILTER_PRESETS_RECIPES.map((p, i) => ({ value: i, label: p.name }))}
          onChange={(v) => onChange({ ...step, preset: v })}
        />
        <NumberRow
          label="Intensity"
          value={Math.round(step.intensity * 100)}
          min={0}
          max={100}
          suffix="%"
          onChange={(n) => onChange({ ...step, intensity: n / 100 })}
        />
        <NumberRow
          label="Grain"
          value={Math.round(step.grain * 100)}
          min={0}
          max={100}
          suffix="%"
          onChange={(n) => onChange({ ...step, grain: n / 100 })}
        />
      </>
    );
  }
  if (step.kind === "convert") {
    return (
      <>
        <SelectRow
          label="Format"
          value={step.settings.format}
          options={FORMAT_LABELS.map((l, i) => ({ value: i, label: l }))}
          onChange={(v) => onChange({ ...step, settings: { ...step.settings, format: v } })}
        />
        {step.settings.format !== 1 && step.settings.format !== 4 && (
          <NumberRow
            label="Quality"
            value={Math.round(step.settings.quality * 100)}
            min={1}
            max={100}
            suffix="%"
            onChange={(n) =>
              onChange({ ...step, settings: { ...step.settings, quality: n / 100 } })
            }
          />
        )}
      </>
    );
  }
  if (step.kind === "adjust") {
    return (
      <div className="py-2 text-[0.8125rem] text-text-muted">
        Custom adjust vectors are edited via the Adjust tool. Tweak there, then re-create this step
        to capture the new values.
      </div>
    );
  }
  return (
    <div className="py-2 text-[0.8125rem] text-text-muted">
      Strips GPS, camera info, and timestamps from the source EXIF on JPEG output.
    </div>
  );
}

interface NumberRowProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  suffix?: string;
  onChange: (next: number) => void;
}

function NumberRow({ label, value, min = 0, max = 20000, suffix, onChange }: NumberRowProps) {
  return (
    <label className="img-dimension">
      <span>{label}</span>
      <NumberField
        value={value}
        min={min}
        max={max}
        unit={suffix}
        label={label}
        onCommit={onChange}
      />
    </label>
  );
}

interface SelectRowProps {
  label: string;
  value: number;
  options: { value: number; label: string }[];
  onChange: (next: number) => void;
}

function SelectRow({ label, value, options, onChange }: SelectRowProps) {
  const selected = options.find((option) => option.value === value);
  return (
    <div className="flex min-w-0 items-center justify-between gap-2.5 py-1.5 text-[0.8125rem]">
      <span className="shrink-0 text-text-muted">{label}</span>
      <SelectControl
        aria-label={label}
        value={value}
        onChange={(e) => onChange(+e.target.value)}
        displayValue={selected?.label ?? String(value)}
        compact
        className="min-w-0 max-w-36 flex-1"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </SelectControl>
    </div>
  );
}
