import type { APIRoute } from "astro";

import { handleLeadsCollection } from "../../../../lib/crm-http.mjs";

export const prerender = false;

export const GET: APIRoute = (context) => handleLeadsCollection(context);

export const POST: APIRoute = (context) => handleLeadsCollection(context);
