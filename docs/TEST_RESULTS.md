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
