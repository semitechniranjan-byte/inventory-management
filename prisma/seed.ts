/* Demo data: categories, products, ~3 years of sales and restocks.
 * Run: npm run db:seed   (WARNING: wipes existing data) */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// deterministic random so every seed looks the same
let s = 42;
const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const between = (a: number, b: number) => Math.floor(a + rnd() * (b - a + 1));

type P = [name: string, brand: string, unit: string, cost: number, sell: number, perDay: number, lead: number];

const CATALOG: Record<string, Record<string, P[]>> = {
  Mobiles: {
    Smartphones: [
      ["Galaxy A15 5G 8/128", "Samsung", "pcs", 15200, 17999, 2.2, 5],
      ["Galaxy S24 FE 8/256", "Samsung", "pcs", 49500, 56999, 0.5, 7],
      ["iPhone 15 128GB", "Apple", "pcs", 61000, 69900, 0.7, 10],
      ["Redmi Note 13 Pro", "Xiaomi", "pcs", 21500, 24999, 1.8, 5],
      ["Nord CE4 Lite", "OnePlus", "pcs", 17200, 19999, 1.2, 6],
      ["Vivo T3x 5G", "Vivo", "pcs", 11800, 13499, 1.5, 5],
    ],
    "Feature Phones": [
      ["Nokia 105", "Nokia", "pcs", 980, 1299, 1.6, 4],
      ["Jio Bharat V2", "Jio", "pcs", 760, 999, 1.0, 4],
    ],
  },
  Tablets: {
    "Android Tablets": [
      ["Galaxy Tab A9+ Wi-Fi", "Samsung", "pcs", 15500, 18999, 0.5, 7],
      ["Redmi Pad SE", "Xiaomi", "pcs", 11200, 13999, 0.6, 6],
    ],
    iPad: [["iPad 10th Gen 64GB", "Apple", "pcs", 30500, 34900, 0.3, 10]],
  },
  Laptops: {
    "Windows Laptops": [
      ["IdeaPad Slim 3 i5", "Lenovo", "pcs", 47000, 54990, 0.6, 8],
      ["Vivobook 15 Ryzen 5", "ASUS", "pcs", 39500, 45990, 0.5, 8],
      ["Pavilion 14 i5", "HP", "pcs", 52000, 59990, 0.35, 8],
    ],
    MacBook: [["MacBook Air M2 13\"", "Apple", "pcs", 82000, 92900, 0.2, 12]],
  },
  Accessories: {
    Chargers: [["25W USB-C Charger", "Samsung", "pcs", 900, 1499, 3.5, 3]],
    Earphones: [["Airdopes 141", "boAt", "pcs", 850, 1299, 3.0, 3]],
    "Covers & Guards": [["Tempered Glass (universal)", "Generic", "pcs", 40, 199, 8, 2]],
  },
  Construction: {
    Iron: [
      ["TMT Bar Fe550 12mm", "TATA Tiscon", "ton", 58000, 64500, 0.4, 6],
      ["TMT Bar Fe500 8mm", "JSW Neosteel", "ton", 56000, 62000, 0.3, 6],
      ["Binding Wire 18G", "Generic", "kg", 70, 95, 12, 4],
    ],
    Cement: [
      ["OPC 53 Grade Cement", "UltraTech", "bag", 360, 410, 45, 3],
      ["PPC Cement", "ACC", "bag", 330, 380, 38, 3],
      ["White Cement 1kg", "Birla White", "bag", 42, 60, 6, 4],
    ],
    "Sand & Bricks": [
      ["Red Clay Bricks", "Local Kiln", "1000 pcs", 6500, 8000, 0.8, 5],
      ["River Sand", "Local", "ton", 1400, 1900, 3, 2],
    ],
  },
  Furniture: {
    Sofa: [
      ["3-Seater Fabric Sofa", "Urban Ladder", "pcs", 17500, 24999, 0.2, 14],
      ["L-Shape Sofa", "Wakefit", "pcs", 28000, 38999, 0.1, 14],
    ],
    Bed: [
      ["Queen Bed with Storage", "Wakefit", "pcs", 15500, 21999, 0.2, 12],
      ["Single Bed Engineered Wood", "Nilkamal", "pcs", 6500, 9499, 0.25, 10],
    ],
    Table: [
      ["Dining Table 6-Seater", "HomeTown", "pcs", 16000, 22999, 0.12, 14],
      ["Study Table", "Nilkamal", "pcs", 3200, 4999, 0.5, 7],
    ],
    Chair: [
      ["Plastic Chair (Armless)", "Supreme", "pcs", 420, 650, 6, 5],
      ["Ergonomic Office Chair", "Green Soul", "pcs", 6200, 8999, 0.6, 7],
    ],
  },
};

const DAYS = 3 * 365;

