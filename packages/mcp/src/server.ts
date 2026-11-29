#!/usr/bin/env node
import { scaffoldCheck } from "@inboxlens/core";

console.error(`inboxlens-mcp: ${scaffoldCheck().package}`);
