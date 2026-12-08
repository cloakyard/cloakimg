import { useLayoutEffect, useRef } from "react";
import { mountComposer } from "../../docs/air/composer.mjs";

export function Landscape() {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (root.current) return mountComposer(root.current, 69, 2300);
  }, []);

  return (
    <div ref={root} className="img-landscape air-artwork air-composer">
      <picture>
        <source
          media="(prefers-color-scheme: dark)"
          srcSet={`${import.meta.env.BASE_URL}composer/cloakimg-opening-dark.webp`}
        />
        <img
          src={`${import.meta.env.BASE_URL}composer/cloakimg-opening-light.webp`}
          alt=""
          width="1200"
          height="900"
          fetchPriority="high"
        />
      </picture>
      <button
        className="air-artwork-replay"
        type="button"
        aria-label="Replay CloakIMG animation"
        hidden
      />
    </div>
  );
}
