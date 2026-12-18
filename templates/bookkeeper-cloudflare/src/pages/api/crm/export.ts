import type { APIRoute } from "astro";

import { handleLeadExport } from "../../../lib/crm-http.mjs";

export const prerender = false;

export const GET: APIRoute = (context) => handleLeadExport(context);
