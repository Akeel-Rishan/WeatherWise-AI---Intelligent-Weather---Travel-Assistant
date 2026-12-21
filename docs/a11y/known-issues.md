# Accessibility evidence gaps and known issues

The axe allowlist is empty. The browser suite separately records incomplete axe checks and additional observations.

| Area | Criterion | Impact and evidence | Mitigation |
| --- | --- | --- | --- |
| Live forecast and saved detail | 1.3.1, 4.1.3 | The local API returns 502 from the weather provider. The audit skips the temporary saved detail and some routes show error or pending states instead of data. | Repeat the live-data audit when upstream service is available. Use development fixtures for interim review. |
| Third-party Google Maps canvas and controls | 2.1.1, 2.5.7 | Google controls and device integration need testing with a configured browser key and a rendered map. | Use WeatherWise pan, zoom and center-pin controls or its point details panel. |
| Focus and touch heuristics | 2.4.11, 2.5.8 | The final full matrix recorded zero obscured focus observations and no sub-24 px targets after checking link fragments and associated input labels. Specialized controls and links still appear in the sub-44 px observations. | Review the raw target output, then check the remaining observations with a keyboard and touch device. |
| Gradients and forced colors | 1.4.3, 1.4.11 | Axe leaves some contrast readings incomplete. The token test covers modeled surfaces. External maps and platform high contrast need a visual pass. | Run the contrast suite and the high-contrast steps in the manual script. |
| Assistive technology and device coverage | 4.1.2, 4.1.3 | Desktop Chromium does not provide evidence for NVDA, VoiceOver, iOS Safari or real touch targets. | Use the manual test script and record platform/browser results. |
| Loaded-state performance | 1.4.10, 2.2.2 | Lighthouse sampled the About page and an unselected Dashboard. Loaded Dashboard LCP and before/after comparisons still need a working forecast service and a preserved baseline build. | Repeat with Colombo selected, production builds and the same Lighthouse device presets. |
| Additional interaction coverage | 1.4.12, 2.4.3, 4.1.3 | The route matrix and supplemental checks cover the rendered pages, settings, shortcuts and simulated weather failures. Coverage remains incomplete for all history dialogs, all overlays, save and export announcements and full screen-reader flows. | Follow the manual steps for the dialogs, menus, tables and announcements when the live data paths are available. |
