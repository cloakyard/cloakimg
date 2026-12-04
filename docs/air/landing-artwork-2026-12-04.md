# CloakIMG landing page

A circular loupe moves from the sun to a sailboat on a matte coastal print. The glass ring and handle travel together. The optical centre samples the point directly beneath it at 1.4× magnification. Four coral corners settle on the print to mark the crop.

The toolkit opens with the same harbour print. The native **Saturation** slider adjusts the ink from monochrome through the original colours to twice the original saturation. **Reset** restores the source colours and returns keyboard focus to the slider. In the ID-photo chapter the crop marks return around a portrait, and **Cut guides** toggles the alignment marks around four 35 × 45 mm copies. Both examples use the bundled artwork and keep file intake and draft recovery independent.

![Phone, tablet, laptop and desktop openings in both appearances, the three lens poses, the saturation study in colour and monochrome, and the portrait sheet](evidence/landing-artwork-2026-12-04.jpg)

## Website verification

The captures cover 390, 768, 1280 and 1440 CSS pixels in both appearances. Chromium and WebKit also passed the family reveal checks across 44 viewport and theme combinations each, including fragment entry, keyboard focus and reduced motion. Both engines registered the optical centre to within half a CSS pixel at the start, midpoint and end. The saturation check compared rendered pixels after keyboard adjustment and reset, including a monochrome sample from each engine. Both engines exercised replay, keyboard toggling, the settled return on reverse scroll and the print action returning focus to the workbench. The sample made no external requests. In both engines the four print copies tracked forward and reverse scroll. Dropping a test PNG during the opening animation reached one editor. The artwork suite passed 22 moving layouts, four static fallbacks and the replay lifecycle in each engine.

The entry suite passed 204 responsive, theme and text-size observations, rejected invalid files, handled missed drops and exercised clipboard recovery. It compared a real PNG export pixel for pixel with the input. The artwork and entry checks cover the public homepage and its editor handoff. Physical touch, assistive technology and a full editor audit were outside this pass.
