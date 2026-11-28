-- 0001_rls.sql — Row Level Security for Opportunity Map
-- Separate migration; does NOT modify committed 0000_busy_firebrand.sql.

ALTER TABLE "entries"            ENABLE ROW LEVEL SECURITY;
ALTER TABLE "context_indicators" ENABLE ROW LEVEL SECURITY;

-- ENTRIES
CREATE POLICY "entries_anon_select_public"
  ON "entries"
  FOR SELECT
  TO anon
  USING (hidden = false AND retired = false);

CREATE POLICY "entries_curator_select_all"
  ON "entries"
  FOR SELECT
  TO authenticated
  USING ( (auth.jwt() -> 'app_metadata' ->> 'role') = 'curator' );

CREATE POLICY "entries_curator_insert"
  ON "entries"
  FOR INSERT
  TO authenticated
  WITH CHECK ( (auth.jwt() -> 'app_metadata' ->> 'role') = 'curator' );

CREATE POLICY "entries_curator_update"
  ON "entries"
  FOR UPDATE
  TO authenticated
  USING      ( (auth.jwt() -> 'app_metadata' ->> 'role') = 'curator' )
  WITH CHECK ( (auth.jwt() -> 'app_metadata' ->> 'role') = 'curator' );

-- No DELETE policy (retire via retired=true; nothing hard-deleted).

-- CONTEXT_INDICATORS
CREATE POLICY "context_indicators_anon_select"
  ON "context_indicators"
  FOR SELECT
  TO anon
  USING (true);

-- No anon write policies; no authenticated write policy; no service_role policy
-- (service_role bypasses RLS). Indicators are populated via seed/migration
-- using the server-only secret key.
