# From a crop loupe to a print sheet

A frosted loupe crosses a wide coastal picture, isolating a two-sailed boat. Its coral crop ticks and the ochre sail are small points of color against the clear glass rim and gray water. The print chapter uses the same crop ticks around a fictional portrait, then lays four copies on print stock with cut guides and a 300 DPI label.

The gallery shows the loupe moving, the selected crop and the finished sheet in light and dark. [Rendered crop and print sequence](evidence/glass-story-2026-12-03/task-objects-and-results.webp)

## Rendered checks

At 1024×768, 95.5–99.2% of the artwork pixels were neutral across the opening and chapter illustrations in both engines and both themes. The measurement compares the visible illustration with its hidden backdrop and counts sRGB channel spreads of at most 28 levels.

Chromium and WebKit rendered the production page at 320×568, 768×1024, 1024×768 and 1440×900 in light and dark. At 1280×900, both engines resolved the print copies progressively as the page scrolled toward the middle of the viewport. Scrolling back restored the intermediate position. Reduced motion, Save-Data, a 2 GiB device profile and an unavailable Intersection Observer rendered four settled copies. Chromium also rendered the complete sheet in forced colours.

A trusted Chromium file drag carried a synthetic 64×48 PNG into the real drop zone while four hero effects were running. The browser dispatched one drop and mounted one editor. The print action returned keyboard focus to the workbench. Visiting the two illustrations made zero external requests.

The product entry suite passed 204 responsive, theme and enlarged-text observations, modal cancellation, file rejection, missed drops, clipboard handling and a pixel-for-pixel PNG export. The public-link suite passed 272 layout/state and 88 keyboard observations. The production build, social image check, Air design and portability gates, Vite+ checks and 508 unit tests passed locally. Physical touch and assistive technology were outside this browser audit.
