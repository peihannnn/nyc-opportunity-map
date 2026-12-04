CREATE TABLE "source_registry" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "adapter_key" text NOT NULL,
  "canonical_url" text NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "review_cadence_days" integer DEFAULT 30 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "source_registry_review_cadence_check" CHECK (review_cadence_days BETWEEN 1 AND 365)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "source_registry_canonical_url_uidx" ON "source_registry" ("canonical_url");
CREATE INDEX "source_registry_active_idx" ON "source_registry" ("active");
--> statement-breakpoint
CREATE TABLE "source_snapshots" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "source_id" uuid NOT NULL REFERENCES "source_registry"("id") ON DELETE RESTRICT,
  "captured_at" timestamp with time zone DEFAULT now() NOT NULL,
  "requested_url" text NOT NULL,
  "final_url" text,
  "http_status" integer,
  "content_type" text,
  "content_hash" text,
  "body" text,
  "fetch_status" text NOT NULL,
  "error_code" text,
  CONSTRAINT "source_snapshots_fetch_status_check" CHECK (fetch_status IN ('captured', 'failed')),
  CONSTRAINT "source_snapshots_capture_shape_check" CHECK (
    (fetch_status = 'captured' AND content_hash IS NOT NULL AND body IS NOT NULL AND error_code IS NULL)
    OR (fetch_status = 'failed' AND body IS NULL AND error_code IS NOT NULL)
  )
);
--> statement-breakpoint
CREATE UNIQUE INDEX "source_snapshots_source_hash_uidx" ON "source_snapshots" ("source_id", "content_hash") WHERE content_hash IS NOT NULL;
CREATE INDEX "source_snapshots_source_captured_idx" ON "source_snapshots" ("source_id", "captured_at" DESC);
--> statement-breakpoint
CREATE TABLE "opportunity_candidates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "snapshot_id" uuid NOT NULL REFERENCES "source_snapshots"("id") ON DELETE RESTRICT,
  "matched_entry_id" uuid REFERENCES "entries"("id") ON DELETE SET NULL,
  "base_entry_updated_at" timestamp with time zone,
  "classification" text NOT NULL,
  "normalized_fingerprint" text NOT NULL,
  "normalized_data" jsonb NOT NULL,
  "evidence" jsonb NOT NULL,
  "field_diff" jsonb NOT NULL,
  "validation_errors" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "review_status" text DEFAULT 'pending' NOT NULL,
  "reviewer_id" uuid,
  "reviewed_at" timestamp with time zone,
  "review_note" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "opportunity_candidates_classification_check" CHECK (classification IN ('new', 'updated', 'no_change', 'invalid')),
  CONSTRAINT "opportunity_candidates_review_status_check" CHECK (review_status IN ('pending', 'approved', 'rejected')),
  CONSTRAINT "opportunity_candidates_review_audit_check" CHECK (
    (review_status = 'pending' AND reviewer_id IS NULL AND reviewed_at IS NULL)
    OR (review_status IN ('approved', 'rejected') AND reviewer_id IS NOT NULL AND reviewed_at IS NOT NULL)
  ),
  CONSTRAINT "opportunity_candidates_json_shape_check" CHECK (
    jsonb_typeof(normalized_data) = 'object' AND
    jsonb_typeof(evidence) = 'object' AND
    jsonb_typeof(field_diff) = 'object' AND
    jsonb_typeof(validation_errors) = 'array'
  )
);
--> statement-breakpoint
CREATE UNIQUE INDEX "opportunity_candidates_snapshot_fingerprint_uidx" ON "opportunity_candidates" ("snapshot_id", "normalized_fingerprint");
CREATE INDEX "opportunity_candidates_review_created_idx" ON "opportunity_candidates" ("review_status", "created_at" DESC);
CREATE INDEX "opportunity_candidates_entry_idx" ON "opportunity_candidates" ("matched_entry_id");
--> statement-breakpoint
CREATE TABLE "opportunity_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "entry_id" uuid NOT NULL REFERENCES "entries"("id") ON DELETE RESTRICT,
  "candidate_id" uuid NOT NULL REFERENCES "opportunity_candidates"("id") ON DELETE RESTRICT,
  "event_type" text NOT NULL,
  "public_summary" text NOT NULL,
  "changed_fields" jsonb NOT NULL,
  "evidence_date" timestamp with time zone NOT NULL,
  "source_name" text NOT NULL,
  "approved_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "opportunity_events_type_check" CHECK (event_type IN ('newly_verified', 'applications_opened', 'deadline_changed')),
  CONSTRAINT "opportunity_events_changed_fields_check" CHECK (jsonb_typeof(changed_fields) = 'object')
);
--> statement-breakpoint
CREATE UNIQUE INDEX "opportunity_events_candidate_type_uidx" ON "opportunity_events" ("candidate_id", "event_type");
CREATE INDEX "opportunity_events_approved_idx" ON "opportunity_events" ("approved_at" DESC);
CREATE INDEX "opportunity_events_entry_idx" ON "opportunity_events" ("entry_id");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION prevent_source_snapshot_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'source snapshots are immutable' USING ERRCODE = '55000';
END;
$$;
CREATE TRIGGER source_snapshots_immutable
BEFORE UPDATE OR DELETE ON "source_snapshots"
FOR EACH ROW EXECUTE FUNCTION prevent_source_snapshot_mutation();
--> statement-breakpoint
ALTER TABLE "source_registry" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "source_snapshots" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "opportunity_candidates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "opportunity_events" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "source_registry" TO authenticated;
GRANT SELECT, INSERT ON "source_snapshots" TO authenticated;
GRANT SELECT, INSERT, UPDATE ON "opportunity_candidates" TO authenticated;
GRANT SELECT, INSERT ON "opportunity_events" TO authenticated;
GRANT SELECT ON "opportunity_events" TO anon;
--> statement-breakpoint
CREATE POLICY "source_registry_curator_all" ON "source_registry"
  FOR ALL TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'curator')
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'curator');
CREATE POLICY "source_snapshots_curator_select" ON "source_snapshots"
  FOR SELECT TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'curator');
CREATE POLICY "source_snapshots_curator_insert" ON "source_snapshots"
  FOR INSERT TO authenticated
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'curator');
CREATE POLICY "opportunity_candidates_curator_all" ON "opportunity_candidates"
  FOR ALL TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'curator')
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'curator');
CREATE POLICY "opportunity_events_curator_all" ON "opportunity_events"
  FOR ALL TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'curator')
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'curator');
CREATE POLICY "opportunity_events_anon_public" ON "opportunity_events"
  FOR SELECT TO anon
  USING (EXISTS (
    SELECT 1 FROM "entries"
    WHERE "entries"."id" = "opportunity_events"."entry_id"
      AND "entries"."hidden" = false
      AND "entries"."retired" = false
      AND "entries"."application_status" <> 'Closed'
  ));
