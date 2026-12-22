-- One-time: rename the shop to "SS Enterprises" (only if the current name is "Sai ..." or not set).
INSERT INTO "Setting" ("key", "value") VALUES ('shopName', 'SS Enterprises')
ON CONFLICT ("key") DO UPDATE SET "value" = 'SS Enterprises'
WHERE "Setting"."value" ILIKE 'sai%' OR trim("Setting"."value") = '';
