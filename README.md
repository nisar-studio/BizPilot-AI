<div align="center">

# BizPilot AI

### Bounded Agentic Operations Copilot for Indian MSMEs

**Messy multilingual chats, phone calls, and voice orders → stock-verified GST quotations and atomic fulfillment — with zero AI overselling and zero LLM math.**

[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React + Vite](https://img.shields.io/badge/React_%2B_Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Groq](https://img.shields.io/badge/Groq-gpt--oss--120b-F55036?style=for-the-badge)](https://groq.com/)
[![Pytest](https://img.shields.io/badge/Pytest-14%2F14_Passing-22C55E?style=for-the-badge&logo=pytest&logoColor=white)](#verification)
[![Oxlint](https://img.shields.io/badge/Oxlint-0_Warnings_·_0_Errors-10B981?style=for-the-badge)](#verification)

</div>

---

## Problem

Indian retail MSMEs (modeled via our demo tenant, **Kaveri Vastra Retail**) process daily orders across chaotic English and Kanglish WhatsApp chats, phone calls, and walk-ins. Counter staff manually check shelves, calculate GST by hand, and accidentally oversell limited sizes.

Standard autonomous chatbots make retail operations worse: unconstrained LLMs hallucinate discounts, fabricate GST math, promise out-of-stock SKUs, and send unreviewed quotes directly to buyers.

---

## Solution

**BizPilot AI** separates language understanding from business execution using a single **Bounded Orchestrator**: **Groq (`openai/gpt-oss-120b`)** performs *only* strict-JSON intent extraction, while **9 deterministic Python tools**, an **atomic two-phase inventory ledger**, and a mandatory **Human Approval Centre** govern every rupee, stock unit, and outgoing quote.

```mermaid
flowchart LR
    A["Voice-to-Agent (en-IN)<br/>& Multilingual Intake"] --> B["Groq Strict JSON<br/>(openai/gpt-oss-120b)<br/>or MOCK_DEMO"]
    B --> C["Bounded Orchestrator<br/>9 Deterministic Tools"]
    C --> D["Human Approval Centre<br/>Edit Qty · Approve · Reject"]
    D --> E["ReportLab GST PDF<br/>& WhatsApp Preview"]
    E --> F["Atomic Ledger<br/>RESERVE → DISPATCH"]
    F --> G["Live Dashboard<br/>& KPIs"]
```

### Key Safeguards & Features

* **Zero LLM Math:** 100% deterministic Python pricing from SQLite SKU rates, bulk discount rules, and 5% GST.
* **Hands-Free Voice-to-Agent (`en-IN`) & Scenario Chips:** Counter staff speak walk-in or phone orders to trigger the full intake pipeline automatically, plus 4 one-click test chips (`Shortage`, `Kanglish`, `Duplicate`, `Missing Qty`).
* **Live 4-Step Agent Execution Trace:** Displays every bounded orchestrator step transparently (`Intent Extraction` → `Catalog & Stock Check` → `Risk & Delivery Guard` → `Pricing & Human Gate`).
* **Mandatory Human-in-the-Loop Approval:** Surfaces amber shortage and 72-hour duplicate banners with inline **Edit & Approve** quantity adjustments before any quotation is issued.
* **GST ReportLab PDFs & WhatsApp Business Preview:** Generates downloadable INR quotation PDFs and an authentic WhatsApp Business preview modal enforcing an explicit **"Estimate Only — Not Guaranteed"** delivery policy.
* **Atomic Two-Phase Inventory Ledger:** Drafts lock zero stock; **Customer Accept** executes `RESERVE` (`available ↓`, `reserved ↑`) and **Dispatch** executes `DISPATCH` (`on_hand ↓`, `reserved ↓`).
* **Offline Failover & Dual Theme:** Automatic **`MOCK_DEMO`** fallback if API keys or Wi-Fi drop, wrapped in a Tailwind v4 **Studio Light / Carbon-Black Dark** interface.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend & Database** | FastAPI, Uvicorn, SQLAlchemy ORM (8 models), SQLite, Pydantic, ReportLab |
| **AI & Orchestration** | Groq API (`openai/gpt-oss-120b` strict JSON), Bounded Python Orchestrator (9 tools), `MOCK_DEMO` fallback |
| **Frontend** | React, Vite 8, Tailwind CSS v4, Lucide Icons, Native Web Speech API (`en-IN`) |
| **Testing & Quality** | `pytest` (14/14 passing), `oxlint` (0 warnings, 0 errors), Vite production build (`< 1s`) |

---

## Quick Start

```powershell
# 1. Clone repository
git clone [https://github.com/nisar-studio/BizPilot-AI.git](https://github.com/nisar-studio/BizPilot-AI.git)
cd BizPilot-AI

# 2. Start Backend (Terminal 1)
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env   # Add GROQ_API_KEY for GROQ_LIVE, or leave blank for offline MOCK_DEMO
python seed.py
uvicorn app.main:app --reload --port 8000

# 3. Start Frontend (Terminal 2)
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** (Backend health check: `http://127.0.0.1:8000/api/health`).

---

## 3-Minute Demo Flow

Seeded baseline (**Kaveri Vastra Retail**): `SHRT-BLU-M` starts at **17 on hand / 2 reserved / 15 available**.

1. **Dashboard** — Verify live **`GROQ_LIVE`** telemetry, KPIs, and 4-step pipeline (with Light/Dark mode toggle).
2. **AI Copilot** — Trigger **`Shortage · 20 Blue M`** (or Voice-to-Agent) and inspect the 4-step **Agent Execution Trace** catching `15 available vs 20 requested` *(optional: **`Kanglish · 10 Neeli M`** or **`Duplicate Check`**)*.
3. **Approval Centre** — Review the shortage risk banner, then **Edit & Approve** quantity from `20` → `10`.
4. **Quotations** — Download the **ReportLab GST PDF**, then click **Send Quotation (Demo)** for the **WhatsApp Business Preview** modal.
5. **Orders & Inventory** — Click **Simulate Customer Accept** (`RESERVE`) → **Dispatch Order** (`DISPATCH`) and verify `SHRT-BLU-M` updates atomically.
6. **Dashboard** — Return to watch live revenue, pipeline bars, and Inventory Health update in real time.

---

## Project Structure

```text
BizPilot-AI/
├── backend/
│   ├── app/
│   │   ├── agents/          # Bounded orchestrator (Groq + MOCK_DEMO) & 9 deterministic tools
│   │   ├── api/             # FastAPI routers (agent, approvals, quotations, orders, inventory, dashboard)
│   │   ├── data/            # Seed constants & QA prompts (seed_data.py)
│   │   ├── models/          # 8 SQLAlchemy ORM models
│   │   ├── schemas/         # Strict Pydantic contracts
│   │   ├── services/        # Atomic inventory ledger, pricing engine & ReportLab PDF service
│   │   └── main.py          # FastAPI entrypoint & /api/health
│   ├── tests/               # 14 automated pytest cases & qa_checklist.md
│   └── seed.py              # Clean SQLite database seeder
└── frontend/
    └── src/
        ├── components/      # Sidebar.jsx (nav + Light/Dark toggle), StatusBadges.jsx
        ├── pages/           # Dashboard, Copilot, Approvals, Quotations, Orders, Inventory
        ├── App.jsx
        └── index.css        # Tailwind v4 dark variant & CSS micro-animations
```

---

## Verification

| Check | Command | Result |
| :--- | :--- | :--- |
| **Backend Tests** | `pytest -v` | **14 / 14 passing** (shortage, Kanglish, duplicate guard, reserve/dispatch, PDF) |
| **Frontend Lint** | `npm run lint` | **0 warnings, 0 errors** (`oxlint` across 12 files) |
| **Production Build** | `npm run build` | **Clean pass** (`vite build` `< 1s`) |

---

## Team Contributions

Built across four dedicated feature branches and merged cleanly into `main`:

| Teammate | Branch | Ownership & Deliverables |
| :--- | :--- | :--- |
| **Nisar** | `feat/nisar-core` | Core FastAPI backend, SQLAlchemy ORM (8 models), Groq (`openai/gpt-oss-120b`) extractor + `MOCK_DEMO` fallback, 9 deterministic tools, AI Copilot (`Copilot.jsx` — Voice-to-Agent, Scenario Chips, Agent Execution Trace), Dashboard, Studio Light / Carbon-Black Dark theme & motion polish, Git integration. |
| **Shreshta** | `feat/shreshta-ops-ui` | Navigation shell (`Sidebar.jsx`), Inventory ledger UI (`Inventory.jsx` — `on_hand` / `reserved` / `available` bars, low-stock badges, Add/Edit modals), and Orders lifecycle UI (`Orders.jsx` — timelines, **Simulate Customer Accept** `RESERVE`, **Dispatch Order** `DISPATCH`). |
| **Shreeraksha** | `feat/shreeraksha-decision-ui` | Translucent status badge system (`StatusBadges.jsx`), Human-in-the-Loop Approval Centre (`Approvals.jsx` — shortage/duplicate banners, inline **Edit & Approve**, Reject flows), and Quotations UI (`Quotations.jsx` — PDF download, **Send Quotation (Demo)**, **WhatsApp Business Preview** modal). |
| **Shravya** | `feat/shravya-data-pdf-qa` | Tenant fixtures & database seeder (`seed_data.py`, `seed.py` for Kaveri Vastra Retail), GST-compliant **ReportLab** PDF generator, 14/14 automated `pytest` unit & scenario tests (`test_core.py`, `test_bizpilot_scenarios.py`), and QA verification (`qa_checklist.md`). |

---

<div align="center">
<b>BizPilot AI</b> — Deterministic where money and inventory matter. Agentic where human language is messy.
</div>
