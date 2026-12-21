# Motion and weather effects

Fast, base and slow durations are 120 ms, 200 ms and 320 ms. Shared CSS and JavaScript values cover press feedback, dropdowns, entry transitions and chart animation. Entry transitions operate on opacity and transform. The sidebar width and shell padding transition together in 200 ms so they stay aligned during expansion. The skeleton effect runs two cycles, then rests.

| Effect | Animated elements | Timing |
| --- | --- | --- |
| Clear day | 1 glow | 12 s |
| Clear night | 12 stars | 4–9 s |
| Cloudy | 3 clouds | 70–110 s |
| Fog | 2 bands | 35–55 s |
| Rain | 12, 18 or 24 streaks | Approximately 0.9–1.8 s |
| Snow | 10, 14 or 18 flakes | 9–16 s |
| Storm | 11, 17 or 23 streaks plus one glow | Glow period 8 s, peak alpha 0.117 |

The particle layer is decorative, isolated and capped at 18% opacity. Each particle's position, size and delay are deterministic. Pausing holds the current animation frame through CSS. Off-screen and hidden-tab effects pause automatically. Auto also uses a static gradient when the browser requests Data Saver. On opts into playback with Data Saver. Reduced motion always uses the static frame.

The motion helper controls smooth chat and forecast scrolling. The map uses immediate centering for reduced motion. Forecast, compare and planner plots expose their animation state and respect reduced motion. History charts already render without animation.

Open `/dev/states`, expand Weather effects and choose a condition to inspect the variants. The optional Playwright weather performance check records FPS, long tasks, layout shift and animated properties with Chromium at 4× CPU throttle.

The isolated high-intensity storm sample ran 24 animations at 55.6 FPS over 4.5 seconds, with zero long tasks and zero layout shift. The browser returned only transform and opacity keyframes. This run used the development fixture because the live forecast provider was unavailable.

The browser playback check exercised the pause and resume button, simulated a hidden tab and Data Saver, scrolled the card off screen and applied the On, Off and reduced-motion settings.

Fourteen duration references were updated in the component sweep. The stylesheet also moved skeleton, progress and menu timing to the shared tokens and removed the continuously floating weather icon.
