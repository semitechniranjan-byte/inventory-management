# StockPilot – Inventory & Sales Management

A web app for shops that sell **construction material (Iron, Cement) and furniture (Sofa, Bed, Table, Chair)**. Categories can be added, renamed and deleted from the app.

## Features

| Area | What it does |
|---|---|
| **Dashboard** | Sales today / this month / this year (revenue, profit, invoices, units), sales trend chart (daily · monthly · yearly), revenue by category, top sellers, stock value |
| **Re-order alerts** 🔔 | Warns **in advance** before an item runs out. Uses the last 30 days of sales speed + the supplier's delivery time to predict the run-out date, the "order-by" date and a suggested order quantity. Shows quantity already **on order**. Badge count in the menu. |
| **Purchase orders** 📋 | One click on the alerts page creates draft purchase orders, **one per supplier**. Edit qty/cost → *Mark as ordered* → **send to supplier on WhatsApp** or print → *Goods received* adds everything to stock automatically. |
| **Suppliers** | Supplier list with phone/WhatsApp, GSTIN, address, purchase value for the last 12 months. Each product can have a default supplier. |
| **Billing (New sale)** | Search or **scan a barcode** (USB barcode scanners work out of the box), qty/price, **bill discount**, Cash/UPI/Card/Credit, optional **serial / warranty numbers** per item. Stock is reduced automatically and can never go negative. |
| **GST invoice** | Shop name/address/GSTIN, HSN codes, GST % per item, CGST/SGST summary, discount, **UPI payment QR code** with the exact amount, printable, **"Send on WhatsApp"** to the customer. |
| **Warranty lookup** | Search sales by **serial number**, invoice no., customer name or phone. |
| **Customers** 👥 | Built automatically from bills: number of visits, total spent, first/last purchase, WhatsApp button. |
| **Products** | SKU, barcode, brand, HSN, GST rate, unit (pcs, bag, ton, kg…), cost & selling price, minimum stock, supplier delivery days, default supplier. Filter by category/status. **Export stock to Excel (CSV).** |
| **Categories** | Two levels: main category → sub-category (e.g. *Construction → Iron, Cement*; *Furniture → Sofa, Bed, Table, Chair*). |
| **Stock in** | Record stock received (qty, cost, supplier, bill no). Stock correction after a physical count. |
| **Reports** | Daily (30 days), monthly (12 months), yearly (5 years) + by category + top products. **Export** summary or every sold line (with GST, profit, serial no.) to Excel/CSV. |
| **Staff & users** 🔑 | Owner + any number of staff logins. Each bill records who made it. |
| **Shop settings** | Shop name, address, phone, GSTIN, UPI ID, invoice footer – no code change needed. |
| Mobile friendly | Works on phone, tablet and laptop browsers; tables show 10 rows per page with Next / Previous. |
| Add / Edit / Delete | Categories, products, stock entries, bills (customer & payment), suppliers, purchase orders and users can all be added, edited and deleted (with a confirmation). |
| Fast | Server region pinned to Singapore (`vercel.json`), cached menu data, instant loading skeletons. |

### Roles

| | Admin / Owner | Staff |
|---|---|---|
| New sale, view sales & invoices, customers | ✅ | ✅ |
| Stock in, view products & re-order alerts | ✅ | ✅ |
| Dashboard, reports, profit, exports | ✅ | ❌ |
| Add/edit products, categories, suppliers, purchase orders | ✅ | ❌ |
| Cancel a bill, correct stock, users, settings | ✅ | ❌ |

The **owner** login comes from the `ADMIN_EMAIL` / `ADMIN_PASSWORD` environment variables. Staff are created in **Staff & Users**.
Demo data includes the staff login `staff@shop.com` / `staff123`.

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

### 2. Tables + demo data – automatic
Nothing to run on your laptop. Every Vercel build runs `prisma migrate deploy` (creates/updates tables).
If `SEED_DEMO_DATA=true` **and the database has no products**, the build also loads the demo data.
It never touches a database that already has products.

Later you can reload fresh demo data any time from **Shop Settings → Demo data → Reset** (admin only, wipes everything).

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
| `SEED_DEMO_DATA` | `true` for the demo, `false` (or remove) for a real shop |

4. Click **Deploy**.
5. **Settings → Functions → Function Region** → pick the same region as Neon (Singapore = `sin1`), then **Deployments → ⋯ → Redeploy**.
6. Open the `https://<project>.vercel.app` URL and log in.

