// FilePropertiesModal.tsx — File properties modal opened from the
// top-bar filename. Surfaces what we know about the loaded image:
// name, dimensions, aspect, file size (when the source bytes are
// available), MIME / format, EXIF metadata (extracted across JPEG /
// HEIC / AVIF / WebP / PNG / TIFF), and layer count.

import { useRef } from "react";
import { I } from "../components/icons";
import { ModalCloseButton, ModalFrame, useModalClose } from "../components/ModalFrame";
import { useEditor } from "./EditorContext";
import { exifToFields } from "./tools/exif";
import type { Layout } from "./types";
import { formatBytes } from "../utils/formatBytes";

interface Props {
  layout: Layout;
  onReplace?: (files: File[]) => void;
  onClose: () => void;
}

type IconComponent = (typeof I)[keyof typeof I];
type Row = [IconComponent, string, string];

export function FilePropertiesModal({ layout, onClose, onReplace }: Props) {
  const { doc, layers, getFabricCanvas } = useEditor();
  const isMobile = layout === "mobile";
  const modalRef = useRef<HTMLDivElement>(null);

  if (!doc) return null;

  const exifFields = exifToFields(doc.exif);
  const sourceBytes = doc.sourceBytes?.byteLength ?? 0;
  const aspect = ratio(doc.width, doc.height);
  const format = inferFormat(doc.fileName, doc.sourceIsJpeg);
  const fabricObjects = getFabricCanvas()?.getObjects().length ?? 0;
  const layerCount = layers.length + fabricObjects;

  const rows: Row[] = [
    [I.Tag, "Name", doc.fileName],
    [I.FileImage, "Format", format],
    [I.Maximize, "Dimensions", `${doc.width} × ${doc.height} px`],
    [I.Ratio, "Aspect ratio", aspect],
    // I.Aperture (photography aperture rings) reads as "image
    // resolution / pixel count" without overloading the Sparkles
    // glyph that the rest of the app reserves for on-device AI
    // surfaces.
    [I.Aperture, "Megapixels", `${((doc.width * doc.height) / 1_000_000).toFixed(2)} MP`],
  ];
  if (sourceBytes > 0) {
    rows.push([I.HardDrive, "Source size", formatBytes(sourceBytes)]);
  }
  if (layerCount > 0) {
    rows.push([I.Layers, "Layers", `${layerCount}`]);
  }

  const exifRows: Row[] = exifFields.map(([k, v]) => [iconForExifField(k), k, v]);

  return (
    <ModalFrame onClose={onClose} labelledBy="file-properties-title" modalRef={modalRef}>
      <FilePropertiesBody
        onReplace={onReplace}
        rows={rows}
        exifRows={exifRows}
        isMobile={isMobile}
        onClose={onClose}
      />
    </ModalFrame>
  );
}

function FilePropertiesBody({
  rows,
  exifRows,
  onReplace,
  isMobile,
  onClose,
}: {
  rows: Row[];
  exifRows: Row[];
  onReplace?: (files: File[]) => void;
  isMobile: boolean;
  onClose: () => void;
}) {
  // Route the Close button through ModalFrame's animated lifecycle so
  // the modal slides / scales away on dismiss instead of disappearing
  // instantly. Esc + backdrop click + X are already handled there.
  // Wrap in an arrow so the click event isn't accidentally passed as
  // animatedClose's `onSettled` callback.
  const picker = useRef<HTMLInputElement>(null);
  const animatedClose = useModalClose();
  const dismiss = () => (animatedClose ? animatedClose() : onClose());
  return (
    <>
      <div className="cloak-dialog__header">
        <div className="flex items-center gap-2.5">
          <div className="cloak-dialog__icon">
            <I.FileImage size={16} />
          </div>
          <div>
            <div className="t-eyebrow text-[0.8125rem]">File</div>
            <div id="file-properties-title" className="t-headline text-base">
              Properties
            </div>
          </div>
        </div>
        <ModalCloseButton onClose={onClose} iconSize={14} />
      </div>

      <div className="air-scroll cloak-dialog__body flex flex-col gap-3 px-5 py-4">
        <div className="air-radius-panel bg-page-bg px-3 py-2.5 text-[0.8125rem]">
          {rows.map((row) => (
            <PropRow key={row[1]} row={row} />
          ))}
        </div>

        {exifRows.length > 0 ? (
          <div>
            <div className="t-section-label mb-1.5">EXIF metadata</div>
            <div className="air-radius-panel bg-page-bg px-3 py-2.5 text-[0.8125rem]">
              {exifRows.map((row) => (
                <PropRow key={row[1]} row={row} />
              ))}
            </div>
          </div>
        ) : (
          <div className="text-[0.8125rem] leading-relaxed text-text-muted">
            No EXIF metadata found. Screenshots, edited exports, and images stripped of metadata
            won't have any to read.
          </div>
        )}
      </div>

      <div
        className={`cloak-dialog__footer text-right ${
          isMobile ? "px-5 py-3 pb-[max(env(safe-area-inset-bottom),12px)]" : "px-5 py-3"
        }`}
      >
        {onReplace && (
          <>
            <button
              type="button"
              className="air-button img-control--compact"
              onClick={() => picker.current?.click()}
            >
              Replace image…
            </button>
            <input
              ref={picker}
              type="file"
              accept="image/*,.heic,.heif"
              className="hidden"
              onChange={(event) => {
                const files = Array.from(event.currentTarget.files ?? []);
                event.currentTarget.value = "";
                if (files.length) {
                  dismiss();
                  onReplace(files);
                }
              }}
            />
          </>
        )}
        <button
          type="button"
          className="air-button air-button--primary img-control--compact"
          onClick={dismiss}
        >
          Close
        </button>
      </div>
    </>
  );
}

function PropRow({ row }: { row: Row }) {
  const [Ic, k, v] = row;
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border-soft py-1.5 last:border-b-0">
      <span className="flex items-center gap-1.5 text-text-muted">
        <Ic size={12} className="shrink-0 self-center text-text-muted" />
        {k}
      </span>
      <span className="tabular-nums max-w-2/3 truncate text-right text-text" title={v}>
        {v}
      </span>
    </div>
  );
}

function iconForExifField(name: string): IconComponent {
  switch (name) {
    case "Camera":
      return I.Camera;
    case "Lens":
      return I.Aperture;
    case "Exposure":
      return I.Sunburst;
    case "Date":
      return I.Calendar;
    case "GPS":
      return I.MapPin;
    case "Software":
      return I.Wand;
    default:
      return I.Tag;
  }
}

function ratio(w: number, h: number): string {
  if (!w || !h) return "—";
  const g = gcd(w, h);
  return `${w / g} : ${h / g}`;
}

function gcd(a: number, b: number): number {
  while (b !== 0) {
    [a, b] = [b, a % b];
  }
  return a;
}

function inferFormat(name: string, isJpeg: boolean): string {
  if (isJpeg) return "JPEG";
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  switch (ext) {
    case "jpg":
    case "jpeg":
      return "JPEG";
    case "png":
      return "PNG";
    case "webp":
      return "WebP";
    case "avif":
      return "AVIF";
    case "gif":
      return "GIF";
    case "heic":
    case "heif":
      return "HEIC";
    default:
      return ext ? ext.toUpperCase() : "Unknown";
  }
}
