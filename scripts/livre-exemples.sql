-- Example entries for the GM book.
-- Taken from the player sheets and the table's potion price list;
-- the skeleton comes from the Cairn bestiary.
-- Run after migration 20261213220000_book_entry. Safe to run again.
BEGIN;
INSERT INTO "BookEntry" (id, category, name, description, pv, armure, force, dex, vol, attaques, critique, "updatedAt") VALUES
 ('livre-ex-potion-mineure','potion','Potion mineure','Soigne 1d3 PV. Prix : 2 PO.',NULL,NULL,NULL,NULL,NULL,'','',now()),
 ('livre-ex-potion-normale','potion','Potion normale','Soigne 1d6 PV. Prix : 3 PO.',NULL,NULL,NULL,NULL,NULL,'','',now()),
 ('livre-ex-potion-majeure','potion','Potion majeure','Soigne 1d10 PV. Prix : 5 PO.',NULL,NULL,NULL,NULL,NULL,'','',now()),
 ('livre-ex-potion-anti-feu','potion','Potion anti-feu','Durée : 4 minutes. Prix : 6 PO.',NULL,NULL,NULL,NULL,NULL,'','',now()),
 ('livre-ex-potion-invisibilite','potion','Potion d''invisibilité','Durée : 4 minutes. Prix : 6 PO.',NULL,NULL,NULL,NULL,NULL,'','',now()),
 ('livre-ex-potion-guili','potion','Potion de guili','Fait rigoler celui qui la boit. Prix : 1 PO.',NULL,NULL,NULL,NULL,NULL,'','',now()),
 ('livre-ex-sort-flammeche','sort','Flammèche','Dégâts 1d6 + 2.',NULL,NULL,NULL,NULL,NULL,'','',now()),
 ('livre-ex-objet-caillou','objet','Caillou magique','',NULL,NULL,NULL,NULL,NULL,'','',now()),
 ('livre-ex-creature-onyx','creature','Onyx','Chat de Lotus.',NULL,NULL,NULL,NULL,NULL,'','',now()),
 ('livre-ex-creature-squelette','creature','Squelette','Sert souvent un maître ou un nécromancien. Tué, il se reforme si ses os ne sont pas dispersés.',5,1,8,13,0,'Épée rouillée (d6) ou arc (d6)','',now())
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, "updatedAt" = now();
COMMIT;
