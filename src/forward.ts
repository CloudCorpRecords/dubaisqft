/**
 * dubaisqft core: a forwarding client for the hosted
 * MCP server at https://fairsqft.com/mcp.
 *
 * No data of the upstream service lives on this machine.
 * tools/list is answered from the literal definitions
 * below, which reproduce a live capture of the upstream
 * server word for word (name, title where captured,
 * description and inputSchema exactly as captured). A
 * tools/call travels upstream over a streamable-HTTP
 * JSON-RPC session: an initialize POST, a
 * notifications/initialized POST, then the tools/call
 * POST, carrying the Mcp-Session-Id response header on
 * later requests when the upstream issues one. The
 * session opens lazily on the first forwarded call and
 * is reused for the client's lifetime.
 *
 * The endpoint is pinned to https://fairsqft.com/mcp
 * and may be replaced with the DUBAISQFT_MCP_URL
 * environment variable (that override is a labelled
 * reconstruction). The registry record declares NO
 * headers on the remote: no auth header is ever sent,
 * under any environment.
 *
 * A successful upstream result is returned exactly as
 * received, isError flag and extra fields included.
 * Failures — an upstream JSON-RPC error, a non-2xx
 * status, a body that cannot be parsed, or a fetch
 * that throws or times out — become an isError result
 * whose text begins with `dubaisqft error:` (that
 * rendering is a labelled reconstruction). Replies may
 * be plain JSON or SSE (`data:` lines); the JSON-RPC
 * message whose id matches the request wins.
 */
import type {
  FetchFn,
  FetchResponseLike,
  ForwardDeps,
  ToolArgs,
  ToolDef,
  ToolResult,
} from "./types.js";

export const VERSION = "0.1.0";

export const DEFAULT_ENDPOINT_URL = "https://fairsqft.com/mcp";

export const DEFAULT_TIMEOUT_MS = 30000;

export const PROTOCOL_VERSION = "2025-03-26";

/* ------------------------------------------------------------------ */
/* Tool definitions (tools/list literals, verbatim from the live       */
/* capture in harness/fixtures/fairsqft-tools.json;        */
/* generated programmatically by parsing and re-serialising the        */
/* fixture JSON, never retyped)                                        */
/* ------------------------------------------------------------------ */

