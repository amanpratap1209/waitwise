# WaitWise – Know Before You Go

A **Smart Queue & Crowd Intelligence Platform** prototype (B.Tech CSE 2nd-Year Website Project with startup potential) that helps people decide **WHEN to visit**, **WHERE to visit**, and **HOW LONG they may have to wait** across hospitals, banks, government offices, diagnostic centres, and restaurants.

> **Illustrative Data Notice:** All centres, queues, tokens, and reports are realistic sample data stored locally in the browser (`localStorage`). No external APIs or build tools are required.

## Quick Start

1. Simply **double-click `index.html`** to open it in Chrome, Edge, or Firefox (zero install, zero build step, works offline!).
2. For a **live WebSocket-style demo**, open `index.html` in **two browser tabs side-by-side**:
   - Tab 1 → **Visitor** role
   - Tab 2 → **Institution** role
   - Change the queue count or click **Complete & Call Next** in Tab 2 and watch Tab 1 update instantly via `BroadcastChannel`!

## Project Architecture

```text
anti gravity/
├── index.html               # App shell, header, modal, toast container
├── css/
│   └── styles.css           # Responsive design system (civic/health-tech light UI)
├── js/
│   ├── data.js              # Seed data: 4 Indian cities (Lucknow default), 18+ venues, 5 categories
│   ├── prediction-engine.js # Standalone mathematical wait-time prediction engine
│   ├── store.js             # Simulated backend API, localStorage DB, BroadcastChannel live sync
│   ├── charts.js            # Crisp inline SVG icons & custom bar/trend charts (zero CDN deps)
│   ├── ui-visitor.js        # Visitor discovery, filters, detail modal, planner, tokens & reports
│   ├── ui-institution.js    # Staff dashboard, counter toggles, token console & new centre onboarding
│   ├── ui-admin.js          # Verification queue, moderation, complaints & What-If model lab
│   └── app.js               # Role switcher, notifications, live simulator & toast coordinator
└── README.md
```

## Core Prediction Formula

Implemented in [`js/prediction-engine.js`](js/prediction-engine.js):

$$\text{Base Wait} = \frac{\text{People Ahead} \times \text{Average Service Time}}{\text{Active Counters}}$$

Enhanced with:
- **Arrival-rate pressure** (growing vs clearing queue)
- **Time-of-day modifiers** (peak rush window & 1–2 PM lunch slowdown)
- **Fresh community report blending** (weighted by recency & verified-visitor status; institution updates remain higher trust)
- **Staleness & confidence scoring** (flags older updates)
- **Customizable crowd thresholds** per institution (default: `0–15m` Low, `16–30m` Moderate, `31–60m` High, `>60m` Very high)

## Key Modules Implemented

1. **Smart Place Discovery**: Search, city selector (Lucknow, New Delhi, Bengaluru, Jaipur) + geolocation city matching, category pills, distance/crowd/digital-token filters, and smart sorting.
2. **Live Queue Tracking & Formula Breakdown**: Multi-service queues, counter availability, live token serving indicator, freshness/confidence badges, and transparent math breakdown.
3. **Smart Visit Planner**: Interactive hourly predicted crowd bars across Mon–Sun with automatic *Best Time to Visit* recommendation and 7-day trend chart.
4. **Digital Token Booking**: Enabled strictly for participating institutions; live ETA recalculation, cancel option, and automatic approaching-turn notifications.
5. **Alternative Place Recommendation**: Automatically finds faster nearby centres offering the same category & service with exact minutes saved.
6. **Community Crowd Reporting (Anti-Abuse)**: Automatic report expiry, duplicate-submission cooldown detection, verified-visitor tagging, and discrepancy flags.
7. **Institution Dashboard & Admin Console**: Live queue steppers, counter open/closed toggles, pause mode, custom thresholds, walk-in token issuing, new institution onboarding → Admin verification queue, complaint resolution, and an interactive **What-If Formula Simulator**.

## Future Upgrade Path (Production Stack)

- Replace `store.js` with a **Node.js / Express** or **FastAPI** REST API + **Socket.IO / WebSockets**.
- Migrate `localStorage` to **PostgreSQL** or **MongoDB**.
- Add **JWT Role-Based Auth** (Visitor, Institution Staff, Platform Admin).
- Upgrade the mathematical engine with an **ML regression / time-series model** trained on historical token completion logs.
