-- Example entries for the GM book, one per tab (2 creatures).
-- Taken from the player sheets; the skeleton comes from the Cairn bestiary.
-- Run once after migration 20261213220000_book_entry.
BEGIN;
INSERT INTO "BookEntry" (id, category, name, description, pv, armure, force, dex, vol, attaques, critique, "updatedAt") VALUES
 ('livre-ex-potion-invisibilite','potion','Potion d''invisibilité','',NULL,NULL,NULL,NULL,NULL,'','',now()),
 ('livre-ex-sort-flammeche','sort','Flammèche','Dégâts 1d6 + 2.',NULL,NULL,NULL,NULL,NULL,'','',now()),
 ('livre-ex-objet-caillou','objet','Caillou magique','',NULL,NULL,NULL,NULL,NULL,'','',now()),
 ('livre-ex-creature-onyx','creature','Onyx','Chat de Lotus.',NULL,NULL,NULL,NULL,NULL,'','',now()),
 ('livre-ex-creature-squelette','creature','Squelette','Sert souvent un maître ou un nécromancien. Tué, il se reforme si ses os ne sont pas dispersés.',5,1,8,13,0,'Épée rouillée (d6) ou arc (d6)','',now());
COMMIT;
