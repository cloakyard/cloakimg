import { prepareSectionScroll } from "../../docs/air/motion.mjs";
import { mountLandingReveals } from "../../docs/air/landing-reveal.mjs";
import "../../docs/air/landing-reveal.css";
import { useEffect, useRef, useState } from "react";
import { DropZone } from "../components/DropZone";
import { I } from "../components/icons";
import { Landscape } from "./Landscape";
import { Features } from "./Features";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { StartModal, type StartChoice } from "./StartModal";

interface Props {
  onStart: (choice: StartChoice) => void;
  onIntent?: () => void;
}

export function Landing({ onStart, onIntent }: Props) {
  const [modalOpen, setModalOpen] = useState(false);
  const [isPhone, setIsPhone] = useState(
    () => window.matchMedia?.("(max-width: 640px)").matches ?? false,
  );

  useEffect(() => {
    const media = window.matchMedia?.("(max-width: 640px)");
    if (!media) return;
    const update = () => setIsPhone(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (mainRef.current)
      return mountLandingReveals(mainRef.current, {
        restoreFragment: true,
        followReadingLine: true,
      });
  }, []);

  return (
    <div
      className="img-site air-safe-frame"
      onClick={(event) => prepareSectionScroll(event.nativeEvent)}
    >
      <a href="#main" className="air-page-skip air-button">
        Skip to main content
      </a>
      <Header />
      <main ref={mainRef} id="main" tabIndex={-1}>
        <section className="img-hero air-page-width air-hero" aria-labelledby="home-title">
          <div className="img-hero-copy">
            <h1 id="home-title">
              Your photos. <span>Your way.</span>
            </h1>
            <p className="img-lede air-hero-lead">
              A little retouching or a whole new look. Edit, compose and export with a complete
              photo toolkit, right on your device.
            </p>
          </div>
          <div
            id="workbench"
            className="img-entry"
            tabIndex={-1}
            onPointerEnter={onIntent}
            onFocus={onIntent}
          >
            <DropZone
              title="Drop an image to start"
              subtitle="One image · JPG, PNG, WebP, AVIF, GIF, HEIC or HEIF"
              onFiles={(files) => {
                const file = files[0];
                if (file) onStart({ kind: "upload", file });
              }}
            />
            <button
              type="button"
              className="air-button air-button--quiet"
              data-air-arrow="right"
              onClick={() => {
                onIntent?.();
                setModalOpen(true);
              }}
              onPointerEnter={onIntent}
              onFocus={onIntent}
            >
              Open editor <I.ArrowRight size={16} aria-hidden="true" />
            </button>
            <p className="img-entry-note">
              Start a blank canvas, resume a draft or reopen a recent photo.
            </p>
          </div>
          <Landscape />
        </section>
        <Features />
      </main>
      <Footer />
      {modalOpen && (
        <StartModal
          isPhone={isPhone}
          onCancel={() => setModalOpen(false)}
          onConfirm={(choice) => {
            setModalOpen(false);
            onStart(choice);
          }}
        />
      )}
    </div>
  );
}
