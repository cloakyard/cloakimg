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