async function main() {
  console.log("Clearing data...");
  await prisma.$executeRawUnsafe(
    'TRUNCATE "SaleItem", "Sale", "StockEntry", "Product", "Category" RESTART IDENTITY CASCADE',
  );

  type Prod = { id: number; cost: number; sell: number; perDay: number };
  const prods: Prod[] = [];
  let skuN = 1000;

  console.log("Creating categories & products...");
  for (const [main, subs] of Object.entries(CATALOG)) {
    const parent = await prisma.category.create({ data: { name: main } });
    for (const [sub, items] of Object.entries(subs)) {
      const cat = await prisma.category.create({ data: { name: sub, parentId: parent.id } });
      for (const [name, brand, unit, cost, sell, perDay, lead] of items) {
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
          },
        });
        prods.push({ id: p.id, cost, sell, perDay });
      }
    }
  }

  console.log("Generating sales history...");
  const names = ["Ravi", "Priya", "Amit", "Sneha", "Rahul", "Anjali", "Vikram", "Pooja", "Suresh", "Kavya", null, null];
  const modes = ["Cash", "UPI", "UPI", "Card"];
  const now = new Date();
  let inv = 0;
  const salesBatch: { invoiceNo: string; customerName: string | null; paymentMode: string; total: number; createdAt: Date }[] = [];
  const itemsBatch: { inv: string; productId: number; quantity: number; unitPrice: number; unitCost: number; lineTotal: number }[] = [];

  for (let d = DAYS; d >= 0; d--) {
    const day = new Date(now.getTime() - d * 86400000);
    const growth = 0.55 + 0.45 * (1 - d / DAYS); // business grows over time
    const season = 1 + 0.2 * Math.sin((day.getMonth() / 12) * 2 * Math.PI + 1.5); // festive bump
    const weekend = day.getDay() === 0 ? 0.6 : day.getDay() === 6 ? 1.25 : 1;
    const factor = growth * season * weekend;
    // each product sells ~perDay units on average, grouped into invoices
    const lines: { p: Prod; q: number }[] = [];
    for (const p of prods) {
      const expected = p.perDay * factor;
      let q = 0;
      if (expected >= 1) q = Math.round(expected * (0.5 + rnd()));
      else if (rnd() < expected) q = 1;
      if (q > 0) lines.push({ p, q });
    }
    // split lines into invoices of 1-3 lines
    while (lines.length) {
      const n = Math.min(lines.length, between(1, 3));
      const chunk = lines.splice(Math.floor(rnd() * lines.length), 1).concat(lines.splice(0, n - 1));
      const invoiceNo = `INV-${String(++inv).padStart(6, "0")}`;
      const t = new Date(day);
      t.setUTCHours(between(4, 14), between(0, 59), 0, 0); // 9:30–20:30 IST
      if (t > now) t.setTime(now.getTime() - between(1, 3600) * 1000);
      let total = 0;
      for (const { p, q } of chunk) {
        const price = Math.round(p.sell * (1 - pick([0, 0, 0, 0.02, 0.05])));
        total += price * q;
        itemsBatch.push({ inv: invoiceNo, productId: p.id, quantity: q, unitPrice: price, unitCost: p.cost, lineTotal: price * q });
      }
      salesBatch.push({ invoiceNo, customerName: pick(names), paymentMode: pick(modes), total, createdAt: t });
    }
  }

  console.log(`Inserting ${salesBatch.length} sales / ${itemsBatch.length} items...`);
  for (let i = 0; i < salesBatch.length; i += 2000) {
    await prisma.sale.createMany({ data: salesBatch.slice(i, i + 2000) });
  }
  const ids = new Map((await prisma.sale.findMany({ select: { id: true, invoiceNo: true } })).map((x) => [x.invoiceNo, x.id]));
  const items = itemsBatch.map(({ inv, ...rest }) => ({ ...rest, saleId: ids.get(inv)! }));
  for (let i = 0; i < items.length; i += 5000) {
    await prisma.saleItem.createMany({ data: items.slice(i, i + 5000) });
  }

  console.log("Setting current stock & restock history...");
  // Mix of healthy, low and out-of-stock items so alerts are visible in the demo.
  const daysOfCover = [0, 2, 4, 6, 9, 12, 20, 35, 45, 60, 75, 90];
  const suppliers = ["Metro Distributors", "Sri Balaji Traders", "Om Sai Enterprises", "City Wholesale"];
  for (const [i, p] of prods.entries()) {
    const cover = daysOfCover[i % daysOfCover.length];
    const stock = Math.max(0, Math.round(p.perDay * cover)) + (cover > 0 && p.perDay < 0.5 ? 1 : 0);
    await prisma.product.update({ where: { id: p.id }, data: { stock } });
    const entries = [];
    for (let d = DAYS; d > 0; d -= between(20, 45)) {
      entries.push({
        productId: p.id,
        quantity: Math.max(1, Math.round(p.perDay * between(25, 40))),
        unitCost: p.cost,
        supplier: pick(suppliers),
        createdAt: new Date(now.getTime() - d * 86400000),
      });
    }
    await prisma.stockEntry.createMany({ data: entries });
  }
  console.log("Done ✔");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
