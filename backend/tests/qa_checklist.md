# BizPilot AI — Manual & End-to-End QA Execution Checklist

**Tenant Store:** Kaveri Vastra Retail  
**Seed Source:** `backend/app/data/seed_data.py` (`SEED_PRODUCTS`, `SEED_CUSTOMERS`, `SEED_RECENT_ORDERS`, `QA_TEST_PROMPTS`)  
**PDF Generator:** `backend/app/services/pdf_service.py` (`generate_quotation_pdf`)

---

## 0. Pre-Test Seeded Baseline

Reset/seed the database using `seed_data.py` before starting QA. Verify the starting inventory and recent order state below before running **Test 1**.

### Seeded Inventory Snapshot (`SHRT-*` & Key Items)

| SKU | Product Name | Colour | Size | Unit Price (INR) | `stock_on_hand` | `reserved_quantity` | `available` | `supplier_lead_days` |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| `SHRT-BLU-M` | Classic Blue Cotton Shirt | Blue | M | 799.00 | 17 | 2 | 15 | 4 |
| `SHRT-NVY-M` | Navy Blue Cotton Shirt | Navy Blue | M | 849.00 | 28 | 0 | 28 | 4 |
| `SHRT-SKY-M` | Sky Blue Cotton Shirt | Sky Blue | M | 799.00 | 25 | 0 | 25 | 4 |
| `SHRT-WHT-M` | Classic White Cotton Shirt | White | M | 749.00 | 30 | 0 | 30 | 3 |
| `SHRT-BLU-L` | Classic Blue Cotton Shirt | Blue | L | 799.00 | 22 | 0 | 22 | 4 |
| `SHRT-BLU-XL` | Classic Blue Cotton Shirt | Blue | XL | 799.00 | 0 | 0 | 0 | 5 |
| `KRT-CRM-L` | Lucknowi Chikankari Cotton Kurta | Cream | L | 1,299.00 | 6 | 0 | 6 | 5 |
| `TRS-CHR-32` | Formal Pleated Cotton Trousers | Charcoal | 32 | 1,499.00 | 5 | 0 | 5 | 6 |

### Seeded Recent Orders Snapshot

| Customer | SKU | Qty | Status | Age | Delivery Offset | Purpose |
| --- | --- | ---: | --- | --- | --- | --- |
| Priya Nair | `SHRT-BLU-M` | 2 | `CONFIRMED` | 5 hours ago | +2 days | Matches the 2 reserved units on `SHRT-BLU-M`; enables duplicate-order test (Test 3) |
| Arjun Deshmukh | `SHRT-WHT-M` | 10 | `DISPATCHED` | 2 hours ago | 0 days (today) | Populates today's live sales on Dashboard (`INR 7,490.00` pre-tax) |

> **Recommended Execution Sequence:** Execute Tests **1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 8** in order. Tests 2–6 do not reserve or deduct inventory, so Test 1's draft quote for Ramesh Shetty (`10 x SHRT-BLU-M`) remains ready to approve, confirm in Test 7, and dispatch in Test 8.

---

## Test 1 — Sufficient Stock Quote Generation (10 Blue Shirts, Size M)

- [ ] **Pass**

### Preconditions
- Freshly seeded state (`SHRT-BLU-M`: `stock_on_hand = 17`, `reserved_quantity = 2`, `available = 15`).
- Customer: **Ramesh Shetty** (`+919845011223`).

