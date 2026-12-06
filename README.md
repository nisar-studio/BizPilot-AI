<div align="center">

# BizPilot AI

### Bounded Agentic Operations Copilot for Indian MSMEs

**Messy multilingual chats, phone calls, and voice orders → stock-verified GST quotations and atomic fulfillment — with zero AI overselling and zero LLM math.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-BizPilot_AI-2563EB?style=for-the-badge&logo=vercel&logoColor=white)](https://biz-pilot-ai-git-main-mohammed-nisaruddin.vercel.app/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React + Vite](https://img.shields.io/badge/React_%2B_Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Groq](https://img.shields.io/badge/Groq-gpt--oss--120b-F55036?style=for-the-badge)](https://groq.com/)
[![Pytest](https://img.shields.io/badge/Pytest-14%2F14_Passing-22C55E?style=for-the-badge&logo=pytest&logoColor=white)](#verification)
[![Oxlint](https://img.shields.io/badge/Oxlint-0_Warnings_·_0_Errors-10B981?style=for-the-badge)](#verification)

**Live Demo:** [BizPilot AI — Kaveri Vastra Retail](https://biz-pilot-ai-git-main-mohammed-nisaruddin.vercel.app/)

</div>

---

## Problem

Indian retail MSMEs (modeled via our demo tenant, **Kaveri Vastra Retail**) handle daily orders across chaotic English and Kanglish WhatsApp messages, phone calls, and walk-ins. Staff manually check shelves, calculate GST by hand, and accidentally oversell limited sizes.

Dropping an unconstrained AI chatbot onto retail operations makes things worse: LLMs hallucinate discounts, fabricate GST math, promise out-of-stock SKUs, and message customers without owner sign-off.

---

## Target Users

- **Indian Retail & Wholesale MSME Owners:** Apparel, textile, hardware, and local distribution shops managing multi-SKU inventory with small teams.
- **Store Counter & Dispatch Staff:** Busy operators taking walk-in, phone, and WhatsApp orders who need hands-free order intake, instant stock visibility, and error-free GST quotations without learning complex ERP software.

---

## Solution Summary

**BizPilot AI** separates language understanding from business execution using a single **Bounded Orchestrator**. **Groq (`openai/gpt-oss-120b`)** handles *only* strict-JSON intent extraction, while **9 deterministic Python tools**, an **atomic two-phase inventory ledger**, and a mandatory **Human Approval Centre** govern every rupee, stock unit, and outgoing quote.

```mermaid
flowchart LR
    A["Voice-to-Agent (en-IN)<br/>& Multilingual Intake"] --> B["Groq Strict JSON<br/>(openai/gpt-oss-120b)<br/>or MOCK_DEMO"]
    B --> C["Bounded Orchestrator<br/>9 Deterministic Tools"]
    C --> D["Human Approval Centre<br/>Edit Qty · Approve · Reject"]
    D --> E["ReportLab GST PDF<br/>& WhatsApp Preview"]
    E --> F["Atomic Ledger<br/>RESERVE → DISPATCH"]
    F --> G["Live Dashboard<br/>& KPIs"]
```

---

## What Is Innovative?

| Innovation | Why It Matters |
| :--- | :--- |
| **Bounded Orchestrator Over Multi-Agent Swarms** | Uses the LLM strictly for multilingual intent parsing while locking all pricing, 5% GST, bulk discounts, and inventory writes inside 9 deterministic Python tools — eliminating LLM math hallucinations. |
| **Transparent 4-Step Agent Execution Trace** | Surfaces every live orchestrator step (`Intent Extraction` → `Catalog & Stock Check` → `Risk & Delivery Guard` → `Pricing & Human Gate`) directly in the UI so operators trust every AI draft. |
| **Atomic Two-Phase Inventory Ledger** | Separates `on_hand`, `reserved`, and `available` stock so AI drafts never lock shelves — stock reserves only on customer confirmation (`RESERVE`) and deducts physically only on shipment (`DISPATCH`). |
| **Zero-Click Voice-to-Agent (`en-IN`) + Kanglish Intake** | Counter staff speak a phone or walk-in order out loud to run the full extraction, stock check, and approval draft automatically — built for real Indian retail workflows. |
| **Resilient Offline `MOCK_DEMO` Failover** | Gracefully falls back to deterministic local parsing if internet or API keys drop, keeping shop billing and inventory running uninterrupted on SQLite. |

---

## Key Features & Workflows

1. **Multilingual & Voice Order Intake (`AI Copilot`):** Accepts English and Kanglish messages (e.g., *"Anna 10 neeli shirt size M nale beku"*), supports hands-free **Voice-to-Agent**, includes 4 one-click demo chips (`Shortage`, `Kanglish`, `Duplicate`, `Missing Qty`), and renders a live 4-step **Agent Execution Trace**.
2. **Proactive Risk & Shortage Guardrails:** Automatically detects stock shortages (`15 available vs 20 requested`), suggests same-size catalog alternatives, runs a **72-hour duplicate order guard**, and enforces an **"Estimate Only — Not Guaranteed"** delivery policy.
3. **Human-in-the-Loop Approval (`Approval Centre`):** Queues every AI-drafted order with amber shortage/duplicate risk banners so owners can **Edit & Approve** quantities (e.g., `20 → 10`) or reject before any quote leaves the shop.
4. **GST Quotations & WhatsApp Preview (`Quotations`):** Generates downloadable **ReportLab** INR quotation PDFs (subtotal, bulk discount, 5% GST, grand total) paired with a **WhatsApp Business Preview** modal.
5. **Two-Phase Fulfillment & Stock Ledger (`Orders` & `Inventory`):** Tracks order timelines end-to-end with **Simulate Customer Accept** (`RESERVE`) and **Dispatch Order** (`DISPATCH`) updating `on_hand`, `reserved`, and `available` units atomically.
6. **Live Operations Dashboard & Dual Theme (`Dashboard`):** Real-time KPIs, 4-step Order Lifecycle Pipeline, Inventory Health bars, pulsing `GROQ_LIVE` / `MOCK_DEMO` status badge, and instant **Studio Light / Carbon-Black Dark** switching.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend & Data** | FastAPI, Uvicorn, SQLAlchemy ORM (8 models), SQLite, Pydantic, ReportLab |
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

Open **`http://localhost:5173`** (API health check: `http://127.0.0.1:8000/api/health`).

---

## 3-Minute Demo Flow

Seeded baseline (**Kaveri Vastra Retail**): `SHRT-BLU-M` starts at **17 on hand / 2 reserved / 15 available**.

1. **Dashboard** — Verify live **`GROQ_LIVE`** status, KPIs, 4-step pipeline, and Light/Dark theme switcher.
2. **AI Copilot** — Trigger **`Shortage · 20 Blue M`** (or **Voice-to-Agent**) and inspect the 4-step **Agent Execution Trace** catching `15 available vs 20 requested` *(optional: **`Kanglish · 10 Neeli M`** or **`Duplicate Check`**)*.
3. **Approval Centre** — Review the shortage risk banner, then **Edit & Approve** quantity from `20` → `10`.
4. **Quotations** — Download the **ReportLab GST PDF**, then click **Send Quotation (Demo)** to open the **WhatsApp Business Preview** modal.
5. **Orders & Inventory** — Click **Simulate Customer Accept** (`RESERVE`) → **Dispatch Order** (`DISPATCH`) and verify `SHRT-BLU-M` updates atomically.
6. **Dashboard** — Return to watch live revenue, pipeline stages, and Inventory Health bars update in real time.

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
| **Nisar** | `feat/nisar-core` | Core FastAPI architecture, SQLAlchemy ORM (8 models), Groq (`openai/gpt-oss-120b`) extractor + `MOCK_DEMO` fallback, 9 deterministic tools, AI Copilot (`Copilot.jsx` — Voice-to-Agent, Scenario Chips, Agent Execution Trace), Dashboard, Studio Light / Carbon-Black Dark theme & motion polish, Git integration. |
| **Shreshta** | `feat/shreshta-ops-ui` | Navigation shell (`Sidebar.jsx`), Inventory ledger UI (`Inventory.jsx` — `on_hand` / `reserved` / `available` bars, low-stock alerts, Add/Edit modals), and Orders lifecycle UI (`Orders.jsx` — timelines, **Simulate Customer Accept** `RESERVE`, **Dispatch Order** `DISPATCH`). |
| **Shreeraksha** | `feat/shreeraksha-decision-ui` | Translucent status badge system (`StatusBadges.jsx`), Human-in-the-Loop Approval Centre (`Approvals.jsx` — shortage/duplicate risk banners, inline **Edit & Approve**, Reject flows), and Quotations UI (`Quotations.jsx` — PDF download, **Send Quotation (Demo)**, **WhatsApp Business Preview** modal). |
| **Shravya** | `feat/shravya-data-pdf-qa` | Tenant fixtures & database seeder (`seed_data.py`, `seed.py` for Kaveri Vastra Retail), GST-compliant **ReportLab** PDF generator, 14/14 automated `pytest` unit & scenario tests (`test_core.py`, `test_bizpilot_scenarios.py`), and QA verification (`qa_checklist.md`). |

---

<div align="center">
<b>BizPilot AI</b> — Deterministic where money and inventory matter. Agentic where human language is messy.
</div>
