#!/usr/bin/env node
import { runEmbedCli } from './embed-cli';

runEmbedCli(process.argv.slice(2)).then((code) => {
  process.exitCode = code;
});
