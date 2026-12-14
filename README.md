# StockPilot – Inventory & Sales Management

A web app for shops that sell **mobiles, tablets, laptops, accessories, construction material (iron, cement, sand, bricks) and furniture (sofa, bed, table, chair…)** – or anything else.

## Features

| Area | What it does |
|---|---|
| **Dashboard** | Sales today / this month / this year (revenue, profit, invoices, units), sales trend chart (daily · monthly · yearly), revenue by category, top sellers, stock value |
| **Re-order alerts** 🔔 | Warns **in advance** before an item runs out. Uses the last 30 days of sales speed + the supplier's delivery time to predict the run-out date, the "order-by" date and a suggested order quantity. Badge count in the menu. |
| **Products** | Add/edit/archive products with SKU, brand, unit (pcs, bag, ton, kg…), cost & selling price, minimum stock level, supplier delivery days. Filter by category, status, search. |
| **Categories** | Two levels: main category → sub-category (e.g. *Construction → Iron, Cement*; *Furniture → Sofa, Bed, Table, Chair*). Add/rename/delete. |
| **New sale (billing)** | Search products, add to bill, change qty/price, payment mode (Cash/UPI/Card/Credit). Stock is reduced automatically and can never go negative. Printable invoice. Cancelling a sale puts stock back. |
| **Stock in** | Record stock received from suppliers (qty, cost, supplier, bill no). Stock correction after a physical count. |
| **Reports** | Daily (30 days), monthly (12 months), yearly (5 years) tables + chart, by category, top products, **CSV export**. |
| **Login** | Single admin login (email + password from environment variables). |
| Mobile friendly | Works on phone, tablet and laptop browsers. |

### How the re-order alert works

```
avg daily sales  = units sold in last 30 days / 30
days left        = stock / avg daily sales
Out of stock     → stock = 0
Order now        → stock ≤ minimum level, OR days left ≤ supplier delivery days
Order soon       → days left ≤ delivery days + 7, OR stock ≤ 1.5 × minimum level
Suggested qty    = avg daily × (delivery days + 30) + minimum level − stock
```

## Tech stack (100 % free tier)

| Part | Technology | Free hosting |
|---|---|---|
| App (frontend + backend) | Next.js 15 (React 19, server actions), Tailwind CSS, Recharts | **Vercel** Hobby |
| Database | PostgreSQL via Prisma ORM | **Neon** Free (0.5 GB, no credit card) |

No credit card is needed for either. Neon's free database sleeps when idle and wakes in under a second – it is **not** suspended for non-payment like Render.

---

## Deploy for free (≈ 15 minutes)

### 1. Create the database on Neon
1. Go to <https://neon.tech> → sign up with GitHub (free, no card).
2. **Create project** → name `inventory`, region closest to you (e.g. *AWS Asia Pacific (Singapore)* for India).
3. On the dashboard click **Connect**. Copy two strings:
   - **Pooled connection** (host contains `-pooler`) → this is `DATABASE_URL`
   - Turn off "Connection pooling" and copy again → this is `DIRECT_URL`

### 2. Load the tables + demo data (from your laptop, once)
```bash
git clone https://github.com/semitechniranjan-byte/inventory-management.git
cd inventory-management
npm install
cp .env.example .env      # then paste your Neon URLs into .env
npx prisma migrate deploy # creates the tables
npm run db:seed           # OPTIONAL: demo data (34 products, 3 years of sales). Wipes existing data!
```

### 3. Deploy the app on Vercel
1. Go to <https://vercel.com> → sign up with GitHub (Hobby plan, free).
2. **Add New → Project** → import `inventory-management`.
3. Open **Environment Variables** and add:

| Name | Value |
|---|---|
| `DATABASE_URL` | Neon pooled URL |
| `DIRECT_URL` | Neon direct URL |
| `AUTH_SECRET` | any long random text (e.g. from `openssl rand -hex 32`) |
| `ADMIN_EMAIL` | login email for the client |
| `ADMIN_PASSWORD` | login password |
| `APP_TIMEZONE` | `Asia/Kolkata` |
| `NEXT_PUBLIC_CURRENCY` | `INR` |
| `NEXT_PUBLIC_LOCALE` | `en-IN` |
| `NEXT_PUBLIC_SHOP_NAME` | client's shop name |

4. Click **Deploy**. The build runs `prisma migrate deploy` automatically, so future schema changes apply themselves.
5. Open the `https://<project>.vercel.app` URL and log in.

> Health check: `https://<your-app>/api/health` returns `{"ok":true}` when the DB is reachable.

### Before the demo
- Run `npm run db:seed` the evening before so "Sales today" and the charts show fresh numbers (the demo data is generated relative to the current date).
- To start the client on a clean system: skip the seed, or truncate the tables in Neon's SQL editor.

---

## Run locally

```bash
npm install
cp .env.example .env        # point DATABASE_URL / DIRECT_URL at any Postgres
npx prisma migrate dev
npm run db:seed
npm run dev                 # http://localhost:3000
```

Useful scripts: `npm run db:studio` (browse the DB), `npm run build`, `npm run lint`.

## Moving to paid production later
- **Vercel Pro** (commercial use, team members) – no code change.
- **Neon Launch** plan (more storage, no auto-sleep, backups) – just keep the same URLs.
- Or move to any Postgres (AWS RDS, Supabase, DigitalOcean) by changing `DATABASE_URL` / `DIRECT_URL`.
- Next steps worth adding: multiple staff users & roles, GST on invoices, suppliers & purchase orders, barcode scanning, email/WhatsApp alerts for low stock, IMEI / serial-number tracking for phones and laptops.

## Project structure

```
app/
  (app)/            pages behind login: dashboard, products, sales, stock, alerts, reports, categories
  actions/          server actions (create sale, add stock, save product…)
  api/              health check + CSV export
  login/            login page
components/         UI pieces and charts
lib/                db client, auth, stock-alert logic, report queries, formatting
prisma/             schema, migrations, demo seed
middleware.ts       redirects to /login when not signed in
```
