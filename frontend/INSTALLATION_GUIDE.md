# KEYSTONE REAL ESTATE MANAGEMENT PLATFORM — INSTALLATION & SETUP GUIDE

This guide covers installing, configuring, running, testing, and building the Keystone frontend application inside `frontend/`.

---

## 1. Required Software

- **Node.js:** v20+ recommended (verified on Node `v26.15.0`)
- **npm:** v10+ recommended (verified on npm `11.21.3`)
- **Modern Browser:** Chrome, Edge, Firefox, or Safari

---

## 2. Project Folder Structure

All frontend application code, dependencies, tests, configuration, and documentation live inside `frontend/`:

```text
estate 1/
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── src/
    ├── dist/
    └── *.md (Documentation & Phase Reports)
```

---

## 3. Dependency Installation

Open a terminal in the project root and navigate into `frontend/`:

```bash
cd frontend
npm install
```

---

## 4. Environment Configuration

Copy `.env.example` to `.env` inside `frontend/` if you want to customize the future Django REST Framework API URL:

```bash
cp .env.example .env
```

Default values in `frontend/.env.example`:

```dotenv
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_APP_NAME=Keystone
VITE_APP_ENV=development
```

> **Note:** Phase 1–9 run completely on frontend mock data and Redux Toolkit state; no backend server is required to run the frontend.

---

## 5. Available npm Scripts (from `frontend/package.json`)

Run all commands inside the `frontend/` directory:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite development server (`http://localhost:5173`) |
| `npm run lint` | Run strict TypeScript type-checking (`tsc --noEmit`) |
| `npm test` | Run automated Vitest integration test suite (`vitest run`) |
| `npm run build` | Run TypeScript build check and Vite production bundle (`tsc -b && vite build`) |
| `npm run preview` | Preview the built production `dist/` locally (`http://localhost:4173`) |

---

## 6. Quick Start Verification

```bash
cd frontend
npm install
npm run lint
npm test
npm run build
npm run dev
```

Open `http://localhost:5173` in your browser to explore the public website, property marketplace, unified login (`/auth/login`), 6 role dashboards, and all 11 business divisions.
