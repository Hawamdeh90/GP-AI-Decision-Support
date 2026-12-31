# Local validation — 2026-12-31

| Check | Result |
|---|---|
| Flask API regression suite | 13 passed, 0 failed |
| Frontend TypeScript typecheck | Passed |
| Vite production build | Passed |
| npm advisory audit | 0 reported vulnerabilities at time of check |
| Model evaluation rerun | Identical JSON output |
| Chromium end-to-end smoke | Student login, training/feedback, performance, logout, GP login, model page and fictional case list |
| Responsive login | 390px mobile, no horizontal overflow |

The browser smoke used a fresh local demo database and generated fictional records, with no JavaScript page errors. Screenshots are rendered by the actual application. These checks do not establish clinical safety, production security or human-study outcomes.

### Analytics / map follow-up

- Generated 24 scripted and clearly fictional training attempts through the real API; 16 matched and 8 differed from the heuristic. The displayed 66.7% agreement is not a participant-study result.
- Real Chromium rendered the analytics view with donut and bar charts; map rendered 12 fictional records, four distinct locations, markers and heat layer with 15/15 visible genuine OpenStreetMap tiles collected for the capture. The screenshot environment served those exact tile responses locally because the headless browser could not access the remote tile endpoint directly. No tile files are redistributed; the screenshot preserves map attribution.
- No JavaScript page errors; TypeScript check and production build passed after the map-label and summary correction.
