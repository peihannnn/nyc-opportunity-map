DROP INDEX IF EXISTS "source_snapshots_source_hash_uidx";
--> statement-breakpoint
ALTER TABLE "source_snapshots"
  ADD COLUMN "snapshot_per_fetch" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "source_snapshots_source_hash_uidx"
  ON "source_snapshots" ("source_id", "content_hash")
  WHERE "content_hash" IS NOT NULL AND "snapshot_per_fetch" = false;
--> statement-breakpoint
ALTER TABLE "opportunity_candidates" DROP CONSTRAINT "opportunity_candidates_classification_check";
--> statement-breakpoint
ALTER TABLE "opportunity_candidates" ADD CONSTRAINT "opportunity_candidates_classification_check"
  CHECK (classification IN ('new', 'updated', 'no_change', 'closed', 'invalid'));
