import type { APIRoute } from "astro";

import { handleQuotePost } from "../../lib/quote-request.mjs";

export const prerender = false;

export const POST: APIRoute = (context) => handleQuotePost(context);
