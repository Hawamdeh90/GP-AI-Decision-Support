# GP AI Lab | Educational Decision Support

**BSc (Hons) Computer Science (Artificial Intelligence) dissertation project**  
Mustafa Alhawamdeh · Cardiff Metropolitan University

Original dissertation: *An Explainable AI-Based Educational Decision-Support System for Diagnostic Reasoning* (2026).

For my BSc dissertation, I developed GP AI Dashboard to explore how explainable AI could support diagnostic reasoning in an educational setting. Learners make their own assessment before seeing AI feedback, allowing them to compare their reasoning with the system's suggestions. This repository is a refined portfolio edition of that project, with synthetic data, improved security controls and a reproducible model comparison.

> **Educational software only.** The cases, accounts, and model evaluation are synthetic. This is not a validated clinical decision-support system, medical device, diagnostic service, or patient-record system. Do not enter real patient data or use its outputs for healthcare decisions.

![Sign-in screen](docs/login-desktop.jpg)

## Explore the demonstrator

- **Training:** select fictional demographics and symptom flags, commit a label and self-reported confidence, compare with transparent heuristic feedback, and view supporting rule-score traces.
- **Learning analytics:** review the rate of agreement with the heuristic, own attempts and confidence summaries. Agreement with an AI label is **not** accuracy against clinical ground truth.
- **Supervisor workbench:** fictional case list, training activity, disagreement review, and dynamically derived practice tasks.
- **Synthetic model evaluation:** reproducible comparison of the original rule-based engine with logistic regression and random forest baselines. The ML baselines run offline only; the interactive training route uses the rule-based engine.
- **Access control:** local JWT HttpOnly cookies with CSRF checks, server-side role checks, password hashing, account disabling, input validation, and restricted session access.

![Training workspace](docs/training-desktop.jpg)
![Model comparison](docs/models-desktop.jpg)

### Learning analytics and geospatial visualisation

![Analytics dashboard](docs/analytics-desktop.jpg)

*Actual dashboard with 24 programmatically generated synthetic comparison attempts: 16 matches and 8 differences. These are demo records, not human participant results.*

![Illustrative disease heatmap](docs/heatmap-desktop.jpg)

*Actual interactive Leaflet map with 12 fictional case records at four approximate postcode-area centroids. The map uses OpenStreetMap tiles (© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)); it does not represent real diagnoses, prevalence or patient addresses.*

## Run locally

Prerequisites: Python 3.12, Node.js 24, npm. Use a virtual environment.

```bash
git clone https://github.com/Hawamdeh90/GP-AI-Decision-Support.git
cd GP-AI-Decision-Support
python -m venv .venv
# macOS/Linux: source .venv/bin/activate
# Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r Backend/requirements.txt
cd Frontend
npm ci
npm run build
cd ../Backend
python app.py
```

Open **http://127.0.0.1:5000**. On first launch the app generates a fresh local database, fictional cases and five local demo accounts; the initial password is printed to the terminal. Save it privately. By default a new random JWT signing secret is generated per process, so sessions expire on restart. Use an environment variable named `JWT_SECRET_KEY` with a strong randomly generated value if you need local persistence. Optional `DEMO_PASSWORD` supplies a local initial password; never commit this value. No archived database, original training CSV, credentials, or personal records are included. For development run the backend, then `npm run dev` in Frontend and visit http://127.0.0.1:5173; Vite proxies `/api`.

| Role | Example email | Access |
|---|---|---|
| Student | student@example.test | Training, own learning analytics |
| GP | gp@example.test | Fictional case workspace, training, model comparisons |
| Supervisor | supervisor@example.test | Staff tools plus learner and review summaries |
| Admin | admin@example.test | Staff and supervisor tools plus local account/settings controls |

Settings not implemented as runtime controls are marked as prototype preferences. The application intentionally binds to loopback. Do not deploy it as a network-facing clinical system. Authentication has not undergone a production penetration test; there is no central identity service, durable token revocation list, or regulated-data governance.

## Architecture

```mermaid
flowchart LR
  A[React / TypeScript UI] --> B[Flask REST API /api]
  B --> C[Role and session checks]
  C --> D[Rule-based teaching engine]
  C --> E[SQLite synthetic case and attempt records]
  F[Deterministic synthetic generator] --> G[Scikit-learn offline evaluation]
  D --> G
  G --> H[Versioned metrics JSON]
  H --> B
```

Frontend: React, TypeScript, Vite, Tailwind CSS, Recharts, Leaflet. Backend: Flask, SQLAlchemy, SQLite, Flask-JWT-Extended, Werkzeug. Offline benchmark: scikit-learn. Illustrative map uses general Cardiff postcode-area centroids and OpenStreetMap tiles; it does not report real disease prevalence.

## Reproducible synthetic holdout comparison

Run:

```bash
cd Backend
python evaluate_models.py
```

This builds 900 synthetic examples (18 labels × 50) using seeded template-based generation (seed 42), fits the two ML baselines on a stratified 720-case training split and evaluates all three predictors on the 180-case holdout. Metrics are measured from the generated labels; precision, recall and F1 are macro averaged. The generator shares the heuristic's teaching templates; this is **not an independent external validation** or evidence of diagnostic performance on patients. Results may vary if dependencies or generator settings change. I added this evaluation for the portfolio edition; it does not represent the results of my submitted dissertation.

| Model | Holdout accuracy | Macro F1 |
|---|---:|---:|
| Rule-based engine | 50.0% | 45.8% |
| Logistic regression | 65.0% | 63.5% |
| Random forest | 67.2% | 66.2% |

See [model evaluation JSON](Backend/data/synthetic_evaluation.json) and [methodology and limitations](docs/METHODOLOGY.md).

## Tests

```bash
cd Backend
python -m unittest discover -s tests -v
cd ../Frontend
npm ci
npm run typecheck
npm run build
```

Automated tests cover unauthenticated endpoints, role separation, CSRF, untrusted origins, login/logout, fictional case CRUD, input boundaries, independent attempt scoring, student isolation and benchmark artifact structure. CI repeats backend tests, type checking and production build. The screenshot displays only generated demonstration data.

## Academic integrity and scope

The [CHANGELOG](docs/CHANGELOG.md) distinguishes my original dissertation implementation from this portfolio edition. I have kept the original project private and unchanged. No original participant records, dissertation outcome metrics, private clinical data or unpublished doctoral experiments are included. The source is available for inspection; I have not granted an open-source redistribution licence for it. Third-party packages retain their own licences.
