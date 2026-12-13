import { useRef, useState } from "react";
import harbour from "./harbour.svg?inline";
import printSheet from "./print-sheet.svg?raw";
import { I } from "../components/icons";

const capabilities = [
  {
    icon: I.Sliders,
    title: "Find the right light",
    copy: "Adjust tone and colour, shape a curve, try a filter or relight your photo.",
  },
  {
    icon: I.Eraser,
    title: "Keep what matters",
    copy: "Heal a distraction, soften a portrait background or remove it entirely.",
  },
  {
    icon: I.EyeOff,
    title: "Share with care",
    copy: "Redact faces or regions, inspect metadata and remove sensitive fields on export.",
  },
  {
    icon: I.Layers,
    title: "Make it yours",
    copy: "Add text, shapes, drawing, emojis, watermarks and images on editable layers.",
  },
  {
    icon: I.Crop,
    title: "Get the framing right",
    copy: "Crop, rotate, correct perspective, resize, or add a frame and border.",
  },
  {
    icon: I.Download,
    title: "Take it with you",
    copy: "Download JPEG, PNG, WebP, AVIF or HEIC with control over size and metadata.",
  },
];

function ColourStudy() {
  const [saturation, setSaturation] = useState(0);
  const slider = useRef<HTMLInputElement>(null);
  const reading = saturation > 0 ? `+${saturation}` : String(saturation);
  const valueText =
    saturation === 0 ? "0, original colour" : saturation === -100 ? "−100, monochrome" : reading;

  return (
    <div className="img-colour-study">
      <div className="img-colour-intro">
        <h2 id="toolkit-title">A little adjustment. A new possibility.</h2>
        <p>
          Try the saturation slider on this harbour print. Take the colour out, or bring the golden
          sail forward.
        </p>
      </div>
      <div className="img-colour-print">
        <svg
          viewBox="7 6 228 131"
          width="456"
          height="262"
          role="img"
          aria-label="A golden sailboat off the coast at sunset"
        >
          <defs>
            <clipPath id="photo-window">
              <rect x="17" y="16" width="208" height="105" rx="4" />
            </clipPath>
            <filter id="img-proof-saturation" colorInterpolationFilters="sRGB">
              <feColorMatrix type="saturate" values={String(1 + saturation / 100)} />
            </filter>
          </defs>
          <rect x="10" y="12" width="222" height="122" rx="9" fill="#b7aa9a" />
          <rect x="9" y="8" width="222" height="122" rx="8" fill="#faf8f1" stroke="#bdb4a8" />
          <rect x="13" y="12" width="214" height="114" rx="6" fill="#f8f4eb" />
          <g clipPath="url(#photo-window)" filter="url(#img-proof-saturation)">
            <image href={harbour} x="17" y="16" width="208" height="105" />
          </g>
        </svg>
      </div>
      <div className="img-saturation-control">
        <label htmlFor="harbour-saturation">
          Saturation <span aria-hidden="true">{reading}</span>
        </label>
        <div>
          <input
            ref={slider}
            id="harbour-saturation"
            type="range"
            min="-100"
            max="100"
            step="1"
            value={saturation}
            aria-valuetext={valueText}
            onChange={(event) => setSaturation(event.currentTarget.valueAsNumber)}
          />
          <button
            type="button"
            className="air-button air-button--quiet"
            aria-label="Reset saturation"
            disabled={saturation === 0}
            onClick={() => {
              setSaturation(0);
              slider.current?.focus({ preventScroll: true });
            }}
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}

function PrintProof() {
  const [guides, setGuides] = useState(true);
  return (
    <figure className="img-print-proof" data-guides={guides}>
      <div
        className="img-print-art"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: printSheet }}
      />
      <figcaption>
        <span>Four 35 × 45 mm portraits</span>
        <button
          type="button"
          className="air-button air-button--quiet"
          aria-pressed={guides}
          onClick={() => setGuides(!guides)}
        >
          <I.Crop size={16} aria-hidden="true" /> Cut guides
        </button>
      </figcaption>
    </figure>
  );
}

export function Features() {
  return (
    <>
      <section
        id="toolkit"
        className="img-section air-page-width"
        tabIndex={-1}
        aria-labelledby="toolkit-title"
      >
        <ColourStudy />
        <ul className="img-capabilities">
          {capabilities.map(({ icon: Icon, title, copy }) => (
            <li key={title} data-air-reveal="">
              <Icon size={20} stroke={1.6} aria-hidden="true" />
              <h3>{title}</h3>
              <p>{copy}</p>
              <span className="air-reveal-veil" aria-hidden="true" />
            </li>
          ))}
        </ul>
      </section>
      <section
        data-air-reveal=""
        id="id-photo-workflow"
        className="img-section air-page-width img-reading img-print-chapter"
        tabIndex={-1}
        aria-labelledby="id-photo-title"
      >
        <div className="img-print-copy">
          <h2 id="id-photo-title">Ready for paper, too.</h2>
          <p>
            Prepare a passport or visa photo, choose an authority size and arrange exact 300-DPI
            copies on photo or office paper. Download a PDF or print with cut guides.
          </p>
          <a className="air-button air-button--quiet" href="#workbench" data-air-arrow="right">
            Prepare an ID photo <I.ArrowRight size={16} aria-hidden="true" />
          </a>
        </div>
        <PrintProof />
        <span className="air-reveal-veil" aria-hidden="true" />
      </section>
      <section
        data-air-reveal=""
        id="privacy-model"
        className="img-section air-page-width img-reading"
        tabIndex={-1}
        aria-labelledby="privacy-model-title"
      >
        <h2 id="privacy-model-title">Your photos stay on your device.</h2>
        <p>
          Editing and export happen in your browser. Optional AI models download with your
          permission and run locally. Your images are never sent to a cloud inference service.
        </p>
        <p>
          No account or analytics. Recent files and a working draft can be stored in this browser;
          you can remove them from the start dialog or clear the site’s data.
        </p>
        <span className="air-reveal-veil" aria-hidden="true" />
      </section>
    </>
  );
}
