import type { APIRoute } from "astro";

import { handleLeadItem } from "../../../../lib/crm-http.mjs";

export const prerender = false;

export const GET: APIRoute = (context) => handleLeadItem(context);

export const PATCH: APIRoute = (context) => handleLeadItem(context);

export const DELETE: APIRoute = (context) => handleLeadItem(context);
