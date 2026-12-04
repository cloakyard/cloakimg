import { useRef, useState, type DragEvent } from "react";

/** Only the innermost active destination owns an external file drag. */
export function useFileDrop(receive: (files: File[]) => void, enabled = true) {
  const depth = useRef(0);
  const [over, setOver] = useState(false);
  const handlers = {
    onDragEnter(event: DragEvent<HTMLElement>) {
      if (!enabled || !event.dataTransfer.types.includes("Files")) return;
      event.stopPropagation();
      depth.current++;
      setOver(true);
    },
    onDragOver(event: DragEvent<HTMLElement>) {
      if (!enabled || !event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = "copy";
      setOver(true);
    },
    onDragLeave(event: DragEvent<HTMLElement>) {
      if (!enabled || (!over && !event.dataTransfer?.types.includes("Files"))) return;
      event.stopPropagation();
      depth.current = Math.max(0, depth.current - 1);
      if (!depth.current) setOver(false);
    },
    onDrop(event: DragEvent<HTMLElement>) {
      if (!enabled || !event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      event.stopPropagation();
      depth.current = 0;
      setOver(false);
      const files = Array.from(event.dataTransfer.files);
      if (files.length) receive(files);
    },
  };
  return { over: enabled && over, handlers };
}
