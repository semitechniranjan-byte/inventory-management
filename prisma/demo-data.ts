/* Demo data: categories, products, suppliers, users, ~3 years of sales and restocks.
 * WARNING: seedDemo() wipes all existing data. */
import type { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { priceLines, type CartItem } from "../lib/billing";

// deterministic random so every seed looks the same
let s = 42;
const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const between = (a: number, b: number) => Math.floor(a + rnd() * (b - a + 1));

type P = [name: string, brand: string, unit: string, cost: number, sell: number, perDay: number, lead: number];

const CATALOG: Record<string, Record<string, P[]>> = {
  Construction: {
    Iron: [
      ["TMT Bar Fe550D 8mm", "Tata Tiscon", "ton", 56500, 63000, 0.35, 5],
      ["TMT Bar Fe550D 10mm", "Tata Tiscon", "ton", 56000, 62500, 0.45, 5],
      ["TMT Bar Fe550D 12mm", "Tata Tiscon", "ton", 55800, 62000, 0.55, 5],
      ["TMT Bar Fe500D 16mm", "JSW Neosteel", "ton", 54500, 60500, 0.3, 6],
      ["TMT Bar Fe500D 20mm", "JSW Neosteel", "ton", 54200, 60000, 0.15, 7],
      ["Binding Wire 18G", "Generic", "kg", 70, 95, 14, 4],
      ["MS Angle 40x40x5mm", "SAIL", "kg", 62, 78, 18, 6],
    ],
    Cement: [
      ["OPC 53 Grade Cement 50kg", "UltraTech", "bag", 365, 415, 48, 3],
      ["PPC Cement 50kg", "UltraTech", "bag", 340, 390, 40, 3],
      ["PPC Cement 50kg", "ACC", "bag", 335, 385, 30, 3],
      ["Ambuja Plus Cement 50kg", "Ambuja", "bag", 350, 400, 26, 3],
      ["PSC Cement 50kg", "Dalmia", "bag", 320, 365, 15, 4],
      ["White Cement 5kg", "Birla White", "bag", 190, 245, 3, 5],
    ],
  },
  Furniture: {
    Sofa: [
      ["3-Seater Fabric Sofa", "Urban Ladder", "pcs", 17500, 24999, 0.25, 14],
      ["L-Shape Sectional Sofa", "Wakefit", "pcs", 28000, 38999, 0.12, 14],
      ["2-Seater Recliner Sofa", "Durian", "pcs", 32000, 44999, 0.06, 21],
      ["Sofa Cum Bed", "Sleepyhead", "pcs", 14500, 19999, 0.15, 10],
    ],
    Bed: [
      ["Queen Bed with Storage", "Wakefit", "pcs", 15500, 21999, 0.22, 12],
      ["King Hydraulic Storage Bed", "Durian", "pcs", 26000, 35999, 0.1, 15],
      ["Single Bed Engineered Wood", "Nilkamal", "pcs", 6500, 9499, 0.3, 10],
      ["Sheesham Wood Double Bed", "Local Craft", "pcs", 21000, 29999, 0.08, 20],
    ],
    Table: [
      ["Dining Table 6-Seater", "HomeTown", "pcs", 16000, 22999, 0.12, 14],
      ["Dining Table 4-Seater", "Nilkamal", "pcs", 9500, 13999, 0.18, 10],
      ["Study Table", "Nilkamal", "pcs", 3200, 4999, 0.5, 7],
      ["Coffee Table", "Urban Ladder", "pcs", 4200, 6499, 0.25, 7],
    ],
    Chair: [
      ["Plastic Chair (Armless)", "Supreme", "pcs", 420, 650, 7, 5],
      ["Plastic Chair (With Arms)", "Nilkamal", "pcs", 560, 850, 4, 5],
      ["Ergonomic Office Chair", "Green Soul", "pcs", 6200, 8999, 0.6, 7],
      ["Wooden Dining Chair", "Local Craft", "pcs", 2100, 3299, 0.9, 10],
    ],
  },
};


/** Starting categories and brand suggestions (same as the database migration). */
const DEFAULT_BRANDS: Record<string, string[]> = {
  Cement: ["UltraTech", "ACC", "Ambuja", "Shree Cement", "Dalmia", "JK Cement", "Other"],
  "Steel & Rods (TMT Bars)": ["Tata Tiscon", "JSW Neosteel", "SAIL", "Jindal Panther", "Kamdhenu", "Other"],
  Furniture: ["Godrej Interio", "Nilkamal", "Durian", "Wakefit", "Local / Handmade", "Other"],
  Miscellaneous: [],
};

// GST % and HSN code per sub-category
const TAX: Record<string, [number, string]> = {
  Iron: [18, "7214"], Cement: [28, "2523"], Sofa: [18, "9401"], Bed: [18, "9403"], Table: [18, "9403"], Chair: [18, "9401"],
};

const SUPPLIERS = [
  { name: "Sri Balaji Steel Traders", phone: "9876500001", gstin: "29AADFS9012C1Z3", address: "Peenya Industrial Area, Bengaluru", for: ["Iron"] },
  { name: "Om Cement Distributors", phone: "9876500002", gstin: "29AAACO1234A1Z1", address: "Yeshwanthpur, Bengaluru", for: ["Cement"] },
  { name: "Om Sai Furniture Works", phone: "9876500003", gstin: "29AAGFO3456D1Z4", address: "Mysore Road, Bengaluru", for: ["Sofa", "Bed"] },
  { name: "Royal Wood Crafts", phone: "9876500004", gstin: null, address: "Hosur Road, Bengaluru", for: ["Table", "Chair"] },
];
const STAFF = ["Owner", "Ravi Kumar", "Meena S"];

/** Bump when the demo data changes; deploys with SEED_DEMO_DATA=true then reload it. */
export const DEMO_VERSION = "small-3";

export async function seedDemo(prisma: PrismaClient, log: (m: string) => void = console.log) {
  s = 42; // same demo data every time
  log("Clearing data...");
  await prisma.$executeRawUnsafe(
    'TRUNCATE "Brand", "Customer", "CashClose", "SupplierPayment", "SaleReturnItem", "SaleReturn", "QuotationItem", "Quotation", "Payment", "SaleItem", "Sale", "StockEntry", "PurchaseOrderItem", "PurchaseOrder", "Product", "Supplier", "Category", "User", "Setting" RESTART IDENTITY CASCADE',
  );

  log("Creating settings, users & suppliers...");
  const settings: Record<string, string> = {
    demoVersion: DEMO_VERSION,
    shopName: process.env.NEXT_PUBLIC_SHOP_NAME || "StockPilot Building & Furniture",
    address: "12, MG Road, Bengaluru, Karnataka 560001",
    phone: "+91 98765 43210",
    email: "store@example.com",
    gstin: "29ABCDE1234F1Z5",
    upiId: "demostore@upi",
    invoiceFooter: "Thank you for shopping with us!\nGoods once sold will not be taken back. Warranty as per manufacturer.",
  };
  for (const [key, value] of Object.entries(settings)) await prisma.setting.create({ data: { key, value } });
  await prisma.user.create({ data: { name: "Ravi Kumar", email: "staff@shop.com", role: "STAFF", passwordHash: await bcrypt.hash("staff123", 10) } });
  await prisma.user.create({ data: { name: "Meena S", email: "meena@shop.com", role: "STAFF", passwordHash: await bcrypt.hash("meena123", 10) } });
  const supplierIdFor = new Map<string, number>();
  for (const { for: cats, ...sup } of SUPPLIERS) {
    const created = await prisma.supplier.create({ data: sup });
    for (const c of cats) supplierIdFor.set(c, created.id);
  }

  type Prod = { id: number; cost: number; sell: number; perDay: number; gst: number; serial: boolean; supplier: string; supplierId: number | null };
  const prods: Prod[] = [];
  let skuN = 1000;

  log("Creating categories & products...");
  // Four flat starting categories, each with a short brand list.
  const catId = new Map<string, number>();
  for (const [name, brands] of Object.entries(DEFAULT_BRANDS)) {
    const c = await prisma.category.create({ data: { name } });
    catId.set(name, c.id);
    if (brands.length) await prisma.brand.createMany({ data: brands.map((b) => ({ name: b, categoryId: c.id })) });
  }
  for (const [main, subs] of Object.entries(CATALOG)) {
    // Keep the demo small: 3 items per construction type, 2 per furniture type (14 products).
    const perSub = main === "Construction" ? 3 : 2;
    for (const [sub, items] of Object.entries(subs)) {
      const cat = { id: catId.get(sub === "Iron" ? "Steel & Rods (TMT Bars)" : sub === "Cement" ? "Cement" : "Furniture")! };
      for (const [name, brand, unit, cost, sell, perDay, lead] of items.slice(0, perSub)) {
        const [gst, hsn] = TAX[sub] ?? [18, null];
        const supplierId = supplierIdFor.get(sub) ?? supplierIdFor.get(main) ?? null;
        const p = await prisma.product.create({
          data: {
            name,
            brand,
            unit,
            sku: `${main.slice(0, 3).toUpperCase()}-${++skuN}`,
            categoryId: cat.id,
            costPrice: cost,
            sellPrice: sell,
            leadTimeDays: lead,
            reorderLevel: Math.max(2, Math.ceil(perDay * 4)),
            stock: 0,
            gstRate: gst,
            hsn,
            barcode: `890${String(1000000000 + skuN * 7919).slice(-10)}`,
            supplierId,
            // cement is also sold / received by the ton (20 bags of 50 kg)
            ...(sub === "Cement" && unit === "bag" && /50kg/.test(name) ? { altUnit: "ton", altFactor: 20 } : {}),
          },
        });
        const supplier = SUPPLIERS.find((x) => x.for.includes(sub) || x.for.includes(main))!.name;
        prods.push({ id: p.id, cost, sell, perDay, gst, serial: false, supplier, supplierId });
      }
    }
  }

  log("Generating sales history...");
  const names = ["Ravi Constructions", "Priya Builders", "Amit Kumar", "Sneha Interiors", "Rahul Contractor", "Anjali Homes", "Vikram Reddy", "Pooja Sharma", "Suresh Infra", "Kavya Developers", null, null];
  const modes = ["Cash", "UPI", "UPI", "Card"];
  const now = new Date();
  let inv = 0;
  const phones: Record<string, string> = Object.fromEntries(names.filter(Boolean).map((n, i) => [n, `98450${String(i + 1).padStart(5, "0")}`]));
  type SaleRow = { invoiceNo: string; customerName: string | null; customerPhone: string | null; paymentMode: string; subtotal: number; discount: number; taxTotal: number; total: number; paid?: number; createdBy: string; createdAt: Date };
  type ItemRow = { inv: string; productId: number; quantity: number; unitPrice: number; unitCost: number; lineTotal: number; gstRate: number; taxAmount: number; serials: string | null };
  const salesBatch: SaleRow[] = [];
  const itemsBatch: ItemRow[] = [];
  const r2 = (n: number) => Math.round(n * 100) / 100;

  // 15 bills over the last month (3 of them today) so every page has a short, readable list.
  const BILL_DAYS = [0, 0, 0, 1, 2, 3, 5, 7, 9, 12, 15, 18, 22, 26, 29];
  for (const d of BILL_DAYS.slice().reverse()) {
    const day = new Date(now.getTime() - d * 86400000);
    const n = between(1, 2);
    const chunk: { p: Prod; q: number }[] = [];
    for (let k = 0; k < n; k++) {
      const p = pick(prods.filter((x) => !chunk.some((c) => c.p.id === x.id)));
      chunk.push({ p, q: Math.max(1, Math.round(p.perDay * between(1, 3))) });
    }
    {
      const invoiceNo = `INV-${String(++inv).padStart(6, "0")}`;
      const t = new Date(day);
      t.setUTCHours(between(4, 14), between(0, 59), 0, 0); // 9:30–20:30 IST
      if (t > now) t.setTime(now.getTime() - between(1, 3600) * 1000);
      let total = 0;
      let tax = 0;
      for (const { p, q } of chunk) {
        const price = Math.round(p.sell * (1 - pick([0, 0, 0, 0.02, 0.05])));
        const line = price * q;
        const taxAmount = r2(line - line / (1 + p.gst / 100));
        total += line;
        tax += taxAmount;
        itemsBatch.push({ inv: invoiceNo, productId: p.id, quantity: q, unitPrice: price, unitCost: p.cost, lineTotal: line, gstRate: p.gst, taxAmount, serials: null });
      }
      const customerName = pick(names);
      salesBatch.push({
        invoiceNo, customerName, customerPhone: customerName ? phones[customerName] : null, paymentMode: pick(modes),
        subtotal: total, discount: 0, taxTotal: r2(tax), total, createdBy: pick(STAFF), createdAt: t,
      });
    }
  }

  // Most bills paid in full; a few with udhaar (balance due) for the demo.
  const PART: Record<number, number> = { 2: 0, 6: 0.4, 9: 0.6, 12: 0.5 }; // index from newest -> share paid at billing
  const newestFirst = [...salesBatch].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const paidAtBilling = new Map<string, number>();
  newestFirst.forEach((sb, i) => paidAtBilling.set(sb.invoiceNo, i in PART ? Math.round(sb.total * PART[i]) : sb.total));
  for (const sb of salesBatch) {
    const paid = paidAtBilling.get(sb.invoiceNo)!;
    Object.assign(sb, { paid, paymentMode: paid === 0 ? "Credit" : sb.paymentMode });
    if (paid < sb.total && !sb.customerName) Object.assign(sb, { customerName: "Ravi Constructions", customerPhone: phones["Ravi Constructions"] });
  }
  log(`Inserting ${salesBatch.length} sales / ${itemsBatch.length} items...`);
  for (let i = 0; i < salesBatch.length; i += 2000) {
    await prisma.sale.createMany({ data: salesBatch.slice(i, i + 2000) });
  }
  const ids = new Map((await prisma.sale.findMany({ select: { id: true, invoiceNo: true } })).map((x) => [x.invoiceNo, x.id]));
  const items = itemsBatch.map(({ inv, ...rest }) => ({ ...rest, saleId: ids.get(inv)! }));
  for (let i = 0; i < items.length; i += 5000) {
    await prisma.saleItem.createMany({ data: items.slice(i, i + 5000) });
  }
  // payment records: what was paid at billing, plus one old udhaar paid back today
  const pays = salesBatch
    .filter((sb) => paidAtBilling.get(sb.invoiceNo)! > 0)
    .map((sb) => ({ saleId: ids.get(sb.invoiceNo)!, amount: paidAtBilling.get(sb.invoiceNo)!, mode: sb.paymentMode, createdBy: sb.createdBy, note: "At billing", createdAt: sb.createdAt }));
  await prisma.payment.createMany({ data: pays });
  const back = newestFirst[9];
  const backAmt = Math.round(back.total * 0.2);
  await prisma.payment.create({ data: { saleId: ids.get(back.invoiceNo)!, amount: backAmt, mode: "UPI", createdBy: "Owner", note: "Part payment", createdAt: new Date(now.getTime() - 2 * 3600000) } });
  await prisma.sale.update({ where: { id: ids.get(back.invoiceNo)! }, data: { paid: { increment: backAmt } } });

  log("Setting current stock & restock history...");
  // Mix of healthy, low and out-of-stock items so alerts are visible in the demo.
  const daysOfCover = [0, 2, 4, 6, 9, 12, 20, 35, 45, 60, 75, 90];
  for (const [i, p] of prods.entries()) {
    const cover = daysOfCover[i % daysOfCover.length];
    const stock = Math.max(0, Math.round(p.perDay * cover)) + (cover > 0 && p.perDay < 0.5 ? 1 : 0);
    await prisma.product.update({ where: { id: p.id }, data: { stock } });
    const entries = [{
      productId: p.id,
      quantity: Math.max(1, Math.round(p.perDay * between(25, 40))),
      unitCost: p.cost,
      supplier: p.supplier,
      supplierId: p.supplierId,
      createdAt: new Date(now.getTime() - between(1, 40) * 86400000),
    }];
    await prisma.stockEntry.createMany({ data: entries });
  }
  log("Creating purchase orders...");
  // a received order last month and an open order for two items that are running low
  const received = prods.slice(0, 3);
  await prisma.purchaseOrder.create({
    data: {
      poNo: "PO-DEMO-0001", supplierId: 1, status: "RECEIVED", note: "Monthly TMT restock",
      createdAt: new Date(now.getTime() - 25 * 86400000), orderedAt: new Date(now.getTime() - 24 * 86400000), receivedAt: new Date(now.getTime() - 20 * 86400000),
      items: { create: received.map((p) => ({ productId: p.id, quantity: Math.max(2, Math.round(p.perDay * 20)), unitCost: p.cost })) },
    },
  });
  const furniture = await prisma.product.findMany({ where: { supplierId: 3, stock: { lte: 3 } }, take: 2 });
  if (furniture.length) {
    await prisma.purchaseOrder.create({
      data: {
        poNo: "PO-DEMO-0002", supplierId: 3, status: "ORDERED", note: "Urgent – showroom running low",
        createdAt: new Date(now.getTime() - 2 * 86400000), orderedAt: new Date(now.getTime() - 2 * 86400000),
        items: { create: furniture.map((p) => ({ productId: p.id, quantity: 5, unitCost: p.costPrice })) },
      },
    });
  }
  log("Supplier payments, quotations & a return...");
  // Pay most of what each supplier delivered, leaving a balance to show on the Suppliers page.
  const bought = await prisma.$queryRaw<{ supplierId: number; amount: number }[]>`
    SELECT "supplierId", SUM(quantity * "unitCost")::float AS amount FROM "StockEntry" WHERE "supplierId" IS NOT NULL GROUP BY "supplierId"`;
  for (const [i, b] of bought.entries()) {
    const share = [0.6, 1, 0.75, 0.5][i % 4];
    const amount = Math.round((b.amount * share) / 1000) * 1000;
    if (amount > 0) {
      await prisma.supplierPayment.create({ data: { supplierId: b.supplierId, amount, mode: i % 2 ? "UPI" : "Bank", note: "Against bills", createdBy: "Owner", createdAt: new Date(now.getTime() - between(2, 15) * 86400000) } });
    }
  }
  await prisma.supplier.update({ where: { id: 2 }, data: { openingBalance: 25000 } });

  const all = await prisma.product.findMany();
  const byName = (re: RegExp) => all.find((p) => re.test(p.name))!;
  const mkQuote = async (n: number, customerName: string, customerPhone: string, days: number, status: string, items: CartItem[], discount = 0, note: string | null = null) => {
    const bill = priceLines(all, items, discount);
    await prisma.quotation.create({
      data: {
        quoteNo: `QT-${String(n).padStart(6, "0")}`, customerName, customerPhone, status, note, createdBy: "Owner",
        subtotal: bill.gross, discount: bill.discount, taxTotal: bill.taxTotal, total: bill.total, validDays: 15,
        createdAt: new Date(now.getTime() - days * 86400000),
        items: { create: bill.lines.map((l) => ({ productId: l.productId, quantity: l.quantity, unitPrice: l.unitPrice, lineTotal: l.lineTotal, gstRate: l.gstRate, taxAmount: l.taxAmount, unitQty: l.unitQty, unitLabel: l.unitLabel })) },
      },
    });
  };
  const opc = byName(/^OPC 53/), tmt = byName(/12mm/), sofa = byName(/3-Seater/), bed = all.find((p) => p.unit === "pcs" && /Bed/i.test(p.name) && !/Sofa/i.test(p.name)) ?? sofa;
  await mkQuote(1, "Sharma Constructions", "9845000011", 1, "OPEN", [{ productId: opc.id, quantity: 5, unitPrice: Number(opc.sellPrice) * 20 - 200, alt: true }, { productId: tmt.id, quantity: 2, unitPrice: Number(tmt.sellPrice) }], 1000, "Delivery to site included. Rates valid for 15 days.");
  await mkQuote(2, "Kavya Interiors", "9845000012", 3, "OPEN", [{ productId: sofa.id, quantity: 2, unitPrice: Number(sofa.sellPrice) }, { productId: bed.id, quantity: 1, unitPrice: Number(bed.sellPrice) }], 2000);
  await mkQuote(3, "Rahul Verma", "9845000013", 20, "CANCELLED", [{ productId: bed.id, quantity: 1, unitPrice: Number(bed.sellPrice) }]);

  // One bill with a returned item (paid in full, so the customer got a cash refund).
  const retSale = await prisma.sale.findFirst({ where: { paymentMode: { not: "Credit" }, items: { some: { quantity: { gte: 2 } } }, createdAt: { lt: new Date(now.getTime() - 86400000) } }, orderBy: { createdAt: "desc" }, include: { items: true } });
  const it = retSale?.items.find((x) => x.quantity >= 2);
  if (retSale && it && Number(retSale.paid) >= Number(retSale.total)) {
    const value = Math.round((Number(it.lineTotal) / it.quantity) * 100) / 100;
    const at = new Date(retSale.createdAt.getTime() + 86400000);
    await prisma.saleReturn.create({ data: { returnNo: "RET-000001", saleId: retSale.id, amount: value, refund: value, refundMode: "Cash", note: "Damaged in transport", createdBy: "Owner", createdAt: at, items: { create: { saleItemId: it.id, quantity: 1, amount: value } } } });
    await prisma.saleItem.update({ where: { id: it.id }, data: { returnedQty: 1, returnedAmount: value } });
    await prisma.product.update({ where: { id: it.productId }, data: { stock: { increment: 1 } } });
    await prisma.sale.update({ where: { id: retSale.id }, data: { returned: value, paid: { decrement: value } } });
    await prisma.payment.create({ data: { saleId: retSale.id, amount: -value, mode: "Cash", note: "Refund RET-000001", createdBy: "Owner", createdAt: at } });
  }
  log("Done. Logins: owner from .env (ADMIN_EMAIL/ADMIN_PASSWORD), staff@shop.com / staff123");
}