export const TOOL_DEFS: ToolDef[] = [
  {
    "description": "Dubai areas covered, with data freshness and coverage level.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "query": {
          "type": "string",
          "description": "Optional: part of the area name, e.g. \"marina\"."
        },
        "coverage": {
          "type": "string",
          "enum": [
            "full",
            "partial",
            "abstain"
          ],
          "description": "Optional filter."
        },
        "property_type": {
          "type": "string",
          "enum": [
            "apartment",
            "villa",
            "townhouse"
          ],
          "description": "Optional filter."
        },
        "limit": {
          "type": "integer",
          "minimum": 1,
          "maximum": 500,
          "description": "Optional: at most this many areas (busiest first)."
        },
        "detail": {
          "type": "boolean",
          "description": "Optional: add rent, off-plan, segment and building counts per area."
        }
      }
    },
    "name": "list_areas",
    "title": "List covered Dubai areas"
  },
  {
    "description": "Price and rent ranges from registered DLD deals and Ejari contracts, with sample sizes, 12-month forecast interval and our public backtest. Abstains when the sample is too small.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "area": {
          "type": "string",
          "description": "Area name or slug: any of the Dubai areas from list_areas, e.g. \"Dubai Marina\", \"jumeirah-village-circle\", \"JVC\" or \"Jumeirah Park\"."
        },
        "segment": {
          "type": "string",
          "description": "Segment key from get_area_snapshot, e.g. \"apartment-1br\" or \"villa-4br\". Optional: all segments if omitted."
        },
        "building": {
          "type": "string",
          "description": "Building name as registered with DLD (apartments), e.g. \"Marina Gate 1\". Optional: that building (with comparables when segment is also given)."
        }
      },
      "required": [
        "area"
      ]
    },
    "name": "get_area_snapshot",
    "title": "Area price and rent snapshot"
  },
  {
    "description": "Compares an asking price or rent against the fair range from real closed deals in the same segment.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "area": {
          "type": "string",
          "description": "Area name or slug: any of the Dubai areas from list_areas, e.g. \"Dubai Marina\", \"jumeirah-village-circle\", \"JVC\" or \"Jumeirah Park\"."
        },
        "property_type": {
          "type": "string",
          "enum": [
            "apartment",
            "villa",
            "townhouse"
          ]
        },
        "bedrooms": {
          "type": [
            "integer",
            "string"
          ],
          "description": "Bedrooms: 0-10, or \"studio\" (= 0). Give bedrooms or layout."
        },
        "layout": {
          "type": "string",
          "description": "Segment key from get_area_snapshot. Give bedrooms or layout."
        },
        "size_sqft": {
          "type": "number",
          "description": "Size in sqft: unit area for apartments, built-up area (BUA) for villas and townhouses."
        },
        "plot_sqft": {
          "type": "number",
          "description": "Plot size in sqft (villas and townhouses)."
        },
        "bua_sqft": {
          "type": "number",
          "description": "Built-up area in sqft (villas and townhouses)."
        },
        "building": {
          "type": "string",
          "description": "Building name as registered with DLD (apartments), e.g. \"Marina Gate 1\". Optional: compares with the building when DLD has 6+ ready sales of that type in it in 12 months."
        },
        "price_aed": {
          "type": "number",
          "description": "Asking price in AED, or annual rent in AED when intent is rent."
        },
        "intent": {
          "type": "string",
          "enum": [
            "buy",
            "rent"
          ],
          "default": "buy"
        }
      },
      "required": [
        "area",
        "property_type",
        "price_aed"
      ]
    },
    "name": "check_price",
    "title": "Check an asking price or rent"
  },
  {
    "description": "Recent registered sales in the segment: date, price, size, type.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "area": {
          "type": "string",
          "description": "Area name or slug: any of the Dubai areas from list_areas, e.g. \"Dubai Marina\", \"jumeirah-village-circle\", \"JVC\" or \"Jumeirah Park\"."
        },
        "segment": {
          "type": "string",
          "description": "Segment key from get_area_snapshot, e.g. \"apartment-1br\" or \"villa-4br\"."
        },
        "building": {
          "type": "string",
          "description": "Building name as registered with DLD (apartments), e.g. \"Marina Gate 1\". Optional."
        },
        "months": {
          "type": "integer",
          "minimum": 1,
          "maximum": 24,
          "default": 12
        },
        "limit": {
          "type": "integer",
          "minimum": 1,
          "maximum": 10,
          "default": 10
        }
      },
      "required": [
        "area",
        "segment"
      ]
    },
    "name": "get_comparables",
    "title": "Recent registered sales"
  },
  {
    "description": "Rent range from new Ejari contracts started in the last 12 months, with n.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "area": {
          "type": "string",
          "description": "Area name or slug: any of the Dubai areas from list_areas, e.g. \"Dubai Marina\", \"jumeirah-village-circle\", \"JVC\" or \"Jumeirah Park\"."
        },
        "segment": {
          "type": "string",
          "description": "Segment key from get_area_snapshot, e.g. \"apartment-1br\" or \"villa-4br\"."
        }
      },
      "required": [
        "area",
        "segment"
      ]
    },
    "name": "estimate_rent",
    "title": "Rent range"
  },
  {
    "description": "Quarterly sale and rent index for the area.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "area": {
          "type": "string",
          "description": "Area name or slug: any of the Dubai areas from list_areas, e.g. \"Dubai Marina\", \"jumeirah-village-circle\", \"JVC\" or \"Jumeirah Park\"."
        }
      },
      "required": [
        "area"
      ]
    },
    "name": "get_market_trend",
    "title": "Quarterly market trend"
  },
  {
    "description": "Broker-attributed facts about the area (author BRN, date, source), only those published with the broker's permission.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "area": {
          "type": "string",
          "description": "Area name or slug: any of the Dubai areas from list_areas, e.g. \"Dubai Marina\", \"jumeirah-village-circle\", \"JVC\" or \"Jumeirah Park\"."
        },
        "topic": {
          "type": "string",
          "description": "Optional topic filter."
        }
      },
      "required": [
        "area"
      ]
    },
    "name": "get_broker_guides",
    "title": "Broker guides"
  },
  {
    "description": "Prepares a Brief Battle request: brokers in the area compete for 72 hours with real units, ranked against DLD fair value. Returns a link the buyer opens to confirm and submit; nothing is sent until the buyer confirms.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "area": {
          "type": "string",
          "description": "Area name or slug: any of the Dubai areas from list_areas, e.g. \"Dubai Marina\", \"jumeirah-village-circle\", \"JVC\" or \"Jumeirah Park\". Brief Battle is open in every area."
        },
        "property_type": {
          "type": "string",
          "enum": [
            "apartment",
            "villa",
            "townhouse"
          ]
        },
        "bedrooms": {
          "type": [
            "integer",
            "string"
          ],
          "description": "Minimum bedrooms: 0 (or \"studio\") to 7."
        },
        "budget_aed": {
          "type": "integer",
          "minimum": 300000,
          "maximum": 200000000,
          "description": "Maximum budget in AED."
        },
        "timeline": {
          "type": "string",
          "enum": [
            "asap",
            "3m",
            "6m",
            "12m"
          ]
        },
        "financing": {
          "type": "string",
          "enum": [
            "cash",
            "mortgage_preapproved",
            "mortgage_planned"
          ]
        },
        "must_haves": {
          "type": "string",
          "maxLength": 500,
          "description": "Free text for brokers. No emails, phone numbers or links."
        }
      },
      "required": [
        "area",
        "property_type",
        "bedrooms",
        "budget_aed"
      ]
    },
    "name": "start_brief",
    "title": "Prepare a Brief Battle request"
  }
];

