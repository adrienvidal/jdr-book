-- Item state: "" (intact), "endommagee", "cassee"
ALTER TABLE "Item" ADD COLUMN "etat" TEXT NOT NULL DEFAULT '';

-- PV max comes back as an optional value. The July values are wrong (most are 1): erase them.
ALTER TABLE "Character" ALTER COLUMN "pvMax" DROP NOT NULL;
ALTER TABLE "Character" ALTER COLUMN "pvMax" DROP DEFAULT;
UPDATE "Character" SET "pvMax" = NULL;
