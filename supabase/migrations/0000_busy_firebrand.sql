CREATE TABLE "context_indicators" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"label" text NOT NULL,
	"borough" text NOT NULL,
	"indicator_id" text NOT NULL,
	"value" double precision NOT NULL,
	"source_org" text NOT NULL,
	"source_url" text NOT NULL,
	"published_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"program_name" text NOT NULL,
	"organization_name" text NOT NULL,
	"description" text NOT NULL,
	"category" text NOT NULL,
	"stage_eligibility" text[] NOT NULL,
	"cost_classification" text NOT NULL,
	"borough" text NOT NULL,
	"neighborhood" text,
	"tags" text[],
	"latitude" double precision,
	"longitude" double precision,
	"eligibility_notes" text,
	"website_url" text NOT NULL,
	"source_org_name" text NOT NULL,
	"source_url" text NOT NULL,
	"last_verified_at" timestamp with time zone NOT NULL,
	"hidden" boolean DEFAULT false NOT NULL,
	"retired" boolean DEFAULT false NOT NULL,
	"health_check_status" text,
	"health_check_code" integer,
	"health_last_ok_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
