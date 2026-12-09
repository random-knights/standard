// The hosted AiEDs MCP server: a Cloudflare Worker that speaks MCP over
// Streamable HTTP at /mcp, so chat apps that take a remote MCP server as a
// custom connector (Claude, ChatGPT developer mode, the Gemini app) can ask for
// an AiEDs receipt.
//
// Stateless and keyless, like the stdio server it shares its tools with
// (mcp/src/server.ts): each request gets a fresh server, nothing a caller sends
// is stored, logged or forwarded, and there is no account and no sign-in. It
// offers aieds_receipt, aieds_estimate and aieds_factors. aieds_disclose stays
// on the stdio server: ajv compiles a schema by generating code, which Workers
// do not allow.
//
// This file is built and checked by `npm run check` (a dry-run bundle that needs
// no Cloudflare account). Deploying it is a separate, owner-approved step.
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createServer } from "../../dist/server.js";

// One tool call is a few hundred bytes. Anything far larger is not a receipt.
const MAX_BODY_BYTES = 64 * 1024;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, Mcp-Protocol-Version",
};

function withCors(response) {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function text(status, body) {
  return withCors(new Response(body, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } }));
}

const ABOUT =
  "AiEDs MCP server (AI Energy Disclosure Standard).\n" +
  "Add this address with /mcp at the end as a custom connector in an app that takes a remote MCP server.\n" +
  "Tools: aieds_receipt, aieds_estimate, aieds_factors. No sign-in; nothing you send is stored.\n" +
  "Standard: https://standard.randomknights.ai\n";

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return withCors(new Response(null, { status: 204 }));
    if (url.pathname === "/" && request.method === "GET") return text(200, ABOUT);
    if (url.pathname !== "/mcp") return text(404, "Not found. The MCP endpoint is /mcp.\n");

    // Stateless: there is no session to stream to or to end.
    if (request.method !== "POST") return text(405, "Use POST. This server keeps no sessions.\n");

    const length = Number(request.headers.get("Content-Length") ?? "0");
    if (length > MAX_BODY_BYTES) return text(413, "Request too large.\n");
    const body = await request.text();
    if (body.length > MAX_BODY_BYTES) return text(413, "Request too large.\n");
    let parsed;
    try {
      parsed = JSON.parse(body);
    } catch {
      return text(400, "Body is not JSON.\n");
    }

    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    const server = createServer();
    await server.connect(transport);
    try {
      return withCors(await transport.handleRequest(request, { parsedBody: parsed }));
    } finally {
      await server.close();
    }
  },
};
