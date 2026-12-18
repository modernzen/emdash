/// <reference types="@cloudflare/workers-types" />

interface Env {
	DB: D1Database;
	MEDIA: R2Bucket;
	EMDASH_ROOMS: DurableObjectNamespace;
	QUOTE_WEBHOOK_URL?: string;
}
