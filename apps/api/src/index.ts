import { serve } from "@hono/node-server";
import { createApp } from "./app.js";

const port = Number(process.env.PORT ?? 8787);
const app = createApp({
  coingeckoApiKey: process.env.COINGECKO_API_KEY || undefined,
  solanaRpcUrl: process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com",
  allowedOrigin: process.env.ALLOWED_ORIGIN,
});

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Safe Send API listening on http://localhost:${info.port}`);
  console.log(`CoinGecko key configured: ${Boolean(process.env.COINGECKO_API_KEY)}`);
});
