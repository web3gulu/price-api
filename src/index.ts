import { Hono } from "hono";
import { paymentMiddleware } from "@x402/hono";
import { x402ResourceServer, HTTPFacilitatorClient } from "@x402/core/server";
import { registerExactEvmScheme } from "@x402/evm/exact/server";

const PAY_TO = "0x7635cdb8b87ae795bdae4e47f8d8c696e2596755";
// Base mainnet (real USDC)
const NETWORK = "eip155:8453";

const facilitator = new HTTPFacilitatorClient({ url: "https://facilitator.payai.network" });
const server = new x402ResourceServer(facilitator);
registerExactEvmScheme(server);

const app = new Hono();

app.use(
  paymentMiddleware(
    {
      "GET /price": {
        accepts: [{ scheme: "exact", price: "$0.001", network: NETWORK, payTo: PAY_TO }],
        description: "Current crypto price in USD. Query: ?symbol=bitcoin",
        mimeType: "application/json",
      },
    },
    server,
  ),
);

app.get("/", (c) =>
  c.json({ name: "Crypto Price API", paid_route: "GET /price?symbol=bitcoin" }),
);

app.get("/price", async (c) => {
  const id = (c.req.query("symbol") ?? "bitcoin").toLowerCase();
  const r = await fetch(
    `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(id)}&vs_currencies=usd`,
  );
  const data = (await r.json()) as Record<string, { usd?: number }>;
  if (!data[id]?.usd) return c.json({ error: "unknown symbol, use a CoinGecko id like bitcoin" }, 404);
  return c.json({ symbol: id, usd: data[id].usd, ts: Date.now() });
});
app.onError((err, c) => {
  return c.json({ error: String(err?.message ?? err) }, 500);
});
export default app;
