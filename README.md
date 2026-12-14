# StockSync B2B — E-Commerce Supplier Procurement & Inventory Replenishment System

Operational B2B procurement and inventory replenishment platform built for **NovaGear E-Commerce** using **Next.js 16 (App Router)**, **TypeScript**, **Hybrid Tailwind CSS v4 + Global CSS (`globals.css`)**, and **Supabase (PostgreSQL)**.

---

## Architecture Highlights

- **Normalized 6-Table PostgreSQL Schema (`supabase/schema.sql`):** `users`, `suppliers`, `products`, `purchase_orders`, `po_items`, and `stock_movements` with strict `CHECK`, `UNIQUE`, and foreign-key constraints.
- **Atomic PostgreSQL RPCs:**
  - `create_purchase_order`: locks sequence generation per year, validates active supplier ownership of every item, computes line subtotals & PO total, and saves `Pending`.
  - `receive_purchase_order`: atomically sets `status = 'Received'`, sets `received_date = CURRENT_DATE`, increments `products.current_stock`, and inserts `SUPPLIER_IN` audit rows.
  - `log_ecommerce_stockout`: locks product row, blocks deductions exceeding `current_stock`, decrements inventory, and inserts `ECOMMERCE_OUT` audit rows.
  - `create_supplier_with_user`: atomically creates a supplier's login account (`role = 'supplier'`) and linked profile.
- **Role-Based Access Control (RBAC):** Custom `users` table (`bcryptjs` hashes) with HMAC-SHA256 signed HTTP-only cookies (`stocksync_session`), enforced by Next.js 16 `proxy.ts` and server-side DB re-validation in every page and API route.

---

## Setup & Database Restore

1. **Install dependencies** (inside `supplychain/`):
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env.local` and fill in your Supabase URL, keys, and a 32+ character `SESSION_SECRET`:
   ```bash
   cp .env.example .env.local
   ```
   - If using `SUPABASE_SERVICE_ROLE_KEY`, leave `APP_DB_SECRET` blank.
   - If using `SUPABASE_ANON_KEY` + `APP_DB_SECRET`, insert `app_db_secret` into `private.app_config`:
     ```sql
     INSERT INTO private.app_config (config_key, config_value)
     VALUES ('app_db_secret', '<your-APP_DB_SECRET>')
     ON CONFLICT (config_key) DO UPDATE SET config_value = EXCLUDED.config_value;
     ```

3. **Apply schema and seed data** (in Supabase SQL Editor or via `psql`):
   - Run `supabase/schema.sql`
   - Run `supabase/seed.sql`

4. **Run development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000/login](http://localhost:3000/login).

---

## Demo Account Credentials

> Demo credentials are kept out of the UI so screenshots remain production-clean.

| Role | Organization | Email | Password |
| :--- | :--- | :--- | :--- |
| **Admin** | NovaGear E-Commerce | `admin@novagear.ph` | `Admin@2026!` |
| **Supplier** | Apex Tech Wholesale | `orders@apextech.ph` | `Supplier@2026!` |
| **Supplier** | Metro Cable & Power Corp. | `fulfillment@metrocable.ph` | `Supplier@2026!` |
| **Supplier** | PrimeCase Distributors | `dispatch@primecase.ph` | `Supplier@2026!` |

---

## 8-Step Verification Walkthrough

1. **Authentication & RBAC Enforcement:** Visit `/login`, verify zero credentials are displayed in the UI, test an invalid login to confirm inline error feedback, then sign in as `admin@novagear.ph`. Attempt to visit `/supplier/dashboard` directly and confirm automatic redirection back to `/admin/dashboard`.
2. **Live Dashboard & Reliability KPIs:** On `/admin/dashboard`, verify all 5 KPIs (`Low-Stock SKUs`, `Pending POs`, `In-Transit`, `Total Procurement Spend`, `Supplier On-Time Rate`), the Low-Stock Action Queue (3 pre-seeded alerts: `NG-PWR-101`, `NG-PWR-102`, `NG-CAS-301`), and the Supplier Reliability Table (75.0% overall on-time rate across 4 received POs).
3. **E-Commerce Stock-Out Trigger:** Open `/admin/inventory`, click **Log E-Commerce Order (Stock-Out)**, select `NG-CBL-201` (currently `12` units, `2` above `reorder_level = 10`), enter quantity `2` and reference `ORD-2026-201`. Confirm stock drops to `10` and the status flips immediately to `Low Stock`. Try deducting more than available stock to confirm inline validation blocks it.
4. **1-Click Reorder & PO Creation:** Return to `/admin/dashboard`, click **Reorder** on a low-stock SKU, verify `/admin/purchase-orders/new?productId=...` pre-fills the supplier and line item, adjust quantity/unit cost if desired, and submit to create a new `Pending` PO (`PO-2026-0009`).
5. **Supplier Portal Scoping & Dispatch:** Sign out and sign in as `orders@apextech.ph`. Confirm `/admin/dashboard` and other suppliers' POs (e.g., `/supplier/orders/5`) are inaccessible. Open the `Accepted` PO (`PO-2026-0006`) and submit **Mark as Shipped** with an invoice reference (e.g., `INV-APX-9010`). Also test accepting or declining a `Pending` PO with `dispatch@primecase.ph` (`PO-2026-0007`).
6. **Atomic PO Receiving:** Sign back in as Admin, open the `Shipped` PO (`PO-2026-0005` or `PO-2026-0006`), click **Mark as Received**, and verify status locks to `Received`, `received_date` is set to today, product `current_stock` increments, and matching `SUPPLIER_IN` rows appear in the ledger.
7. **Reports & Printable POs:** Visit `/admin/reports` and verify all 3 tabs (**Procurement Summary Report** with date/status filters, **Stock Movement Ledger**, **Supplier Performance Report**). Open any PO detail and click **Print PO** to verify sidebar and buttons hide under `@media print`.
8. **Integrity & Deletion Guards:** In `/admin/inventory` and `/admin/suppliers`, attempt to delete a product linked to a PO item (`NG-PWR-101`) or a supplier with linked records; verify deletion is cleanly blocked with an inline conflict alert.
