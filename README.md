# dubaisqft

Dubai property data: area prices, rents, comparables and trends from registered deals. dubaisqft is a local forwarding client for the hosted MCP service at fairsqft.com: it answers `tools/list` on your own machine from the captured tool definitions and forwards every call to the service, returning the answers exactly as they come back.

## The tools

- **`list_areas`** — Dubai areas covered, with data freshness and coverage level.
- **`get_area_snapshot`** — Price and rent ranges from registered DLD deals and Ejari contracts, with sample sizes, 12-month forecast interval and our public backtest. Required: `area`.
- **`check_price`** — Compares an asking price or rent against the fair range from real closed deals in the same segment. Required: `area`, `property_type`, `price_aed`.
- **`get_comparables`** — Recent registered sales in the segment: date, price, size, type. Required: `area`, `segment`.
- **`estimate_rent`** — Rent range from new Ejari contracts started in the last 12 months, with n. Required: `area`, `segment`.
- **`get_market_trend`** — Quarterly sale and rent index for the area. Required: `area`.
- **`get_broker_guides`** — Broker-attributed facts about the area (author BRN, date, source), only those published with the broker's permission. Required: `area`.
- **`start_brief`** — Prepares a Brief Battle request: brokers in the area compete for 72 hours with real units, ranked against DLD fair value. Required: `area`, `property_type`, `bedrooms`, `budget_aed`.

## Install and run

As an MCP server via npm:

```bash
npx -y @reneturcios/dubaisqft mcp
```

MCP client configuration:

```json
{
  "mcpServers": {
    "dubaisqft": {
      "command": "npx",
      "args": ["-y", "@reneturcios/dubaisqft", "mcp"]
    }
  }
}
```

As a container:

```bash
docker run -i ghcr.io/cloudcorprecords/dubaisqft
docker run --rm ghcr.io/cloudcorprecords/dubaisqft list_areas '<json-args>'
```

## CLI

One binary serves both the command line and the MCP server. Each tool is a subcommand taking a single JSON string with that tool's arguments:

```bash
dubaisqft list_areas '{}'
dubaisqft get_area_snapshot '{"area":"test area"}'
dubaisqft --version
```

Exit codes: `0` when the forwarded call succeeds, `1` when the upstream result is an error, and `2` for usage problems such as an unknown subcommand or a malformed JSON argument.

## Configuration

- `DUBAISQFT_MCP_URL` — Overrides the upstream endpoint. The default is the pinned hosted endpoint, `https://fairsqft.com/mcp`. (The override variable is a reconstruction added by this rebuild.)

The upstream registry record declares no headers on its remote, so dubaisqft sends no authentication header of any kind — the calls are keyless.

Upstream failures — a JSON-RPC error from the service, a non-2xx response, an unreadable body, or a request that fails outright — are reported to the caller as an error result whose text starts with `dubaisqft error:`.

## How forwarding works

The first forwarded call opens a session: an `initialize` request (protocol version `2025-03-26`), followed by a `notifications/initialized` notification, then the `tools/call` itself. If the service answers the initialize request with an `Mcp-Session-Id` header, that value is carried on every later request, and the open session is reused for the rest of the process. Replies are accepted either as plain JSON or as server-sent events. Successful results pass through verbatim, including any `isError` flag and any extra fields the service includes. The full captured surface is 8 tools.

## Development

```bash
npm install
npm run build   # tsc -> dist/ (dist/cli.js is the bin)
npm test        # tsx --test test/*.test.ts — stubbed upstream, no network
npm run dev     # run the CLI from source
```

The test suite checks the served tool list against the captured fixture, exercises the session handshake and its reuse, asserts that no `Authorization` header is sent under any environment, and verifies that arguments go upstream untouched and results come back untouched.

## License

MIT — see `LICENSE`. Copyright (c) 2026 Rene Turcios.
