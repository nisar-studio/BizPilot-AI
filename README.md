<div align="center">

# BizPilot AI

### Bounded Agentic Operations Copilot for Indian MSMEs

**Turning messy multilingual chats, phone calls, and walk-in orders into stock-verified GST quotations and atomic fulfillment — with zero AI overselling and zero LLM math.**

[![FastAPI](https://img.shields.io/badge/Backend-FastAPI%20%2B%20SQLAlchemy-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React + Vite](https://img.shields.io/badge/Frontend-React%20%2B%20Vite%208-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Styling-Tailwind%20CSS%20v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Groq](https://img.shields.io/badge/LLM-Groq%20gpt--oss--120b-F55036?style=for-the-badge)](https://groq.com/)
[![Pytest](https://img.shields.io/badge/Pytest-14%2F14%20Passing-22C55E?style=for-the-badge&logo=pytest&logoColor=white)](#verification--quality-gates)
[![Oxlint](https://img.shields.io/badge/Oxlint-0%20Warnings%20%7C%200%20Errors-10B981?style=for-the-badge)](#verification--quality-gates)

</div>

---

## The Problem

Indian retail MSMEs (like our demo tenant, **Kaveri Vastra Retail**) run daily operations on unstructured **English, Kanglish, and Hinglish** WhatsApp messages, phone calls, and walk-in requests. Counter staff manually check shelves, calculate GST by hand, mistype quotes, and accidentally oversell fast-moving SKUs.

Dropping a generic autonomous chatbot on top of a retail store makes this worse: unconstrained LLMs hallucinate discounts, fabricate GST totals, promise out-of-stock sizes, and send unapproved messages directly to buyers.

## The Solution: Bounded Agentic Architecture

**BizPilot AI** separates **language understanding** from **business execution**. Instead of a fragile multi-agent swarm, a single **Bounded Orchestrator** pairs sub-second Groq strict-JSON extraction with **9 deterministic Python tools**, an **atomic two-phase inventory ledger**, and a mandatory **Human-in-the-Loop Approval Centre**.

| Failure Mode | Naive Chatbot / Multi-Agent Swarm | BizPilot AI (Bounded Orchestrator) |
| :--- | :--- | :--- |
| **Pricing & GST Math** | LLM computes totals and hallucinates discounts | **100% deterministic Python pricing** (SQLite SKU rates, bulk thresholds, 5% GST) |
| **Overselling Stock** | Confirms orders without locking live shelf units | **Two-phase atomic ledger** (`on_hand`, `reserved`, `available`) + shortage alternatives |
| **Rogue Customer Messages** | Auto-sends unreviewed promises to buyers | **Mandatory Human Approval Centre** — AI drafts only; humans edit, approve, and send |
| **Duplicate Orders** | Creates double shipments from repeat texts | **72-hour duplicate order guard** flags potential repeat requests before approval |
| **Delivery Promises** | Guarantees unrealistic shipping dates | Explicit **"Estimate Only — Not Guaranteed"** policy enforced in API, UI, PDF, and preview |
| **Internet / API Outages** | Crashes mid-day at the shop counter | Automatic **`MOCK_DEMO` offline failover** keeps billing and stock control running locally |

---

## System Architecture

```mermaid
flowchart LR
    subgraph Intake["1. Multilingual & Hands-Free Intake"]
        A1["Voice-to-Agent (Web Speech en-IN)"]
        A2["Kanglish / English Chat & 1-Click Chips"]
    end

    subgraph Extraction["2. Strict JSON Extraction Layer"]
        B1["Groq API (openai/gpt-oss-120b)"]
        B2["Automatic MOCK_DEMO Failover"]
        B1 -.->|"Offline / No Key"| B2
    end

    subgraph Orchestrator["3. Bounded Orchestrator (9 Deterministic Tools)"]
        C1["Catalog & SKU Match"]
        C2["Live Stock Check (Avail vs Req)"]
        C3["72h Duplicate & Delivery Guard"]
        C4["Deterministic INR / Bulk / 5% GST Math"]
        C1 --> C2 --> C3 --> C4
    end

    subgraph Gate["4. Human-in-the-Loop Gate"]
        D1["Approval Centre (Shortage & Risk Banners)"]
        D2["Edit Quantity & Approve / Reject"]
        D1 --> D2
    end

    subgraph Execution["5. Fulfillment & Live Telemetry"]
        E1["ReportLab GST PDF + WhatsApp Preview"]
        E2["Customer Accept → RESERVE Stock"]
        E3["Dispatch → Atomic DISPATCH Deduction"]
        E4["Live Operations Dashboard & KPIs"]
        E1 --> E2 --> E3 --> E4
    end

    A1 --> B1
    A2 --> B1
    B1 --> C1
    B2 --> C1
    C4 --> D1
    D2 --> E1
```

---

## Key Highlights

- **Hands-Free Voice-to-Agent (`en-IN`):** Counter staff speak a phone or walk-in order directly into the browser microphone; BizPilot AI transcribes, defaults the customer if blank, and executes the full `/api/agent/intake` pipeline automatically.
- **Multilingual & Chaos-Ready Intake:** Parses natural English and Kanglish (e.g., *"Anna 10 neeli shirt size M nale beku"*), handles missing quantities with clarification prompts, and catches stock shortages with same-size catalog alternatives.
- **Live 4-Step Agent Execution Trace:** Displays every bounded orchestrator step transparently in the UI (`Intent Extraction` → `Catalog & Stock Check` → `Risk & Delivery Guard` → `Deterministic Pricing & Human Gate`) — proving zero black-box theater.
- **GST-Compliant ReportLab PDFs & WhatsApp Business Preview:** Generates downloadable itemized INR quotations (subtotal, 5% bulk discount at 15+ units, 5% GST, grand total) and renders an authentic WhatsApp Business preview modal with PDF attachment and delivery disclaimer.
- **Atomic Two-Phase Inventory Ledger:**
  ```text
  AI Draft / Approval  ──▶  Quotation Sent (0 stock locked)
                            │
                            ▼
                 Simulate Customer Accept  ──▶  RESERVE (available ↓, reserved ↑)
                            │
                            ▼
                       Dispatch Order      ──▶  DISPATCH (on_hand ↓, reserved ↓)
  ```
- **Executive Studio Light & Pure Carbon-Black Dark Mode:** Built with Tailwind CSS v4 class-based theming (`#FAFAFA` Studio Light for bright projectors, `#050505` / `#0E0E10` monochrome Dark Mode), `tabular-nums` fintech alignment, and pure CSS micro-animations.

---

## 3-Minute Live Demo Walkthrough

After seeding the database (`python seed.py`), **Kaveri Vastra Retail** starts with `SHRT-BLU-M` (Blue Formal Shirt, Size M) at **17 on hand / 2 reserved / 15 available**:

| Step | Screen | Action to Run | What Judges See |
| :--- | :--- | :--- | :--- |
| **1. Telemetry** | **Dashboard** | Check header badge & KPIs (optional 2s Dark Mode toggle) | Live pulsing `GROQ_LIVE` indicator, 4 KPI cards, 4-step Order Lifecycle Pipeline, Inventory Health bars |
| **2. AI Intake** | **AI Copilot** | Tap **`Shortage · 20 Blue M`** (or use **Voice-to-Agent**) & submit | Shimmering bounded orchestrator progress + 4 cascading **Agent Execution Trace** cards catching `15 available vs 20 requested` |
| **3. Edge Cases** | **AI Copilot** | Optional: Tap **`Kanglish · 10 Neeli M`** or **`Duplicate Check`** | Instant Kanglish intent parsing (*"Anna 10 neeli shirt size M nale beku"*) and 72-hour duplicate guard on **Priya Nair** |
| **4. Human Gate** | **Approval Centre** | Review amber shortage risk banner → **Edit & Approve** qty `20 → 10` | Proves AI never oversells or bypasses human sign-off; recalculates deterministic INR total cleanly |
| **5. Quote & PDF** | **Quotations** | Download **ReportLab PDF** → click **Send Quotation (Demo)** | Printable GST invoice PDF + **WhatsApp Business Preview** modal with clickable PDF pill & non-guaranteed delivery notice |
| **6. Atomic Stock** | **Orders → Inventory** | Click **Simulate Customer Accept** → click **Dispatch Order** | Two-phase ledger reserves `10` units on confirmation, then deducts physical `on_hand` stock on dispatch |
| **7. Live Loop** | **Dashboard** | Return to Dashboard | Revenue KPIs, pipeline stage bars, and `SHRT-BLU-M` Inventory Health bars update live |

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Backend API** | FastAPI, Uvicorn, Pydantic |
| **Database & ORM** | SQLite (`bizpilot.db`), SQLAlchemy ORM (8 relational models) |
| **AI & Orchestration** | Groq API (`openai/gpt-oss-120b`, strict JSON mode) + deterministic Python orchestrator (9 tools) + `MOCK_DEMO` fallback |
| **Document Generation** | ReportLab (GST-ready INR quotation PDFs) |
| **Frontend** | React, Vite 8, Tailwind CSS v4, Lucide Icons, Native Web Speech API |
| **Testing & Quality** | `pytest` (14/14 passing), `oxlint` (0 warnings, 0 errors), Vite production build |

---

## Project Structure

```text
BizPilot-AI/
├── backend/
│   ├── app/
│   │   ├── agents/
│   │   │   ├── orchestrator.py     # Bounded orchestrator + Groq / MOCK_DEMO extraction
│   │   │   └── tools.py            # 9 deterministic business & ledger tools
│   │   ├── api/                    # FastAPI routers (agent, approvals, quotations, orders, inventory, dashboard)
│   │   ├── data/
│   │   │   └── seed_data.py        # Pure fixture constants for Kaveri Vastra Retail & QA prompts
│   │   ├── models/                 # 8 SQLAlchemy ORM models
│   │   ├── schemas/                # Strict Pydantic request/response contracts
│   │   ├── services/               # Inventory ledger, pricing engine, ReportLab PDF service
│   │   ├── utils/                  # Helpers & formatting
│   │   ├── config.py               # Environment & business policy settings
│   │   ├── database.py             # SQLite engine & session management
│   │   └── main.py                 # FastAPI entrypoint & /api/health
│   ├── tests/
│   │   ├── test_core.py            # Core deterministic tool & API tests
│   │   ├── test_bizpilot_scenarios.py  # End-to-end shortage, duplicate, reserve/dispatch scenarios
│   │   └── qa_checklist.md         # Full QA verification matrix
│   ├── .env.example
│   ├── requirements.txt
│   └── seed.py                     # Clean database initializer & seeder
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── Sidebar.jsx         # Navigation + Studio Light / Carbon-Black Dark toggle
    │   │   └── StatusBadges.jsx    # Translucent status & AI mode badges
    │   ├── pages/
    │   │   ├── Dashboard.jsx       # Executive KPIs, pipeline & inventory health
    │   │   ├── Copilot.jsx         # Voice-to-Agent, Scenario Chips & Agent Execution Trace
    │   │   ├── Approvals.jsx       # Human-in-the-Loop Approval Centre & inline Edit/Approve
    │   │   ├── Quotations.jsx      # ReportLab PDF download & WhatsApp Business Preview modal
    │   │   ├── Orders.jsx          # Order timelines, Customer Accept (RESERVE) & Dispatch
    │   │   └── Inventory.jsx       # Live on_hand / reserved / available ledger management
    │   ├── App.jsx
    │   └── index.css               # Tailwind v4 dark variant & GPU micro-animations
    ├── .oxlintrc.json
    ├── package.json
    └── vite.config.js
```

---

## Quick Start (Local Setup)

### 1. Clone the Repository

```bash
git clone [https://github.com/nisar-studio/BizPilot-AI.git](https://github.com/nisar-studio/BizPilot-AI.git)
cd BizPilot-AI
```

### 2. Configure Backend (`backend/.env`)

Create `backend/.env` from `backend/.env.example`:

```env
DATABASE_URL=sqlite:///./bizpilot.db
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=openai/gpt-oss-120b
BUSINESS_NAME=Kaveri Vastra Retail
BUSINESS_ADDRESS=MG Road, Bengaluru, Karnataka 560001
BUSINESS_GSTIN=29AABCK1234F1Z5
DEFAULT_TAX_RATE=0.05
BULK_DISCOUNT_THRESHOLD=15
BULK_DISCOUNT_RATE=0.05
CORS_ORIGINS=http://localhost:5173,[http://127.0.0.1:5173](http://127.0.0.1:5173)
```

> **Offline / Judge Evaluation Mode:** Leave `GROQ_API_KEY` empty to run seamlessly in **`MOCK_DEMO`** mode with zero external API calls required.

### 3. Start the Backend (Windows PowerShell)

```powershell
cd backend
python -m venv .venv
.\.