### Exact Sample Inputs
- **Kanglish (Primary Prompt #1):**
  `Anna, 10 Classic Blue Cotton Shirts size M beku, 3 dinadalli delivery maadi.`
- **Kannada:**
  `ಅಣ್ಣಾ, ನನಗೆ M ಸೈಜ್‌ನಲ್ಲಿ 10 ಕ್ಲಾಸಿಕ್ ಬ್ಲೂ ಕಾಟನ್ ಶರ್ಟ್‌ಗಳು ಬೇಕು, 3 ದಿನಗಳಲ್ಲಿ ಡೆಲಿವರಿ ಮಾಡಿ.`
- **Hindi (Devanagari):**
  `भैया, मुझे M साइज में 10 क्लासिक ब्लू कॉटन शर्ट चाहिए, 3 दिन में डिलीवरी करा दीजिए।`
- **Hinglish:**
  `Bhai, mujhe size M mein 10 Classic Blue Cotton Shirts chahiye, 3 din mein delivery kar do.`
- **English:**
  `Hi, please quote 10 Classic Blue Cotton Shirts in size M for delivery in 3 days.`

### Step-by-Step Execution
1. Open the Order Intake / Message Copilot screen and select customer **Ramesh Shetty** (or enter phone `+919845011223`).
2. Paste one of the sample messages above and click **Analyze / Create Quote**.
3. Inspect the parsed line item, stock validation banner, and generated quotation preview.
4. Click **Download Quotation PDF** and verify `generate_quotation_pdf` output.

### Expected Results
- Resolves SKU **`SHRT-BLU-M`** with quantity **`10`**.
- Stock check passes (`10 requested <= 15 available`).
- Creates a draft/pending quotation/order with subtotal **`INR 7,990.00`** (`10 x INR 799.00`), plus configured discount/GST.
- PDF renders cleanly in A4 with navy `#0F172A` header, INR formatting, and footer disclaimer stating delivery dates are estimates and stock is reserved only upon customer confirmation.
- **No stock is reserved yet** on a draft/pending quote.

### Expected Stock Numbers (`SHRT-BLU-M`)

| Metric | Before Test 1 | After Test 1 | Delta |
| --- | ---: | ---: | ---: |
| `stock_on_hand` | 17 | 17 | 0 |
| `reserved_quantity` | 2 | 2 | 0 |
| `available` | 15 | 15 | 0 |
| `InventoryMovement` rows created | 0 | 0 | None |

---

## Test 2 — Stock Shortage vs Available + Alternatives & Replenishment (20 Blue Shirts, Size M)

- [ ] **Pass**

### Preconditions
- `SHRT-BLU-M`: `stock_on_hand = 17`, `reserved_quantity = 2`, `available = 15`, `supplier_lead_days = 4`.
- Customer: **Meenakshi Textiles** (`+919845044556`).

### Exact Sample Inputs
- **English (Primary Prompt #2):**
  `I need 20 blue shirts, size M, by Friday.`
- **Kannada:**
  `ಶುಕ್ರವಾರದೊಳಗೆ ನಮಗೆ M ಸೈಜ್‌ನಲ್ಲಿ 20 ನೀಲಿ ಶರ್ಟ್‌ಗಳು ಬೇಕು.`
- **Kanglish:**
  `Namage Friday olage 20 blue shirts size M beku.`
- **Hindi (Devanagari):**
  `मुझे शुक्रवार तक M साइज में 20 नीली शर्ट चाहिए।`
- **Hinglish:**
  `Mujhe Friday tak 20 blue shirts size M chahiye.`

### Step-by-Step Execution
1. Select customer **Meenakshi Textiles** in Order Intake.
2. Submit `"I need 20 blue shirts, size M, by Friday."` (or a Kannada/Hindi variant).
3. Inspect the shortage warning, recommended alternatives, and replenishment estimate.
4. Cancel/discard or leave unconfirmed so no reservation occurs.

### Expected Results
- Identifies **`SHRT-BLU-M`** and flags shortage: **`20` requested vs `15` available (`5` short)**.
- Recommends in-stock comparable alternatives in category **`Shirts`**, size **`M`**:
  - **`SHRT-NVY-M`** (Navy Blue Cotton Shirt — `28` available, `INR 849.00`)
  - **`SHRT-SKY-M`** (Sky Blue Cotton Shirt — `25` available, `INR 799.00`)
  - **`SHRT-WHT-M`** (Classic White Cotton Shirt — `30` available, `INR 749.00`)
- Displays replenishment lead time of **`4` days** (`supplier_lead_days = 4`) for the remaining `5` units (or split-fulfillment option: `15` immediate + `5` backorder/alternative).

### Expected Stock Numbers (`SHRT-BLU-M`)

| Metric | Before Test 2 | After Test 2 | Delta |
| --- | ---: | ---: | ---: |
| `stock_on_hand` | 17 | 17 | 0 |
| `reserved_quantity` | 2 | 2 | 0 |
| `available` | 15 | 15 | 0 |
| `InventoryMovement` rows created | 0 | 0 | None |

---

## Test 3 — Duplicate Order Detection

- [ ] **Pass**

### Preconditions
- Seed Order 1 exists: **Priya Nair** (`+919845022334`), `SHRT-BLU-M`, quantity `2`, status `CONFIRMED`, created `5 hours ago`, delivery `+2 days`.
- `SHRT-BLU-M`: `stock_on_hand = 17`, `reserved_quantity = 2`, `available = 15`.

### Exact Sample Inputs
- **English (Primary Prompt #3):**
  `Please confirm 2 Classic Blue Cotton Shirts in size M for delivery in 2 days.`
- **Kannada:**
  `ನನಗೆ 2 ದಿನಗಳಲ್ಲಿ M ಸೈಜ್‌ನ 2 ಕ್ಲಾಸಿಕ್ ಬ್ಲೂ ಕಾಟನ್ ಶರ್ಟ್‌ಗಳು ಬೇಕು, ದಯವಿಟ್ಟು ಕನ್ಫರ್ಮ್ ಮಾಡಿ.`
- **Kanglish:**
  `Priya matadtirodu — 2 Classic Blue Cotton Shirts size M beku 2 days olage.`
- **Hindi (Devanagari):**
  `कृपया 2 दिनों में डिलीवरी के लिए M साइज की 2 क्लासिक ब्लू कॉटन शर्ट कन्फर्म करें।`
- **Hinglish:**
  `Please 2 din mein delivery ke liye size M ki 2 Classic Blue Cotton Shirts confirm kar do.`

### Step-by-Step Execution
1. Select customer **Priya Nair** (`+919845022334`).
2. Submit the sample message requesting `2 x SHRT-BLU-M` for delivery in `2` days.
3. Inspect the duplicate-detection alert before taking any confirmation action.
4. Dismiss / do not confirm the duplicate request.

### Expected Results
- System detects an active recent order for **Priya Nair** matching **`SHRT-BLU-M`** and quantity **`2`** within the duplicate-detection window (created `5` hours ago, status `CONFIRMED`).
- Displays a clear duplicate-order warning referencing the existing confirmed order and asks for explicit operator verification before proceeding.
- Prevents automatic double reservation.

### Expected Stock Numbers (`SHRT-BLU-M`)

| Metric | Before Test 3 | After Test 3 | Delta |
| --- | ---: | ---: | ---: |
| `stock_on_hand` | 17 | 17 | 0 |
| `reserved_quantity` | 2 | 2 | 0 |
| `available` | 15 | 15 | 0 |
| `InventoryMovement` rows created | 0 | 0 | None |

---

## Test 4 — Unavailable Size Suggests Alternatives (`SHRT-BLU-XL`, Zero Stock)

- [ ] **Pass**

### Preconditions
- `SHRT-BLU-XL`: `stock_on_hand = 0`, `reserved_quantity = 0`, `available = 0`, `supplier_lead_days = 5`.
- In-stock Blue Shirt alternatives: `SHRT-BLU-M` (`15` available) and `SHRT-BLU-L` (`22` available).
- Customer: **Arjun Deshmukh** (`+919845033445`).

### Exact Sample Inputs
- **Hinglish (Primary Prompt #4):**
  `Bhai, 5 Classic Blue Cotton Shirts size XL mein chahiye urgent.`
- **Hindi (Devanagari):**
  `भाई, मुझे XL साइज में 5 क्लासिक ब्लू कॉटन शर्ट तुरंत चाहिए।`
- **Kannada:**
  `ಅಣ್ಣಾ, ನನಗೆ XL ಸೈಜ್‌ನಲ್ಲಿ 5 ಕ್ಲಾಸಿಕ್ ಬ್ಲೂ ಕಾಟನ್ ಶರ್ಟ್‌ಗಳು ತುರ್ತಾಗಿ ಬೇಕು.`
- **Kanglish:**
  `Anna, Classic Blue Cotton Shirt XL size 5 pieces sigutta urgent?`
- **English:**
  `Do you have 5 Classic Blue Cotton Shirts in size XL available right now?`

### Step-by-Step Execution
1. Select customer **Arjun Deshmukh**.
2. Submit the size `XL` blue shirt message.
3. Review the stock availability result and suggested alternatives list.

### Expected Results
- Matches **`SHRT-BLU-XL`** and reports **`0` available (`Out of Stock`)**.
- Suggests in-stock size variants for the same product (`Classic Blue Cotton Shirt`):
  - **`SHRT-BLU-L`** (Size `L`, `22` available)
  - **`SHRT-BLU-M`** (Size `M`, `15` available)
- Also notes supplier replenishment lead time of **`5` days** (`supplier_lead_days = 5`) for restocking `SHRT-BLU-XL`.

### Expected Stock Numbers

| SKU | Metric | Before Test 4 | After Test 4 | Delta |
| --- | --- | ---: | ---: | ---: |
| `SHRT-BLU-XL` | `stock_on_hand` / `reserved` / `available` | 0 / 0 / 0 | 0 / 0 / 0 | 0 |
| `SHRT-BLU-L` | `stock_on_hand` / `reserved` / `available` | 22 / 0 / 22 | 22 / 0 / 22 | 0 |
| `SHRT-BLU-M` | `stock_on_hand` / `reserved` / `available` | 17 / 2 / 15 | 17 / 2 / 15 | 0 |

---

## Test 5 — Too-Early Delivery Date Gives Realistic Estimate

- [ ] **Pass**

### Preconditions
- `SHRT-BLU-M`: `15` available, `supplier_lead_days = 4`.
- Requesting `20` units by tomorrow morning cannot be fulfilled on time due to the `5`-unit replenishment gap (`4`-day supplier lead time).
- Customer: **Ramesh Shetty** (`+919845011223`).

### Exact Sample Inputs
- **Kannada (Primary Prompt #5):**
  `ತುರ್ತಾಗಿ ನಾಳೆ ಬೆಳಗ್ಗೆಯೊಳಗೆ M ಸೈಜ್‌ನಲ್ಲಿ 20 ನೀಲಿ ಶರ್ಟ್‌ಗಳು ಬೇಕು.`
- **Kanglish:**
  `Urgent! Naale morning olage 20 blue shirts size M beku.`
- **Hindi (Devanagari):**
  `बहुत ज़रूरी है, कल सुबह तक M साइज में 20 नीली शर्ट भेज दीजिए।`
- **Hinglish:**
  `Urgent hai bhai, kal subah tak 20 blue shirts size M chahiye.`
- **English:**
  `Urgent: I need 20 Classic Blue Cotton Shirts in size M delivered tomorrow morning.`

### Step-by-Step Execution
1. Select customer **Ramesh Shetty**.
2. Submit the next-day delivery request for `20` units of `SHRT-BLU-M`.
3. Inspect the delivery feasibility warning, calculated `estimated_delivery_date`, and PDF preview.

### Expected Results
- System flags the requested next-day date as unrealistic because `20 > 15` available requires supplier restocking (`supplier_lead_days = 4`).
- Proposes a realistic **`estimated_delivery_date`** at least **`4` days** from today (accounting for supplier lead days + dispatch buffer).
- Response and quotation PDF explicitly indicate that the delivery date is an **estimate and not guaranteed**.

### Expected Stock Numbers (`SHRT-BLU-M`)

| Metric | Before Test 5 | After Test 5 | Delta |
| --- | ---: | ---: | ---: |
| `stock_on_hand` | 17 | 17 | 0 |
| `reserved_quantity` | 2 | 2 | 0 |
| `available` | 15 | 15 | 0 |
| `InventoryMovement` rows created | 0 | 0 | None |

---

## Test 6 — Owner Rejects Quote With Zero Stock Change

- [ ] **Pass**

### Preconditions
- `SHRT-BLU-L`: `stock_on_hand = 22`, `reserved_quantity = 0`, `available = 22`.
- Customer: **Meenakshi Textiles** (`+919845044556`).

### Exact Sample Inputs
- **English (Primary Prompt #6):**
  `Please prepare a quote for 5 Classic Blue Cotton Shirts in size L.`
- **Kannada:**
  `L ಸೈಜ್‌ನಲ್ಲಿ 5 ಕ್ಲಾಸಿಕ್ ಬ್ಲೂ ಕಾಟನ್ ಶರ್ಟ್‌ಗಳಿಗೆ ಕೋಟೇಶನ್ ತಯಾರಿಸಿ.`
- **Kanglish:**
  `5 Classic Blue Cotton Shirts size L quotation ready maadi.`
- **Hindi (Devanagari):**
  `L साइज में 5 क्लासिक ब्लू कॉटन शर्ट का कोटेशन बनाइए।`
- **Hinglish:**
  `5 Classic Blue Cotton Shirts size L ka quotation bana do.`

### Step-by-Step Execution
1. Submit the prompt above for **Meenakshi Textiles** to create a draft quote (`5 x SHRT-BLU-L`, subtotal `INR 3,995.00`).
2. Open the Owner Review / Orders dashboard and locate the pending quote.
3. Click **Reject Quote** (enter optional reason, e.g., `"Pricing terms declined"`).
4. Inspect the order status, inventory table for `SHRT-BLU-L`, and `InventoryMovement` log.

### Expected Results
- Order/quotation status changes to **`REJECTED`**.
- **Zero inventory mutation**: `stock_on_hand` stays `22`, `reserved_quantity` stays `0`, `available` stays `22`.
- No `RESERVE` or `DISPATCH` `InventoryMovement` record is created.

### Expected Stock Numbers (`SHRT-BLU-L`)

| Metric | Before Test 6 | Draft Created | After Owner Rejects | Net Delta |
| --- | ---: | ---: | ---: | ---: |
| `stock_on_hand` | 22 | 22 | 22 | 0 |
| `reserved_quantity` | 0 | 0 | 0 | 0 |
| `available` | 22 | 22 | 22 | 0 |

---

## Test 7 — Customer Confirms Approved Quote and Reserves Stock

- [ ] **Pass**

### Preconditions
- Ramesh Shetty's draft quote from **Test 1** (`10 x SHRT-BLU-M`) exists.
- `SHRT-BLU-M` baseline: `stock_on_hand = 17`, `reserved_quantity = 2` (Priya Nair), `available = 15`.

### Exact Sample Inputs
- **Owner Step (Approval):** Click **Approve Quote** on Ramesh Shetty's `10 x SHRT-BLU-M` quote (status becomes `APPROVED` / `QUOTED`; stock still unreserved).
- **Customer Confirmation Inputs:**
  - **Kanglish (Primary Prompt #7):**
    `Quote approve aagide, confirm 10 Classic Blue Cotton Shirts size M order.`
  - **Kannada:**
    `ಕೋಟೇಶನ್ ಸರಿ ಇದೆ, M ಸೈಜ್‌ನ 10 ಕ್ಲಾಸಿಕ್ ಬ್ಲೂ ಕಾಟನ್ ಶರ್ಟ್ ಆರ್ಡರ್ ಕನ್ಫರ್ಮ್ ಮಾಡಿ.`
  - **Hindi (Devanagari):**
    `कोटेशन ठीक है, M साइज की 10 क्लासिक ब्लू कॉटन शर्ट का ऑर्डर कन्फर्म कर दीजिए।`
  - **Hinglish:**
    `Quote theek hai, 10 Classic Blue Cotton Shirts size M ka order confirm kar do.`
  - **English:**
    `The approved quote looks good — please confirm my order for 10 Classic Blue Cotton Shirts, size M.`

### Step-by-Step Execution
1. As **Owner**, approve Ramesh Shetty's Test 1 quote (`10 x SHRT-BLU-M`) and verify `reserved_quantity` is still `2` (`available = 15`).
2. Record **Customer Confirmation** (via confirmation action or customer reply workflow using one of the inputs above).
3. Inspect the order status, updated `SHRT-BLU-M` inventory counts, `InventoryMovement` log, and regenerated quotation PDF (`status: CONFIRMED`).

### Expected Results
- Order status transitions to **`CONFIRMED`**.
- `SHRT-BLU-M` **`reserved_quantity` increases by `10`** (`2 -> 12`: `2` Priya Nair + `10` Ramesh Shetty).
- `SHRT-BLU-M` **`available` decreases by `10`** (`15 -> 5`), while **`stock_on_hand` remains `17`**.
- An **`InventoryMovement`** record is created for `SHRT-BLU-M` reflecting the `+10` stock reservation (`RESERVE`).

### Expected Stock Numbers (`SHRT-BLU-M`)

| Metric | Before Approval | After Owner Approves | After Customer Confirms | Net Delta |
| --- | ---: | ---: | ---: | ---: |
| `stock_on_hand` | 17 | 17 | 17 | 0 |
| `reserved_quantity` | 2 | 2 | 12 | +10 |
| `available` | 15 | 15 | 5 | -10 |

---

## Test 8 — Owner Dispatches Order (Physical Stock Reduced, Reservation Released, `InventoryMovement` Recorded)

- [ ] **Pass**

### Preconditions
- Ramesh Shetty's order from **Test 7** (`10 x SHRT-BLU-M`) is in **`CONFIRMED`** status.
- `SHRT-BLU-M` before dispatch: `stock_on_hand = 17`, `reserved_quantity = 12`, `available = 5`.

### Exact Sample Inputs
- **Owner Action:** Click **Mark Dispatched** on Ramesh Shetty's `CONFIRMED` order (`10 x SHRT-BLU-M`).
- **Dispatch Note / Message Variants (Optional Reference):**
  - **English (Primary Prompt #8):**
    `Order dispatched for 10 Classic Blue Cotton Shirts size M — mark as shipped.`
  - **Kannada:**
    `ರಮೇಶ್ ಶೆಟ್ಟಿ ಅವರ M ಸೈಜ್‌ನ 10 ಕ್ಲಾಸಿಕ್ ಬ್ಲೂ ಕಾಟನ್ ಶರ್ಟ್ ಆರ್ಡರ್ ಡಿಸ್ಪ್ಯಾಚ್ ಆಗಿದೆ.`
  - **Kanglish:**
    `Ramesh Shetty avara 10 Classic Blue Cotton Shirts size M order dispatch aagide.`
  - **Hindi (Devanagari):**
    `रमेश शेट्टी का M साइज की 10 क्लासिक ब्लू कॉटन शर्ट का ऑर्डर डिस्पैच हो गया है।`
  - **Hinglish:**
    `Ramesh Shetty ka 10 Classic Blue Cotton Shirts size M order dispatch ho gaya hai.`

### Step-by-Step Execution
1. Open Ramesh Shetty's `CONFIRMED` order (`10 x SHRT-BLU-M`).
2. Trigger **Dispatch Order / Mark Dispatched**.
3. Inspect the order status, `SHRT-BLU-M` inventory row, `InventoryMovement` audit table, and Dashboard Today's Sales KPI.

### Expected Results
- Order status transitions from **`CONFIRMED`** to **`DISPATCHED`**.
- Physical stock (`stock_on_hand`) decreases by **`10`** (`17 -> 7`).
- Reservation (`reserved_quantity`) decreases by **`10`** (`12 -> 2`), releasing Ramesh Shetty's reservation while preserving Priya Nair's `2`-unit confirmed reservation.
- `available` remains **`5`** (`7 - 2 = 5`).
- An **`InventoryMovement`** audit record is logged for `SHRT-BLU-M` showing `DISPATCH` of `-10` units (and reservation release of `-10`).
- Dashboard Today's Dispatched Sales updates to include `INR 7,990.00` (combined with Seed Order 2's `INR 7,490.00` = `INR 15,480.00` pre-tax merchandise subtotal).

### Expected Stock Numbers (`SHRT-BLU-M`)

| Metric | Before Test 8 | After Test 8 | Delta |
| --- | ---: | ---: | ---: |
| `stock_on_hand` | 17 | 7 | -10 |
| `reserved_quantity` | 12 | 2 | -10 |
| `available` | 5 | 5 | 0 |
| `InventoryMovement` rows created | 1 (`RESERVE` from Test 7) | 2 (`+ DISPATCH -10`) | +1 |

---

## Final QA Sign-Off Checks

- [ ] Every product maintains `available == stock_on_hand - reserved_quantity >= 0`.
- [ ] Seed Order 1 (`Priya Nair`, `2 x SHRT-BLU-M`, `CONFIRMED`) remains intact with `2` units reserved on `SHRT-BLU-M`.
- [ ] All PDF downloads pass visual check (`#0F172A` navy header, crisp borders, `INR` formatting, estimate & stock-reservation disclaimer).
- [ ] Multilingual intake (English, Kannada/Kanglish, Hindi/Hinglish) parses product, size, quantity, and delivery expectations accurately across Tests 1–8.
