#!/usr/bin/env node

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "./utils/config.js";
import { setLogLevel } from "./utils/logger.js";
import * as logger from "./utils/logger.js";
import { buildRegistry } from "./registry/builder.js";
import { BM25Index } from "./search/bm25.js";
import { checkCliAvailability } from "./cli/availability.js";
import { createServer } from "./server.js";

async function main(): Promise<void> {
  const config = loadConfig();
  setLogLevel(config.logLevel);

  logger.info("Starting runai-mcp-server");

  // Build operation registry from OpenAPI spec
  const specDir = dirname(fileURLToPath(import.meta.url));
  const specPath = join(specDir, "..", "spec", "saas-latest.yaml");

  const registryResult = buildRegistry(specPath);
  if (!registryResult.ok) {
    logger.error("Failed to build registry", { error: registryResult.error });
    process.exit(1);
  }

  logger.info("Registry built", { operations: registryResult.data.length });

  // Build BM25 search index
  const index = new BM25Index(registryResult.data);
  logger.info("Search index built", { documents: index.size });

  // Check CLI availability
  const cliStatus = await checkCliAvailability(config.cliPath);
  logger.info("CLI status", {
    available: cliStatus.available,
    version: cliStatus.version,
  });

  // Create and start MCP server
  const server = createServer(config, index, cliStatus);
  const transport = new StdioServerTransport();
  await server.connect(transport);

  logger.info("MCP server running on stdio");
}

main().catch((e) => {
  logger.error("Fatal error", { error: String(e) });
  process.exit(1);
});
