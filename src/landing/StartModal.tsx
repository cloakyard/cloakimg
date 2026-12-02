import { NumberField } from "../editor/NumberField";
// StartModal.tsx — The single entry into the editor. Either upload an
// image (drag/drop, paste, or file picker) or pick a blank canvas
// preset. The result is a `StartChoice` the parent can hand to the
// editor.

import { useCallback, useEffect, useState } from "react";
import { Tabs } from "@base-ui/react/tabs";
import { DropZone } from "../components/DropZone";
import { ColorPicker } from "../editor/ColorPicker";
import { I } from "../components/icons";
import { ModalCloseButton, ModalDismissButton, ModalFrame } from "../components/ModalFrame";
import { clearDraft, type DraftEntry, draftToFile, loadDraft } from "./draft";
import {
  clearRecents,
  deleteRecent,
  listRecents,
  type RecentEntry,
  recentToFile,
  subscribeRecents,
} from "./recents";

type Tab = "upload" | "blank";

interface CanvasPreset {
  name: string;
  w: number;
  h: number;
  hint: string;
}

const PRESETS: CanvasPreset[] = [
  { name: "Square", w: 1080, h: 1080, hint: "Instagram post" },
  { name: "Portrait", w: 1080, h: 1350, hint: "IG portrait" },
  { name: "Story", w: 1080, h: 1920, hint: "9:16 vertical" },
  { name: "Landscape", w: 1920, h: 1080, hint: "16:9 widescreen" },
  { name: "A4", w: 2480, h: 3508, hint: "300 dpi print" },
  { name: "Custom", w: 0, h: 0, hint: "Set your own" },
];

export type StartChoice =
  | { kind: "upload"; file: File }
  | { kind: "blank"; w: number; h: number; background: string | null };

interface Props {
  initialTab?: Tab;
  isPhone: boolean;
  onCancel: () => void;
  onConfirm: (choice: StartChoice) => void;
}

export function StartModal({ initialTab = "upload", isPhone, onCancel, onConfirm }: Props) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [presetIdx, setPresetIdx] = useState(0);
  const [customW, setCustomW] = useState(1080);
  const [customH, setCustomH] = useState(1080);
  const [bg, setBg] = useState("#ffffff");
  const [bgEnabled, setBgEnabled] = useState(true);

  const handleConfirm = useCallback(() => {
    if (tab === "upload") {
      if (!uploadFile) return;
      onConfirm({ kind: "upload", file: uploadFile });
      return;
    }
    const p = PRESETS[presetIdx];
    if (!p) return;
    const isCustom = !p.w;
    const w = isCustom ? customW : p.w;
    const h = isCustom ? customH : p.h;
    onConfirm({ kind: "blank", w, h, background: bgEnabled ? bg : null });
  }, [bg, bgEnabled, customH, customW, onConfirm, presetIdx, tab, uploadFile]);

  // Enter shortcut; Esc is owned centrally by ModalFrame so closing
  // routes through the animated slide-down lifecycle.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.keyCode === 229) return;
      // Native controls own Enter; do not also create a document from their keypress.
      if (
        e.target instanceof Element &&
        e.target.closest("button, select, input, textarea, [contenteditable]")
      )
        return;
      if (e.key === "Enter" && (uploadFile || tab === "blank")) handleConfirm();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleConfirm, tab, uploadFile]);

  const canConfirm = tab === "upload" ? !!uploadFile : true;

  return (
    <ModalFrame onClose={onCancel} labelledBy="start-modal-title">
      <ModalHeader isPhone={isPhone} onCancel={onCancel} />
      <Tabs.Root value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col">
        <div className={isPhone ? "px-5 pt-2" : "px-7 pt-3"}>
          <Tabs.List className="air-segments" aria-label="Project source" activateOnFocus>
            <Tabs.Tab value="upload" aria-label="Upload an image" className="gap-1.5">
              <I.Upload size={14} aria-hidden="true" /> Upload
            </Tabs.Tab>
            <Tabs.Tab value="blank" className="gap-1.5">
              <I.FileImage size={14} aria-hidden="true" /> Blank canvas
            </Tabs.Tab>
          </Tabs.List>
        </div>

        <div
          className={`air-scroll cloak-dialog__body flex-1 overflow-y-auto ${isPhone ? "p-5" : "p-7"}`}
        >
          <Tabs.Panel value="upload" tabIndex={-1}>
            <UploadTab file={uploadFile} onFile={setUploadFile} />
          </Tabs.Panel>
          <Tabs.Panel value="blank" tabIndex={-1}>
            <BlankTab
              isPhone={isPhone}
              presetIdx={presetIdx}
              setPresetIdx={setPresetIdx}
              customW={customW}
              customH={customH}
              setCustomW={setCustomW}
              setCustomH={setCustomH}
              bg={bg}
              setBg={setBg}
              bgEnabled={bgEnabled}
              setBgEnabled={setBgEnabled}
            />
          </Tabs.Panel>
        </div>
      </Tabs.Root>

      <ModalFooter
        isPhone={isPhone}
        ctaLabel={tab === "upload" ? "Open in editor" : "Create canvas"}
        canConfirm={canConfirm}
        onCancel={onCancel}
        onConfirm={handleConfirm}
      />
    </ModalFrame>
  );
}

