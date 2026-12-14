CREATE TABLE extension_entries (
 id TEXT PRIMARY KEY, day TEXT NOT NULL CHECK(day IN ('2026-12-26','2026-12-27','2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01')),
 author TEXT NOT NULL, title TEXT NOT NULL, url TEXT NOT NULL DEFAULT '',
 approved INTEGER NOT NULL DEFAULT 0 CHECK(approved IN (0,1)),
 created INTEGER NOT NULL DEFAULT (unixepoch())
);
--> statement-breakpoint
CREATE UNIQUE INDEX extension_one_per_day ON extension_entries(day) WHERE approved=1;
--> statement-breakpoint
CREATE UNIQUE INDEX extension_one_request ON extension_entries(day, author COLLATE NOCASE) WHERE approved=0;
