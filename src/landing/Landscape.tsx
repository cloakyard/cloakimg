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
        const parts = [
          ["bed", "translate(1px, 6px) rotate(2deg)", 1500, 0, arrival],
          ["loupe", "translate(-59px, 10px)", 2390, 230, spatial],
          // The optical image tracks the stationary source through the moving window.
          ["refraction", "translate(76px, -12.9px)", 2390, 230, spatial],
          ["frame", "scale(1.14)", 920, 1920, arrival],
        ] as const;
        return animate(
          parts.map(([name, from, duration, delay, easing]) => ({
            element: node.querySelector<SVGElement>(`[data-landscape="${name}"]`)!,
            keyframes: [
              { transform: from },
              { transform: "translate(0, 0) scale(1) rotate(0deg)" },
            ],
            options: { duration, delay, easing },
          })),
        );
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
