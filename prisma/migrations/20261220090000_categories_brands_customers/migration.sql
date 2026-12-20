-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "active" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "Brand" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "categoryId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Brand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "gstin" TEXT,
    "address" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Brand_name_categoryId_key" ON "Brand"("name", "categoryId");

-- AddForeignKey
ALTER TABLE "Brand" ADD CONSTRAINT "Brand_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------
-- Data: move to 4 simple default categories. Products and history are kept;
-- only the category a product points to changes. Runs once.
-- ---------------------------------------------------------------------------
INSERT INTO "Category" ("name")
SELECT v.n FROM (VALUES ('Cement'), ('Steel & Rods (TMT Bars)'), ('Furniture'), ('Miscellaneous')) AS v(n)
WHERE NOT EXISTS (SELECT 1 FROM "Category" c WHERE c."name" = v.n AND c."parentId" IS NULL);

WITH defaults AS (
  SELECT "id", "name" FROM "Category"
  WHERE "parentId" IS NULL AND "name" IN ('Cement', 'Steel & Rods (TMT Bars)', 'Furniture', 'Miscellaneous')
),
mapped AS (
  SELECT p."id" AS pid,
         CASE
           WHEN c."name" ILIKE '%cement%' OR COALESCE(pc."name", '') ILIKE '%cement%' THEN 'Cement'
           WHEN c."name" ILIKE ANY (ARRAY['%iron%', '%steel%', '%tmt%', '%rod%', '%sariya%'])
             OR COALESCE(pc."name", '') ILIKE ANY (ARRAY['%iron%', '%steel%', '%tmt%', '%rod%']) THEN 'Steel & Rods (TMT Bars)'
           WHEN c."name" ILIKE ANY (ARRAY['%furniture%', '%sofa%', '%bed%', '%table%', '%chair%', '%almirah%', '%wardrobe%'])
             OR COALESCE(pc."name", '') ILIKE '%furniture%' THEN 'Furniture'
           ELSE 'Miscellaneous'
         END AS target
  FROM "Product" p
  JOIN "Category" c ON c."id" = p."categoryId"
  LEFT JOIN "Category" pc ON pc."id" = c."parentId"
  WHERE p."categoryId" NOT IN (SELECT "id" FROM defaults)
)
UPDATE "Product" p SET "categoryId" = d."id"
FROM mapped m JOIN defaults d ON d."name" = m.target
WHERE p."id" = m.pid;

-- Old main categories that only held sub-categories (e.g. "Construction"), now empty.
DELETE FROM "Category" c
WHERE c."parentId" IS NULL
  AND c."name" NOT IN ('Cement', 'Steel & Rods (TMT Bars)', 'Furniture', 'Miscellaneous')
  AND NOT EXISTS (SELECT 1 FROM "Product" p WHERE p."categoryId" = c."id")
  AND EXISTS (SELECT 1 FROM "Category" s WHERE s."parentId" = c."id");
-- Empty sub-categories (e.g. Furniture > Sofa): categories are a flat list now.
DELETE FROM "Category" c
WHERE c."parentId" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "Product" p WHERE p."categoryId" = c."id");

-- Brand suggestions (owner can add or remove more on the Categories page)
UPDATE "Product" SET "brand" = 'Tata Tiscon' WHERE "brand" ILIKE 'tata tiscon';
INSERT INTO "Brand" ("name", "categoryId")
SELECT b.n, c."id"
FROM (VALUES
  ('Cement', 'UltraTech'), ('Cement', 'ACC'), ('Cement', 'Ambuja'), ('Cement', 'Shree Cement'),
  ('Cement', 'Dalmia'), ('Cement', 'JK Cement'), ('Cement', 'Other'),
  ('Steel & Rods (TMT Bars)', 'Tata Tiscon'), ('Steel & Rods (TMT Bars)', 'JSW Neosteel'), ('Steel & Rods (TMT Bars)', 'SAIL'),
  ('Steel & Rods (TMT Bars)', 'Jindal Panther'), ('Steel & Rods (TMT Bars)', 'Kamdhenu'), ('Steel & Rods (TMT Bars)', 'Other'),
  ('Furniture', 'Godrej Interio'), ('Furniture', 'Nilkamal'), ('Furniture', 'Durian'), ('Furniture', 'Wakefit'),
  ('Furniture', 'Local / Handmade'), ('Furniture', 'Other')
) AS b(cat, n)
JOIN "Category" c ON c."name" = b.cat AND c."parentId" IS NULL
ON CONFLICT DO NOTHING;
-- Brands already used on products
INSERT INTO "Brand" ("name", "categoryId")
SELECT DISTINCT ON (lower(trim(p."brand")), p."categoryId") trim(p."brand"), p."categoryId"
FROM "Product" p
WHERE COALESCE(trim(p."brand"), '') <> ''
  AND NOT EXISTS (SELECT 1 FROM "Brand" b WHERE b."categoryId" = p."categoryId" AND lower(b."name") = lower(trim(p."brand")))
ON CONFLICT DO NOTHING;