export const TOOL_NAMES = TOOL_DEFS.map((t) => t.name);

/** Whether `name` belongs to the captured surface. */
export function isKnownTool(name: string): boolean {
  return TOOL_NAMES.includes(name);
}

/* ------------------------------------------------------------------ */
/* Forwarding client                                                   */
/* ------------------------------------------------------------------ */

function errorResult(detail: string): ToolResult {
  return {
    content: [{ type: "text", text: `dubaisqft error: ${detail}` }],
    isError: true,
  };
}

function rpcErrorMessage(error: unknown): string {
  if (error !== null && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message !== "") return message;
    return JSON.stringify(error);
  }
  return String(error);
}

/**
 * Read a JSON-RPC response body, tolerating SSE framing.
 * Returns the message whose id matches `expectedId` when
 * present, otherwise the last parseable message, otherwise
 * null when nothing in the body parses.
 */
export function parseRpcBody(
  text: string,
  expectedId?: number,
): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const candidates: Record<string, unknown>[] = [];
  const tryPush = (payload: string): void => {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        candidates.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Not a JSON payload; skip this candidate.
    }
  };
  if (trimmed.includes("data:")) {
    for (const line of trimmed.split("\n")) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice("data:".length).trim();
      if (payload !== "" && payload !== "[DONE]") tryPush(payload);
    }
  } else {
    tryPush(trimmed);
  }
  if (candidates.length === 0) return null;
  if (expectedId !== undefined) {
    const match = candidates.find((c) => c.id === expectedId);
    if (match !== undefined) return match;
  }
  return candidates[candidates.length - 1];
}

async function defaultFetch(
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
): Promise<FetchResponseLike> {
  return fetch(url, init) as unknown as FetchResponseLike;
}

/**
 * A forwarding client holding a single upstream session,
 * opened lazily on first use and reused from then on
 * (for the process lifetime in the MCP server, or for a
 * single invocation in the CLI).
 */
export class DubaisqftClient {
  private readonly deps: ForwardDeps;
  private sessionId: string | null = null;
  private ready = false;
  private sessionPromise: Promise<void> | null = null;
  private idCounter = 0;

  constructor(deps: ForwardDeps = {}) {
    this.deps = deps;
  }

