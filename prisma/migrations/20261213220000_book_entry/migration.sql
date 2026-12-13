-- CreateTable
CREATE TABLE "BookEntry" (
    "id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "pv" INTEGER,
    "armure" INTEGER,
    "force" INTEGER,
    "dex" INTEGER,
    "vol" INTEGER,
    "attaques" TEXT NOT NULL DEFAULT '',
    "critique" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BookEntry_pkey" PRIMARY KEY ("id")
);
