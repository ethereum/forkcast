#!/usr/bin/env node
/**
 * Print the devnets whose ledger should be refreshed, one id per line.
 * See lib/ledger-targets.mjs for the rule.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ledgerTargets } from './lib/ledger-targets.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SPEC_DIR = join(ROOT, 'src', 'data', 'devnets');
const LEDGER_DIR = join(ROOT, 'src', 'data', 'devnet-ledgers');

const readJson = (file) => JSON.parse(readFileSync(file, 'utf-8'));
const jsonIds = (dir) =>
  existsSync(dir)
    ? readdirSync(dir)
        .filter((file) => file.endsWith('.json'))
        .map((file) => file.replace(/\.json$/, ''))
    : [];

const targets = ledgerTargets({
  specs: jsonIds(SPEC_DIR).map((id) => ({
    id,
    canceled: Boolean(readJson(join(SPEC_DIR, `${id}.json`)).canceled),
  })),
  networks: readJson(join(ROOT, 'src', 'data', 'generated', 'networks.json')).networks ?? {},
  ledgerIds: jsonIds(LEDGER_DIR),
});

console.log(targets.join('\n'));
