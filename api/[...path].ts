/**
 * Vercel serverless entry for the SafeSend API.
 * Vercel routes every /api/* request here (api/[...path].ts); the Hono app
 * handles /api/health, /api/check, /api/scan and /api/token.
 * Environment variables are set in the Vercel project (never in the repo):
 * COINGECKO_API_KEY, SOLANA_RPC_URL, ALLOWED_ORIGIN.
 *
 * Exported as a Web handler ({ fetch }) so Vercel passes a Web Request.
 * The older hono/vercel handle() wrapper receives a Node request on the
 * current Vercel Node runtime, whose headers have no .get() method, which
 * crashed the CORS middleware in production.
 */
import { createApp } from "../apps/api/src/app.js";

const app = createApp({
  coingeckoApiKey: process.env.COINGECKO_API_KEY || undefined,
  solanaRpcUrl: process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com",
  allowedOrigin: process.env.ALLOWED_ORIGIN,
});

export default {
  fetch: (request: Request) => app.fetch(request),
};
