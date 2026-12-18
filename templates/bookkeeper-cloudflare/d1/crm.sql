-- Lead and client pipeline for the bookkeeper template.
-- The site also creates this table on the first quote or CRM request.
-- Apply it yourself when you want the schema in place before that request:
--   wrangler d1 execute bookkeeper-site --local --file=./d1/crm.sql
--   wrangler d1 execute bookkeeper-site --remote --file=./d1/crm.sql

CREATE TABLE IF NOT EXISTS crm_leads (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL,
	email TEXT NOT NULL,
	business_name TEXT NOT NULL,
	business_type TEXT NOT NULL DEFAULT '',
	monthly_transaction_volume TEXT NOT NULL DEFAULT '',
	requested_services TEXT NOT NULL DEFAULT '[]',
	sellers_permit TEXT NOT NULL DEFAULT '',
	sales_tax TEXT NOT NULL DEFAULT '',
	account_count TEXT NOT NULL DEFAULT '',
	software TEXT NOT NULL DEFAULT '',
	project_notes TEXT NOT NULL DEFAULT '',
	stage TEXT NOT NULL DEFAULT 'new',
	quoted_setup_fee REAL,
	quoted_monthly_fee REAL,
	next_follow_up TEXT,
	internal_notes TEXT NOT NULL DEFAULT '',
	source TEXT NOT NULL DEFAULT 'quote',
	created_at TEXT NOT NULL,
	updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_crm_leads_stage_created ON crm_leads (stage, created_at);

CREATE INDEX IF NOT EXISTS idx_crm_leads_created_at ON crm_leads (created_at);
