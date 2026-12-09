#!/usr/bin/env node
// The aieds-mcp command: an MCP server over stdio. Published on npm as
// @randomknights/aieds-mcp (packages/aieds-mcp); the shebang above is what
// lets npx and an MCP client run dist/index.js as that command. The tools are
// in server.ts, shared with the hosted Worker.
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { createServer } from "./server.js";

// Load and compile the canonical schema at startup - validates on every aieds_disclose call.
const schemaPath = new URL("../../spec/aieds.schema.json", import.meta.url);
const schema = JSON.parse(readFileSync(schemaPath, "utf-8"));
const ajv = new Ajv2020({ strict: false });
// ajv-formats v3 is CJS; NodeNext treats the default as module.exports - cast required.
(addFormats as unknown as (a: Ajv2020) => void)(ajv);
const validateDisclosure = ajv.compile(schema);

const server = createServer({ validateDisclosure });
const transport = new StdioServerTransport();
await server.connect(transport);
