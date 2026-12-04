import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { sql } from "drizzle-orm";

/**
 * Database schema for the Opportunity Map.
 *
 * All columns use native Postgres types via Drizzle's `pgTable` helpers. The
 * schema mirrors the Data Models section of the design document exactly. No
 * indexes beyond the primary keys are defined for V1, and category / stage /
 * cost / borough values are stored as plain `text` (app-level enums), not as
 * Postgres enum types.
 */

/**
 * Entry — the core directory record.
 */
export const entries = pgTable("entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  programName: text("program_name").notNull(),
  organizationName: text("organization_name").notNull(),
  description: text("description").notNull(),
  // enum: Learning Programs | Career-Readiness Programs | Mentorship and
  // Networking | Community Organizations | Scholarships and Financial Aid
  category: text("category").notNull(),
  // array of: High School | College Student | Recent Graduate / Early Career
  stageEligibility: text("stage_eligibility").array().notNull(),
  // enum: Free | Low-Cost | Paid
  costClassification: text("cost_classification").notNull(),
  // enum: Manhattan | Brooklyn | Queens | Bronx | Staten Island | Citywide
  borough: text("borough").notNull(),
  neighborhood: text("neighborhood"),
  // optional free-text tags for discovery (Postgres text array)
  tags: text("tags").array(),
  latitude: doublePrecision("latitude"),
  longitude: doublePrecision("longitude"),
  eligibilityNotes: text("eligibility_notes"),
  applicationStatus: text("application_status")
    .notNull()
    .default("Not confirmed"),
  deadlineType: text("deadline_type").notNull().default("Not confirmed"),
  applicationDeadline: timestamp("application_deadline", {
    withTimezone: true,
  }),
  directNextStepUrl: text("direct_next_step_url"),
  scheduleSummary: text("schedule_summary").notNull().default("Not confirmed"),
  deliveryFormat: text("delivery_format").notNull().default("Not confirmed"),
  compensationSummary: text("compensation_summary")
    .notNull()
    .default("Not confirmed"),
  websiteUrl: text("website_url").notNull(),
  sourceOrgName: text("source_org_name").notNull(),
  sourceUrl: text("source_url").notNull(),
  lastVerifiedAt: timestamp("last_verified_at", {
    withTimezone: true,
  }).notNull(),
  hidden: boolean("hidden").notNull().default(false),
  retired: boolean("retired").notNull().default(false),
  healthCheckStatus: text("health_check_status"),
  healthCheckCode: integer("health_check_code"),
  healthLastOkAt: timestamp("health_last_ok_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * ContextIndicator — stored supporting borough indicators.
 *
 * `published_at` is stored as a plain ISO 8601 date string (text), per the
 * design, not as a timestamp.
 */
export const contextIndicators = pgTable("context_indicators", {
  id: uuid("id").primaryKey().defaultRandom(),
  label: text("label").notNull(),
  borough: text("borough").notNull(),
  indicatorId: text("indicator_id").notNull(),
  value: doublePrecision("value").notNull(),
  sourceOrg: text("source_org").notNull(),
  sourceUrl: text("source_url").notNull(),
  publishedAt: text("published_at").notNull(),
});

export const sourceRegistry = pgTable(
  "source_registry",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    adapterKey: text("adapter_key").notNull(),
    canonicalUrl: text("canonical_url").notNull(),
    active: boolean("active").notNull().default(true),
    reviewCadenceDays: integer("review_cadence_days").notNull().default(30),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("source_registry_canonical_url_uidx").on(table.canonicalUrl),
    index("source_registry_active_idx").on(table.active),
  ],
);

export const sourceSnapshots = pgTable(
  "source_snapshots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sourceId: uuid("source_id")
      .notNull()
      .references(() => sourceRegistry.id, { onDelete: "restrict" }),
    capturedAt: timestamp("captured_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    requestedUrl: text("requested_url").notNull(),
    finalUrl: text("final_url"),
    httpStatus: integer("http_status"),
    contentType: text("content_type"),
    contentHash: text("content_hash"),
    snapshotPerFetch: boolean("snapshot_per_fetch").notNull().default(false),
    body: text("body"),
    fetchStatus: text("fetch_status").notNull(),
    errorCode: text("error_code"),
  },
  (table) => [
    uniqueIndex("source_snapshots_source_hash_uidx")
      .on(table.sourceId, table.contentHash)
      .where(
        sql`${table.contentHash} IS NOT NULL AND ${table.snapshotPerFetch} = false`,
      ),
    index("source_snapshots_source_captured_idx").on(
      table.sourceId,
      table.capturedAt,
    ),
  ],
);

export const opportunityCandidates = pgTable(
  "opportunity_candidates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    snapshotId: uuid("snapshot_id")
      .notNull()
      .references(() => sourceSnapshots.id, { onDelete: "restrict" }),
    matchedEntryId: uuid("matched_entry_id").references(() => entries.id, {
      onDelete: "set null",
    }),
    baseEntryUpdatedAt: timestamp("base_entry_updated_at", {
      withTimezone: true,
    }),
    classification: text("classification").notNull(),
    normalizedFingerprint: text("normalized_fingerprint").notNull(),
    normalizedData: jsonb("normalized_data")
      .$type<Record<string, unknown>>()
      .notNull(),
    evidence: jsonb("evidence").$type<Record<string, unknown>>().notNull(),
    fieldDiff: jsonb("field_diff").$type<Record<string, unknown>>().notNull(),
    validationErrors: jsonb("validation_errors")
      .$type<string[]>()
      .notNull()
      .default([]),
    reviewStatus: text("review_status").notNull().default("pending"),
    reviewerId: uuid("reviewer_id"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewNote: text("review_note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("opportunity_candidates_snapshot_fingerprint_uidx").on(
      table.snapshotId,
      table.normalizedFingerprint,
    ),
    index("opportunity_candidates_review_created_idx").on(
      table.reviewStatus,
      table.createdAt,
    ),
    index("opportunity_candidates_entry_idx").on(table.matchedEntryId),
  ],
);

export const opportunityEvents = pgTable(
  "opportunity_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entryId: uuid("entry_id")
      .notNull()
      .references(() => entries.id, { onDelete: "restrict" }),
    candidateId: uuid("candidate_id")
      .notNull()
      .references(() => opportunityCandidates.id, { onDelete: "restrict" }),
    eventType: text("event_type").notNull(),
    publicSummary: text("public_summary").notNull(),
    changedFields: jsonb("changed_fields")
      .$type<Record<string, unknown>>()
      .notNull(),
    evidenceDate: timestamp("evidence_date", { withTimezone: true }).notNull(),
    sourceName: text("source_name").notNull(),
    approvedAt: timestamp("approved_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("opportunity_events_candidate_type_uidx").on(
      table.candidateId,
      table.eventType,
    ),
    index("opportunity_events_approved_idx").on(table.approvedAt),
    index("opportunity_events_entry_idx").on(table.entryId),
  ],
);

export type Entry = InferSelectModel<typeof entries>;
export type NewEntry = InferInsertModel<typeof entries>;

export type ContextIndicator = InferSelectModel<typeof contextIndicators>;
export type NewContextIndicator = InferInsertModel<typeof contextIndicators>;

export type SourceRegistry = InferSelectModel<typeof sourceRegistry>;
export type NewSourceRegistry = InferInsertModel<typeof sourceRegistry>;
export type SourceSnapshot = InferSelectModel<typeof sourceSnapshots>;
export type NewSourceSnapshot = InferInsertModel<typeof sourceSnapshots>;
export type OpportunityCandidate = InferSelectModel<
  typeof opportunityCandidates
>;
export type NewOpportunityCandidate = InferInsertModel<
  typeof opportunityCandidates
>;
export type OpportunityEvent = InferSelectModel<typeof opportunityEvents>;
export type NewOpportunityEvent = InferInsertModel<typeof opportunityEvents>;
