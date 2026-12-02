# CloakIMG editor audit

2 December 2026 · Air 1.8.5

The project chooser uses the Air segmented control, native button tabs with arrow-key navigation, a named panel, and the shared 16 × 2 px marker. The custom preset shows its current dimensions. Opening the chooser registers one recent-file subscription. Late IndexedDB results cannot overwrite a newer list.

Tap to fix distinguishes an unanalysed photo, analysis in progress, an error, zero faces and a positive count. A successful subject analysis gets its own check. Warm up AI requests face consent first. Completing that request can open subject consent while the same photo and tool are active. Dismissal ends the sequence. The three editor busy indicators retain static status under Reduce Motion.

| Surface                                            | Verification                                                                                                                                                                                                                                                                           |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Landing, file entry, chooser, privacy and recovery | 204 layouts spanning 11 viewports, both themes and enlarged text. The entry suite checked real PNG fidelity. A separate 16-journey Chromium/WebKit suite checked the selected-tab marker, keyboard navigation, dismissal, input composition, idle model status and one consent dialog. |
| Editor, all 26 tools                               | Each browser exercised 480 tool states across phone, tablet, laptop and desktop in both themes. Both suites recorded zero panel bounds, overflow, runtime or unsolicited model-request failures. The desktop rail sweep passed all 26 selections.                                      |
| Batch, feedback and output                         | 176 batch states, including 44 two-file ZIP downloads. Ten feedback layouts checked overflow and callbacks. A HEIC fixture opened in the editor.                                                                                                                                       |
| AI analysis                                        | A stock photo ran the real face and subject models after two separate confirmations. It reported zero faces and a mapped subject. A portrait fixture separately completed positive face detection and anonymization. Tests cover interrupted sequencing and leaving the tool.          |
| Motion                                             | Chromium and WebKit checked the project chooser at four widths in both appearances with ordinary and reduced motion. Both used a 240 ms opacity/transform transition in ordinary mode and 0 ms under Reduce Motion. The busy-indicator CSS was also sampled in both modes.             |
| Build and maintenance                              | 504 tests passed. Format, lint, types, production build, deployment asset-size checks, social metadata, Air provenance/portability and Knip passed. Static rendering has a separate dependency cache so a build can run alongside a development server.                                |

The [tool matrix](../../scripts/test-air-tool-states.mjs), [chooser and consent journeys](../../scripts/test-air-composition.mjs) and [batch output suite](../../scripts/test-air-batch.mjs) run against a production preview. The [face probe](../../scripts/probe-face-detect.mjs) uses a development server. The Knip graph follows TypeScript and CSS imports, with an explicit entry for the stylesheet referenced by the generated privacy and recovery HTML. Source review found consumers for all 114 checked product-prefixed CSS classes.

The registry and upstream codec releases were checked on the audit date. Direct packages, maintained overrides, the pnpm pin and the setup-node action were refreshed. The full installed graph passed the dependency audit with zero advisories. Vite+ still pulls its deprecated Yuku parser packages. The four pinned upstream codecs and the Emscripten compiler were already current.

Phone and tablet observations used desktop browser emulation. Physical touch devices, VoiceOver and a hardware input method were outside these runs. The AI exercise covered standard face detection and the quantized subject model.

## Installed web app follow-up · Air 1.8.6

The production manifest keeps the existing root app identity and publishes four real Adjust-editor screenshots at 390 × 844 CSS pixels (2×) and 1440 × 900 (1×), in light and dark. Identical PNG hashes were reproduced on the rebuilt editor. Install and social previews are fetched on demand, saving 1,663,476 bytes from the previous worker's core install.

A real previous-to-candidate worker update left the other tab's 900 × 600 photo and canvas pixels intact. With the network disabled, the updated app opened the workspace, local photo and privacy page. A separate gated worker verified that delayed activation and retry preserve an edit opened after the update button was pressed. The product notice suite checked 132 layouts and 54 screenshots.

Chrome installed the app in a disposable profile and registered its seven image MIME types. Before the file handler declared one launch per selected file, two selected images opened just the first photo. The revised handler opened both images in independent installed app windows. The unused URL/text share target was removed. Platform-owned mobile install dialogs remain untested.

## Precision touch follow-up · Air 1.8.7

The crop probe opened a 900×600 image and dragged from 20 CSS pixels inside the right-middle handle. On a 1100×900 tablet and a hybrid laptop that opened the editor with a mouse, that touch previously moved the crop from x=54 to x=9 while its width stayed at 792 pixels. Both now resize from 792 to 720 pixels and keep x=54. A finger on the 390px phone continues to resize. A mouse at the same offset continues to move the crop. All four profiles can still drag the crop by its centre. [Crop drag probe](../../scripts/probe-crop-drag.mjs)

Fabric uses the actual event to select its touch or mouse target. The unit regression verifies 44×44px touch geometry alongside the existing mouse handle sizes in each startup profile. The touch-workspace suite passed 20 editor, history and navigation journeys in Chromium and WebKit. These checks used browser emulation. [Fabric regression](../../src/editor/fabricDefaults.test.ts)
