import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";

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
 * ContextIndicator — supporting indicators for the Comparison View.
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

export type Entry = InferSelectModel<typeof entries>;
export type NewEntry = InferInsertModel<typeof entries>;

export type ContextIndicator = InferSelectModel<typeof contextIndicators>;
export type NewContextIndicator = InferInsertModel<typeof contextIndicators>;
