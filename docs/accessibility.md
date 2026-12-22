# Accessibility

WeatherWise AI is designed to follow WCAG 2.2 Level AA. The browser audit combines axe with keyboard, geometry and media-preference checks. Screen reader and real-device checks use the [manual test script](a11y/manual-test-script.md). [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/)

| WCAG criterion                                                     | Implementation and verification                                                                                                                                                                   |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.3.1 Info and Relationships                                       | The shell exposes a main landmark and the primary navigation. Assistant card headings follow the page heading. Loading groups have valid roles and accessible names.                              |
| 1.4.3 Contrast, 1.4.11 Non-text Contrast                           | Token checks cover text, controls, focus and weather tints in both themes.                                                                                                                        |
| 1.4.10 Reflow, 1.4.12 Text Spacing                                 | The browser harness records document width at 320 × 256 CSS px and truncation after injecting spacing overrides.                                                                                  |
| 1.4.13 Content on Hover or Focus                                   | Radix tooltips can open on keyboard focus and dismiss with Escape.                                                                                                                                |
| 2.1.1 Keyboard, 2.1.2 No Keyboard Trap                             | Primary navigation, settings and dialog actions support keyboard operation. Map users can drop a pin at the center and pan with buttons.                                                          |
| 2.1.4 Character Key Shortcuts                                      | Settings controls the global slash shortcut. The handler respects interactive fields and IME composition.                                                                                         |
| 2.2.2 Pause, Stop, Hide and 2.3.1 Three Flashes or Below Threshold | The hero includes a weather-effects pause control. Storm light uses a low-opacity eight-second glow.                                                                                              |
| 2.4.1 Bypass Blocks and 2.4.3 Focus Order                          | The skip link targets main. Pathname navigation moves focus to the new page heading when focus is outside main.                                                                                   |
| 2.4.7 Focus Visible and 2.4.11 Focus Not Obscured                  | The focus outline uses a tested ring token and switches to Highlight in forced colors. Shell dimensions set scroll padding. Remaining cases are recorded in [known issues](a11y/known-issues.md). |
| 2.5.7 Dragging Movements                                           | Four map buttons pan in 35% viewport increments.                                                                                                                                                  |
| 2.5.8 Target Size                                                  | The audit records controls below 44 px and flags controls below the 24 px guideline after a spacing check.                                                                                        |
| 3.3.2 Labels or Instructions                                       | The assistant composer has a visible label and a mobile send hint.                                                                                                                                |
| 4.1.2 Name, Role, Value and 4.1.3 Status Messages                  | Axe scans rendered controls. The harness records live regions and the manual script verifies announcements.                                                                                       |

## Token adjustments

The ratios below use the same worst-case storm tint stack for both readings. The primary blue, cyan and emerald accent tokens keep their original values.

| Theme | Token             | Before    | After     | Contrast    |
| ----- | ----------------- | --------- | --------- | ----------- |
| Light | `--content-muted` | `#52647c` | `#40516a` | 3.49 → 4.66 |
| Dark  | `--content-muted` | `#b3c2d9` | `#d1daea` | 4.29 → 5.50 |
| Light | `--ring`          | `#2563eb` | `#1d58d8` | 2.99 → 3.53 |

## Keyboard map

| Scope                  | Keys                | Action                                                      |
| ---------------------- | ------------------- | ----------------------------------------------------------- |
| Global                 | Tab, then Enter     | Activate the skip link                                      |
| Global                 | /                   | Focus location search when single-key shortcuts are enabled |
| Global                 | Ctrl/Command+K      | Focus location search                                       |
| Assistant              | Enter / Shift+Enter | Send / insert a line break                                  |
| Map                    | Arrow keys / + or − | Pan / zoom while the map has focus                          |
| Lists and menus        | Arrow keys          | Move between options                                        |
| Menus, dialogs and map | Escape              | Dismiss the active surface                                  |

## Running the checks

The production E2E suite includes eight axe route checks across light and dark themes on desktop and mobile. It reuses the same axe tags and documented allowlist. Run `npm run test:e2e:full -- --grep @a11y` from the repository root with the disposable database running. [Production browser setup](testing/e2e.md)

Start the frontend and API, then run these from `frontend/`.

```powershell
node node_modules/@playwright/test/cli.js install chromium
npm run audit:a11y
npm run audit:a11y:quick
npm run audit:report
npm run test:contrast
```

The direct Node invocation avoids a Windows npm shim problem when the checkout path contains an ampersand. Set `AUDIT_BASE_URL` and `AUDIT_API_URL` to use different local ports. Use `AUDIT_BROWSER_CHANNEL=chrome` to use an installed Chrome browser. Use `AUDIT_RUN` to name a run and `AUDIT_EXTENDED=1` to enable the supplemental browser checks. Artifacts go under `reports/a11y/`. The development playground requires the development server. Set `AUDIT_FIXTURES_ONLY=1` when running the weather performance fixture alone. [Playwright browser setup](https://playwright.dev/docs/browsers) · [Playwright accessibility testing](https://playwright.dev/docs/accessibility-testing)

Read the [baseline](a11y/baseline-report.md), [final audit](a11y/final-report.md), [contrast table](a11y/contrast-table.md) and [known issues](a11y/known-issues.md) together. Axe reports incomplete nodes separately for manual review.