function ModalHeader({ isPhone, onCancel }: { isPhone: boolean; onCancel: () => void }) {
  return (
    <div
      className={`cloak-dialog__header items-start ${isPhone ? "px-5 pt-4.5 pb-3" : "px-7 pt-6 pb-4"}`}
    >
      <div className="min-w-0 flex-1">
        <p className="cloak-dialog__eyebrow">New canvas / local execution</p>
        <div id="start-modal-title" className="cloak-dialog__title">
          Start a new project
        </div>
        {/* Privacy reassurance lives in the header now — it sets the
            tone before the user picks anything, instead of crowding
            the action footer with a stray label. */}
        <div className="cloak-dialog__description inline-flex items-center gap-1.5">
          <I.Lock size={11} stroke={2.25} className="text-text" />
          Files never leave your browser
        </div>
      </div>
      <ModalCloseButton onClose={onCancel} className="-mr-1.5" />
    </div>
  );
}

function ModalFooter({
  isPhone,
  ctaLabel,
  canConfirm,
  onCancel,
  onConfirm,
}: {
  isPhone: boolean;
  ctaLabel: string;
  canConfirm: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  // Footer is buttons-only now. The privacy reassurance moved into
  // the header so the action row can focus purely on what to do next.
  return (
    <div
      className={`cloak-dialog__footer ${
        isPhone ? "px-5 py-3.5 pb-[max(env(safe-area-inset-bottom),14px)]" : "px-7 py-4"
      }`}
    >
      <ModalDismissButton
        className="air-button air-button--quiet img-control--compact"
        onClose={onCancel}
      >
        Cancel
      </ModalDismissButton>
      <button
        type="button"
        className="air-button air-button--primary img-control--compact"
        onClick={onConfirm}
        disabled={!canConfirm}
      >
        {ctaLabel}
        <I.ArrowRight size={14} />
      </button>
    </div>
  );
}

function UploadTab({ file, onFile }: { file: File | null; onFile: (f: File | null) => void }) {
  return (
    <div>
      <DropZone
        selectedFile={file}
        onFiles={(files) => {
          const f = files[0];
          if (f) onFile(f);
        }}
      />
      <DraftResumeRow onPick={onFile} />
      <RecentsRow onPick={onFile} />
    </div>
  );
}

function DraftResumeRow({ onPick }: { onPick: (f: File | null) => void }) {
  const [draft, setDraft] = useState<DraftEntry | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadDraft().then((d) => {
      if (!cancelled) setDraft(d);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!draft) return null;

  const ageMins = Math.max(1, Math.round((Date.now() - draft.savedAt) / 60_000));
  const ageLabel = ageMins < 60 ? `${ageMins} min ago` : `${Math.round(ageMins / 60)} h ago`;

  return (
    <div className="mt-5.5">
      <div className="mb-2.5 flex items-center justify-between">
        <span className="t-eyebrow t-eyebrow-slate text-[0.8125rem]">Resume · saved locally</span>
        <button
          type="button"
          onClick={() => {
            void clearDraft();
            setDraft(null);
          }}
          className="cursor-pointer border-none bg-transparent font-[inherit] text-[0.8125rem] text-text-muted"
        >
          Discard
        </button>
      </div>
      <button
        type="button"
        onClick={() => onPick(draftToFile(draft))}
        title={`Resume editing ${draft.fileName}`}
        className="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-accent bg-surface-soft p-2.5 text-left font-[inherit]"
      >
        {draft.thumbUrl ? (
          <img
            src={draft.thumbUrl}
            alt=""
            width={48}
            height={48}
            className="h-12 w-12 shrink-0 rounded-md object-cover"
          />
        ) : (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-page-bg">
            <I.FileImage size={18} />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-[0.8125rem] font-medium text-text">{draft.fileName}</div>
          <div className="text-[0.8125rem] text-text-muted">
            {draft.width} × {draft.height} · {ageLabel}
          </div>
        </div>
        <I.ArrowRight size={14} className="shrink-0 text-text" />
      </button>
    </div>
  );
}

function RecentsRow({ onPick }: { onPick: (f: File | null) => void }) {
  const [items, setItems] = useState<RecentEntry[]>([]);
  useEffect(() => {
    let request = 0;
    const refresh = () => {
      const current = ++request;
      void listRecents().then((recent) => {
        if (current === request) setItems(recent);
      });
    };
    const unsub = subscribeRecents(refresh);
    refresh();
    return () => {
      request++;
      unsub();
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div className="mt-5.5">
      <div className="mb-2.5 flex items-center justify-between">
        <span className="t-eyebrow t-eyebrow-slate text-[0.8125rem]">Recent · stored locally</span>
        <button
          type="button"
          onClick={() => void clearRecents()}
          className="cursor-pointer border-none bg-transparent font-[inherit] text-[0.8125rem] text-text-muted"
        >
          Clear
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {items.slice(0, 8).map((r) => (
          <div
            key={r.id}
            className="relative aspect-square overflow-hidden air-radius-panel border border-border bg-page-bg"
          >
            <button
              type="button"
              onClick={() => onPick(recentToFile(r))}
              title={r.name}
              className="absolute inset-0 cursor-pointer border-none bg-transparent p-0"
            >
              {r.thumbUrl ? (
                <img
                  src={r.thumbUrl}
                  alt={r.name}
                  width={64}
                  height={64}
                  className="h-full w-full object-cover"
                />
              ) : (
                <I.FileImage size={20} />
              )}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void deleteRecent(r.id);
              }}
              aria-label={`Remove ${r.name} from recents`}
              className="absolute top-1 right-1 flex h-8 w-8 cursor-pointer items-center justify-center air-radius-control border-none bg-black/55 p-0 text-white max-sm:h-11 max-sm:w-11"
            >
              <I.X size={10} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function BlankTab({
  isPhone,
  presetIdx,
  setPresetIdx,
  customW,
  customH,
  setCustomW,
  setCustomH,
  bg,
  setBg,
  bgEnabled,
  setBgEnabled,
}: {
  isPhone: boolean;
  presetIdx: number;
  setPresetIdx: (i: number) => void;
  customW: number;
  customH: number;
  setCustomW: (n: number) => void;
  setCustomH: (n: number) => void;
  bg: string;
  setBg: (c: string) => void;
  bgEnabled: boolean;
  setBgEnabled: (on: boolean) => void;
}) {
  return (
    <div>
      <div className={`grid gap-2.5 ${isPhone ? "grid-cols-2" : "grid-cols-3"}`}>
        {PRESETS.map((p, i) => {
          const isCustom = !p.w;
          const active = i === presetIdx;
          return (
            <button
              key={p.name}
              type="button"
              onClick={() => setPresetIdx(i)}
              aria-pressed={active}
              className={`relative flex cursor-pointer flex-col gap-2 rounded-lg p-3 text-left font-[inherit] transition-[border-color,background-color] duration-150 ${
                active
                  ? "border-2 border-accent bg-surface-soft"
                  : "border-2 border-transparent bg-surface ring-1 ring-border hover:border-accent"
              }`}
            >
              {active && (
                <span
                  aria-hidden
                  className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-white"
                >
                  <I.Check size={10} stroke={3} />
                </span>
              )}
              <div
                className={`flex h-16 items-center justify-center rounded-lg ${
                  isCustom
                    ? "border-[1.5px] border-dashed border-border bg-transparent"
                    : "border border-border-soft bg-page-bg"
                }`}
              >
                {isCustom ? (
                  <I.Plus size={22} className="text-text-muted" />
                ) : (
                  <div
                    className="rounded-xs border border-border bg-white"
                    style={{
                      width: p.w >= p.h ? 52 : 52 * (p.w / p.h),
                      height: p.h >= p.w ? 36 : 36 * (p.h / p.w),
                    }}
                  />
                )}
              </div>
              <div>
                <div className="text-[13px] font-medium text-text">{p.name}</div>
                <div className="tabular-nums mt-px text-[0.8125rem] text-text-muted">
                  {p.w || customW} × {p.h || customH}
                </div>
                <div className="mt-px text-[0.8125rem] text-text-muted">{p.hint}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* On phones the row stacks: CUSTOM heading on its own line,
          then W × H px on a single non-wrapping row (this is the bit
          that previously broke W and H onto separate rows), then
          Background controls below. Wider viewports collapse the
          three groups back into a single flex-wrap row with the
          background pushed to the right via sm:ml-auto. */}
      <div className="mt-4 flex flex-col gap-3 air-radius-panel bg-page-bg p-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
        <div className="t-eyebrow t-eyebrow-slate text-[0.8125rem]">Custom</div>
        <div className="flex items-center gap-2 sm:gap-2.5">
          <DimensionInput label="W" value={customW} onChange={setCustomW} />
          <I.X size={11} className="shrink-0 text-text-muted" />
          <DimensionInput label="H" value={customH} onChange={setCustomH} />
          <div className="inline-flex min-h-11 shrink-0 items-center rounded-lg border border-border bg-surface px-2.5 text-xs text-text-muted sm:min-h-0 sm:py-1.5">
            px
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 sm:ml-auto">
          <label className="flex min-h-11 cursor-pointer items-center gap-1.5 text-xs text-text-muted sm:min-h-0">
            <input
              type="checkbox"
              checked={bgEnabled}
              onChange={(e) => setBgEnabled(e.target.checked)}
              aria-label="Fill canvas with a background color"
              className="h-3.5 w-3.5 cursor-pointer accent-accent"
            />
            <span>Background</span>
          </label>
          {bgEnabled ? (
            <div className="w-32">
              <ColorPicker value={bg} onChange={setBg} enableEyedropper={false} />
            </div>
          ) : (
            <span className="tabular-nums air-radius-chip border border-dashed border-border bg-page-bg px-2.5 py-1.5 text-[0.8125rem] text-text-muted">
              Transparent
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function DimensionInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <label className="img-dimension">
      <span>{label}</span>
      <NumberField
        value={value}
        min={1}
        max={20000}
        step={1}
        unit="px"
        label={label === "W" ? "Width" : label === "H" ? "Height" : label}
        onCommit={onChange}
      />
    </label>
  );
}