> Health check: `https://<your-app>/api/health` returns `{"ok":true}` when the DB is reachable.

### Updating an existing deployment
Vercel runs `prisma migrate deploy` on every build, so new tables/columns are added automatically when you push. Existing data is kept.

### Before the demo
- Click **Shop Settings → Reset to demo data** on the morning of the demo so "Sales today" and the charts show fresh numbers (the demo data is generated relative to the current date).
- Change the demo shop details (name, address, GSTIN, UPI ID) in **Shop Settings** – the seed fills in sample values.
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
- Next steps worth adding: automatic daily WhatsApp/email low-stock message (needs a paid WhatsApp Business API or email service), multiple shop branches, customer credit (udhaar) ledger, returns & exchanges, IGST for inter-state sales, e-invoicing.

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

### Udhaar, daily closing, photos and phone view
- **Udhaar (credit):** at billing choose "Part / Udhaar" and enter the amount received now; the rest stays as balance due. Receive later payments from the bill page. The **Udhaar (Dues)** page lists every customer who owes money, with a WhatsApp reminder.
- **Download PDF:** on any bill, "Download PDF" opens the print window; choose "Save as PDF".
- **Daily Closing:** sales, money received by Cash/UPI/Card, udhaar given and old udhaar collected for any day.
- **Product photos:** add a photo on the product form (resized in the browser); shown in the product list and while billing.
- **App-like on phones:** bottom tab bar, full-screen when added to the home screen (web app manifest and icons). No separate app is needed.

### Quotations, returns, units and supplier dues
- **Quotations:** Quotations → New quotation. Print / PDF / WhatsApp it; "Make bill" turns it into a bill (stock changes only then).
- **Sales return:** on a bill, "Return items". Stock goes back up; the value is taken off udhaar first and the rest is refunded (shown in Daily Closing). Reports are net of returns.
- **Bigger unit:** on a product set e.g. "ton = 20 bag". Billing and Stock In can then use either unit; stock is kept in the base unit.
- **Supplier dues:** Suppliers & Dues shows the balance to pay for each supplier (stock received at cost + old balance − payments), with a khata page and "Pay supplier". Stock In can record a payment too.

### Editing and everyday improvements
- **Edit bill** (owner): change items, quantities, rates or discount; stock is adjusted. Bills with returns must have the returns undone first.
- **Edit / copy quotation**, customer **GSTIN and address** on bills and quotations, and a **shop logo** (Shop Settings).
- **Dues:** receive one payment for all of a customer's bills; the oldest bill is cleared first.
- **Returns** can be entered in the bigger unit (e.g. ton). **Purchase orders** can add items in the bigger unit.
- **Sales list** filters by payment status (unpaid / partly / paid) and by who billed.
- **Update prices** (Products → Update prices): edit many prices at once, change a category by %, or import a CSV with SKU / Cost price / Selling price.
- **Daily closing:** cash drawer check (opening cash, counted cash, difference).
- **Dashboard:** customer dues and amount to pay suppliers. Phone billing keeps the total and save button at the bottom.


## Simplified redesign (light theme)

- **Dashboard** fits about one laptop screen: 6 key figures (today, month, stock value, customer outstanding, supplier payables, products), a compact revenue + gross-profit chart (daily / monthly / yearly), sales by category, low stock, recent sales and top sellers. All figures come from the database.
- **Categories** start as four: Cement, Steel & Rods (TMT Bars), Furniture, Miscellaneous. The owner can add, rename and deactivate categories; a category with products cannot be deleted.
- **Brands** are suggestions per category (searchable). Any brand name can be typed; a new name is added to that category's list. Brand is optional.
- **Add product** needs only: name, category, brand, unit, purchase price, selling price, initial stock, minimum stock alert. GST, code (auto-generated), supplier, bigger unit and photo are under "More options".
- **Reset data** (Shop Settings, owner only): download a backup, see exactly what will be deleted and kept, tick the backup box and type `RESET`. It clears transactions only – products, current stock, categories, brands, suppliers, customers, logins and settings stay. Setting all stock to zero is a separate step (type `ZERO`).
- Deploys never delete or reload data. Demo data is loaded only into a brand-new, empty database when `SEED_DEMO_DATA=true`.
