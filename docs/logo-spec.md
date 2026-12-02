# CloakIMG logo assets

The Air mark encloses an amber sun and a frosted coral dune in an image frame with two opposing crop handles. The foreground uses CloakIMG sunset coral on Air’s soft gray and graphite surfaces.

| Asset                                                                | Use                                                                    |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `public/cloakimg-mark.svg`                                           | Adaptive circular web mark for headers, the directory and social cards |
| `public/cloakimg-mark-light.svg` and `public/cloakimg-mark-dark.svg` | Fixed circular appearances selected by the web header                  |
| `public/icons/cloakimg-square.svg`                                   | Editable square launcher artwork                                       |
| `public/icons/favicon.svg`                                           | Circular browser-tab artwork with a 48px ICO fallback                  |
| `public/icons/safari-pinned-tab.svg`                                 | Monochrome crop frame, sun and dune for Safari                         |
| `public/icons/logo.svg`                                              | Opaque, mask-safe launcher derived from the square master              |

Run `vp run generate-icons` to regenerate the circular favicon and the full-bleed install artwork, PNGs and Apple touch icon. The platform supplies its own outer mask. The complete drawing fits inside the central 40%-radius safe circle. After a production build, run `vp run generate-og` and `vp run generate-screenshots` against the production preview, then rebuild to include the new previews.

## Verification

The production landing, editor, batch, privacy and recovery views were checked at 390×844, 820×1180, 1280×800 and 1440×900 in both appearances. Each 36px mark contained the intended coral and Air field colors. The circular mark also switched with the system appearance in WebKit. The Android mask audit found the complete foreground inside the safe circle.

### Header geometry

The picture and wordmark are adjacent items in the home control. The source alternatives stay inside one picture so each 12px gap separates visible items. The circular mark uses the shared 36 × 36px Air class and its home control remains at least 44 × 44px.

The 1 December 2026 correction removed a 24px leading offset in the public and editor headers. The corrected production build was checked in Chromium and WebKit at all eleven Air viewport sizes, in light and dark. The measurements covered the landing page, single editor, batch workspace, privacy and recovery pages, and the JavaScript-disabled landing, privacy and recovery pages. In all 352 observations the mark started at the home control’s leading edge. Visible wordmarks began 12px after the mark. The entry regression test also checks these dimensions with enlarged text.

The page-width comparison used the last pre-refresh build (`5d0132b`) and the corrected build in both engines. Landing, privacy, recovery, Adjust and batch produced 220 paired view measurements across the eleven sizes and both themes. All 2,156 measured container widths, leading edges and scroll widths matched their historical values. On a 1440px screen, for example, the editor still fills 1440px and its working canvas occupies 1040px beside the tool rail and inspector.

The 1 December iPhone and iPad installation screenshots and their dark README counterparts were regenerated from the corrected editor. Every pixel below the header matched the previous capture. Both manifest-linked PNGs also matched the regenerated files when fetched offline from the rebuilt service worker.

The current install gallery and README share real phone (390 × 844 CSS pixels at 2×) and desktop (1440 × 900 at 1×) editor captures in light and dark. Install previews load on demand when the browser requests them.