  private fetchFn(): FetchFn {
    return this.deps.fetchFn ?? defaultFetch;
  }

  private endpointUrl(): string {
    if (this.deps.url && this.deps.url.trim() !== "") return this.deps.url.trim();
    const raw = (this.deps.env ?? process.env).DUBAISQFT_MCP_URL;
    if (raw && raw.trim() !== "") return raw.trim();
    return DEFAULT_ENDPOINT_URL;
  }

  private timeoutMs(): number {
    if (typeof this.deps.timeoutMs === "number" && this.deps.timeoutMs > 0) {
      return this.deps.timeoutMs;
    }
    return DEFAULT_TIMEOUT_MS;
  }

  private nextId(): number {
    this.idCounter += 1;
    return this.idCounter;
  }

  private async post(
    body: unknown,
    withSession: boolean,
  ): Promise<FetchResponseLike> {
    // The registry record declares NO headers on the remote:
    // no Authorization (or any other auth) header is ever sent.
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (withSession && this.sessionId !== null) {
      headers["Mcp-Session-Id"] = this.sessionId;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs());
    try {
      return await this.fetchFn()(this.endpointUrl(), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.ready) return;
    if (this.sessionPromise === null) {
      this.sessionPromise = (async () => {
        const initId = this.nextId();
        const initRes = await this.post(
          {
            jsonrpc: "2.0",
            id: initId,
            method: "initialize",
            params: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: {},
              clientInfo: { name: "dubaisqft", version: VERSION },
            },
          },
          false,
        );
        const sessionId = initRes.headers.get("mcp-session-id");
        if (sessionId) this.sessionId = sessionId;
        const initText = await initRes.text();
        const initParsed = parseRpcBody(initText, initId);
        if (initParsed !== null && initParsed.error) {
          throw new Error(rpcErrorMessage(initParsed.error));
        }
        if (initRes.status < 200 || initRes.status >= 300) {
          throw new Error(`HTTP ${initRes.status}`);
        }
        if (initParsed === null && initText.trim() !== "") {
          throw new Error("malformed response");
        }
        const initializedRes = await this.post(
          { jsonrpc: "2.0", method: "notifications/initialized" },
          true,
        );
        try {
          await initializedRes.text();
        } catch {
          // Nothing needed from the notification response body.
        }
        this.ready = true;
      })();
    }
    try {
      await this.sessionPromise;
    } catch (err) {
      this.sessionPromise = null;
      this.sessionId = null;
      throw err;
    }
  }

  /** Forward one tool call; upstream failures come back as isError results. */
  async callTool(name: string, args: ToolArgs): Promise<ToolResult> {
    try {
      await this.ensureSession();
    } catch (err) {
      return errorResult(err instanceof Error ? err.message : String(err));
    }

    const callId = this.nextId();
    let callRes: FetchResponseLike;
    try {
      callRes = await this.post(
        {
          jsonrpc: "2.0",
          id: callId,
          method: "tools/call",
          params: { name, arguments: args ?? {} },
        },
        true,
      );
    } catch (err) {
      return errorResult(
        `request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const parsed = parseRpcBody(await callRes.text(), callId);
    if (parsed !== null && parsed.error) {
      return errorResult(rpcErrorMessage(parsed.error));
    }
    if (callRes.status < 200 || callRes.status >= 300) {
      return errorResult(`HTTP ${callRes.status}`);
    }
    if (parsed === null) return errorResult("malformed response");
    const result = parsed.result as ToolResult | undefined;
    if (result === undefined || result === null || typeof result !== "object") {
      return errorResult("malformed response");
    }
    // Hand the upstream result back exactly as received.
    return result;
  }
}

/** Build a forwarding client; tests inject a fake fetch and env through deps. */
export function createClient(deps: ForwardDeps = {}): DubaisqftClient {
  return new DubaisqftClient(deps);
}

/** One-shot helper: a fresh client for a single call (the CLI path). */
export async function callTool(
  name: string,
  args: ToolArgs,
  deps: ForwardDeps = {},
): Promise<ToolResult> {
  return new DubaisqftClient(deps).callTool(name, args);
}
