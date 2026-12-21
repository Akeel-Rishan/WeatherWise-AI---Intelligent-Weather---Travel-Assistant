# Responsive layout

The app supports 320 px and wider. The breakpoint set follows the existing Tailwind layout.

| Width | Layout |
| --- | --- |
| 320–639 px | Single-column workspace with a drawer and a second search row. Tables use cards or labelled internal scrolling where appropriate. |
| 640–767 px | Search and actions share the header row. Forecast layouts gain room for additional columns. |
| 768–1023 px | The tablet layout keeps the drawer and uses more columns for statistics and comparisons. |
| 1024–1279 px | The fixed sidebar becomes available. Map details can sit alongside the map. |
| 1280 px and above | Workspace content stays centered at its existing max width. Tables and charts use their card width. |

Short viewports compact the topbar and let it scroll with the page. The assistant uses a dynamic viewport height with an internal transcript on standard screens. At extreme zoom it can grow and scroll with the document. Header and composer insets come from their measured height. Mobile and coarse-pointer controls target 44 CSS px where shared styles apply. The audit reports exceptions among specialized controls.

Use the [manual test script](a11y/manual-test-script.md) to inspect desktop width, landscape phones, zoom and print preview. Reported browser evidence lives under `reports/a11y/`. Known gaps live in the [audit notes](a11y/known-issues.md).

## Lighthouse sample

These measurements used the local production build. The Dashboard started without a saved location. The raw reports live under `reports/a11y/lighthouse/`.

| Page | Preset | Performance | Accessibility | Best Practices | SEO | CLS | LCP |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| About | Desktop | 100 | 100 | 96 | 100 | 0 | 0.30 s |
| About | Mobile | 98 | 100 | 96 | 100 | 0 | 1.06 s |
| Dashboard | Desktop | 98 | 100 | 96 | 100 | 0.0017 | 1.15 s |
| Dashboard | Mobile | 82 | 100 | 96 | 100 | 0.0198 | 4.05 s |

Chromium confirmed reflow in the sampled 667 × 375 and 812 × 375 landscapes, the 640 × 400 zoom emulation and the 320 px stress fixture. In the development comparison sample, score text and Best labels remained available under protanopia, deuteranopia, tritanopia and achromatopsia emulation.
