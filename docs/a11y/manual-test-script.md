# Manual accessibility test script

## Screen reader setup

1. Open the running app in Firefox or Chrome with NVDA on Windows. Repeat the same flow in Safari with VoiceOver on macOS or iOS.
2. In NVDA browse mode, use D for landmarks and H for headings. With VoiceOver, use the rotor for Landmarks, Headings and Form Controls.
3. Tab from the start of the Dashboard, activate Skip to main content and verify focus lands in main. Follow a primary navigation link and listen for the route title and heading.
4. Open location search, type a city, use the arrow keys to choose a result, and press Enter. Verify the count, selected location and weather completion announcements.
5. Open Settings and its Keyboard shortcuts dialog. Read the groups, press Escape and confirm focus returns to Settings. Turn off single-key shortcuts and verify slash remains normal text entry. Confirm Ctrl/Command+K opens search.
6. On History, use the data table, export menu and save/edit dialogs. Verify labels and error relationships with an invalid form. Listen for the save and export announcements.
7. On the planner, compare and trip pages, choose locations, dates and activities. Ask the screen reader to read the row and column headers. Operate each chart's data-table alternative.
8. On the map, tab to the pan and zoom controls, drop a pin at the center, and close its popup with Escape. Verify you can reach the adjacent weather panel and tab out of the map.
9. In the assistant, send a question, read the response and a clarification, and try a failed response. Verify the composer label, live updates and focus on the active control.
10. In print preview, check About, a saved history record and a trip packing list.

## Browser, display and touch

1. At 200% and 400% browser zoom, visit the Dashboard, Assistant, Planner and History. Verify page-level horizontal scroll is absent. Use Tab to check that header and composer never fully hide the focused control.
2. Enable Windows High Contrast. Check visible focus outlines, control borders and the active states for dates, activity chips and tabs.
3. On a phone, rotate from portrait to landscape. Try the map alternatives, search, assistant composer and the comparison matrix. Verify touch targets and internal scrolling.
4. Use the operating-system reduced-motion setting. Verify the weather effect is static even when set to On and that programmatic scrolling is immediate.
5. In Chromium DevTools Rendering, try protanopia, deuteranopia, tritanopia and achromatopsia. Verify meaning is available through labels, legends and scores.

| Tester and date | Platform / browser / reader | Route or scenario | Expected | Observed | Pass / fail | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| | | | | | | |
