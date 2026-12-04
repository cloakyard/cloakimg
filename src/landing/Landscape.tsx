import { useEffect, useRef } from "react";
import { mountAirArtwork } from "../../docs/air/artwork.mjs";
import landscape from "./landscape.svg?raw";

/** The loupe follows a fixed sample illustration. */
export function Landscape() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const life = mountAirArtwork(node, {
      settle() {}, // SVG markup is the finished composition, including static fallback visits.
      run(animate) {
        const style = getComputedStyle(node);
        const spatial = style.getPropertyValue("--air-ease-in-out").trim();
        const arrival = style.getPropertyValue("--air-ease-out").trim();
        const part = (name: string) =>
          node.querySelector<SVGGElement>(`[data-landscape="${name}"]`)!;
        const travel = { duration: 1960, delay: 180, easing: spatial };
        const offsetX = -105;
        const offsetY = 3;
        const translate = (x: number, y: number) => ({ transform: `translate(${x}px, ${y}px)` });

        return animate([
          {
            element: part("loupe"),
            keyframes: [translate(offsetX, offsetY), translate(0, 0)],
            options: travel,
          },
          {
            // Cancel the lens travel inside its magnified coordinate system so it
            // always samples the point on the print directly beneath the glass.
            element: part("refraction"),
            keyframes: [translate(-offsetX, -offsetY), translate(0, 0)],
            options: travel,
          },
          {
            element: part("frame"),
            keyframes: [
              { transform: "scale(1.08)", opacity: 0 },
              { transform: "scale(1)", opacity: 1 },
            ],
            options: { duration: 510, delay: 1790, easing: arrival },
          },
        ]);
      },
    });
    return () => life.destroy();
  }, []);

  return (
    <div ref={root} className="air-artwork img-landscape">
      <div aria-hidden="true" dangerouslySetInnerHTML={{ __html: landscape }} />
      <button
        type="button"
        className="air-artwork-replay"
        aria-label="Replay CloakIMG animation"
        aria-disabled="true"
        tabIndex={-1}
        hidden
      />
    </div>
  );
}
