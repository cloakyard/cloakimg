// fabricDefaults.ts — Mutates Fabric's static `ownDefaults` so every
// selectable object on the canvas picks up the Air paper-accent selection
// colour for its border + corner handles, and IText editing surfaces
// (the blinking cursor + character-selection band) match it too.
//
// Import this file once at the top of the app (before any Fabric
// instances are created). After that, all Fabric construction reads
// the mutated defaults.

import { FabricObject, IText } from "fabric";
import { MOBILE_MAX_PX } from "./breakpoints";

// Canvas paint cannot consume CSS variables. These match Air paper-accent in both themes.
export const FABRIC_SELECTION_COLOR = "#285ad7";
export const FABRIC_SELECTION_RGB = "40, 90, 215";
/** Translucent selection blue used for the IText character-selection band and
 *  the Canvas marquee fill. */
const SELECTION_TRANSLUCENT = `rgba(${FABRIC_SELECTION_RGB}, 0.35)`;
const SELECTION_FAINT = `rgba(${FABRIC_SELECTION_RGB}, 0.18)`;

FabricObject.ownDefaults.borderColor = FABRIC_SELECTION_COLOR;
FabricObject.ownDefaults.cornerColor = FABRIC_SELECTION_COLOR;
FabricObject.ownDefaults.cornerStrokeColor = "#ffffff";
FabricObject.ownDefaults.cornerStyle = "circle";
FabricObject.ownDefaults.transparentCorners = false;
// Fabric selects the touch hit box from the actual event. A touch on a
// hybrid laptop gets the same target as a finger on a phone or tablet.
// The painted chip and the mouse hit box keep their device-specific sizes.
const isCoarsePointer =
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(pointer: coarse)").matches;
const isPhone =
  typeof window !== "undefined" &&
  isCoarsePointer &&
  Math.min(window.innerWidth, window.innerHeight) <= MOBILE_MAX_PX;
FabricObject.ownDefaults.cornerSize = isPhone ? 20 : isCoarsePointer ? 14 : 9;
FabricObject.ownDefaults.touchCornerSize = 44;
FabricObject.ownDefaults.borderScaleFactor = isPhone ? 2 : 1.4;
FabricObject.ownDefaults.padding = isPhone ? 6 : isCoarsePointer ? 4 : 0;
// Inertial drag — on touch, a finger is rarely the precision instrument
// the mouse is. Bump the rotation snap angle and the click-vs-drag
// threshold so a stray pixel of finger jitter doesn't create a
// micro-rotation or fail to register a tap.
FabricObject.ownDefaults.snapAngle = isCoarsePointer ? 5 : 0;
FabricObject.ownDefaults.snapThreshold = isCoarsePointer ? 5 : 0;
FabricObject.ownDefaults.lockScalingFlip = true;

IText.ownDefaults.cursorColor = FABRIC_SELECTION_COLOR;
IText.ownDefaults.selectionColor = SELECTION_TRANSLUCENT;

/** Use these on Canvas instances for the marquee + active-selection
 *  border (these aren't covered by `FabricObject.ownDefaults`). */
export const FABRIC_CANVAS_SELECTION = {
  selectionColor: SELECTION_FAINT,
  selectionBorderColor: FABRIC_SELECTION_COLOR,
  selectionLineWidth: 1.5,
};
