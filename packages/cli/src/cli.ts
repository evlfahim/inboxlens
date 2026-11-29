#!/usr/bin/env node
import { Command } from "commander";
import { scaffoldCheck } from "@inboxlens/core";

const program = new Command();
program
  .name("inboxlens")
  .description("Local-first triage inbox")
  .version("0.1.0");

program
  .command("doctor")
  .description("Check the core package is wired up")
  .action(() => {
    const check = scaffoldCheck();
    console.log(`${check.package}: ${check.ok ? "ok" : "fail"}`);
  });

program.parse();
