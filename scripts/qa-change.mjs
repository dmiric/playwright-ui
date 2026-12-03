#!/usr/bin/env node
/**
 * Copyright (c) Junior Hub contributors.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// Append a QA change to the ledger. Run from the app directory:
//   node /path/to/playwright-ui/scripts/qa-change.mjs \
//     --summary "Cohort page shows status" --route "/mentor/cohorts/:id"

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const options = {
  file: path.join(process.cwd(), 'qa', 'changes.json'),
  summary: undefined,
  routes: [],
  tests: [],
  actions: [],
  id: undefined,
  createdAt: undefined,
  resolve: undefined,
  list: false,
  dryRun: false,
};

for (let i = 0; i < args.length; ++i) {
  const arg = args[i];
  const next = () => {
    const value = args[++i];
    if (value === undefined || value.startsWith('--'))
      throw new Error(`${arg} requires a value`);
    return value;
  };
  if (arg === '--file')
    options.file = path.resolve(next());
  else if (arg === '--summary')
    options.summary = next();
  else if (arg === '--route')
    options.routes.push(next());
  else if (arg === '--test')
    options.tests.push(next());
  else if (arg === '--action')
    options.actions.push(next());
  else if (arg === '--id')
    options.id = next();
  else if (arg === '--created-at')
    options.createdAt = next();
  else if (arg === '--resolve')
    options.resolve = next();
  else if (arg === '--list')
    options.list = true;
  else if (arg === '--dry-run')
    options.dryRun = true;
  else if (arg === '--help' || arg === '-h')
    usage();
  else
    throw new Error(`Unknown argument: ${arg}`);
}

function usage() {
  console.log(`Usage:
  qa-change.mjs --summary <text> [--route <pattern>]... [--test <file::title>]... [--action <title>]...
  qa-change.mjs --resolve <id>
  qa-change.mjs --list

Options:
  --file <path>       Ledger path (default ./qa/changes.json)
  --id <id>           Stable change id; defaults to a timestamped slug
  --created-at <iso>  Override the change timestamp
  --dry-run           Print the result without writing
`);
  process.exit(0);
}

const now = new Date().toISOString();
let ledger = { version: 1, updatedAt: now, changes: [] };
if (fs.existsSync(options.file)) {
  ledger = JSON.parse(fs.readFileSync(options.file, 'utf8'));
  ledger.changes ??= [];
}
ledger.version ??= 1;

for (const change of ledger.changes)
  change.createdAt ??= ledger.updatedAt ?? now;

if (options.list) {
  for (const change of ledger.changes) {
    if (change.resolvedAt)
      continue;
    console.log(`${change.id}  ${change.createdAt}  ${change.summary}`);
  }
  process.exit(0);
}

if (options.resolve) {
  const change = ledger.changes.find(change => change.id === options.resolve);
  if (!change)
    throw new Error(`No change with id ${options.resolve}`);
  change.resolvedAt = now;
  ledger.updatedAt = now;
  writeLedger(ledger, options.file, options.dryRun);
  console.log(`resolved ${change.id}`);
  process.exit(0);
}

if (!options.summary)
  throw new Error('--summary is required (or use --resolve/--list)');
if (!options.routes.length && !options.tests.length && !options.actions.length)
  throw new Error('Provide at least one --route, --test or --action');

const id = options.id ?? `${now.slice(0, 10)}-${slug(options.summary)}`;
if (ledger.changes.some(change => change.id === id && !change.resolvedAt))
  throw new Error(`An unresolved change with id ${id} already exists`);
if (ledger.changes.some(change => change.id === id))
  throw new Error(`Change id ${id} already exists; choose another --id`);

const change = {
  id,
  createdAt: options.createdAt ?? now,
  summary: options.summary,
  routes: options.routes.map(normalizeRoute),
  tests: options.tests,
  actions: options.actions,
  resolvedAt: null,
};
ledger.changes.push(change);
ledger.updatedAt = now;
writeLedger(ledger, options.file, options.dryRun);
console.log(`appended ${id}`);
console.log(`ledger ${options.file}`);

function normalizeRoute(route) {
  return route.startsWith('/') ? route : '/' + route;
}

function slug(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'change';
}

function writeLedger(value, file, dryRun) {
  const content = JSON.stringify(value, null, 2) + '\n';
  if (dryRun) {
    process.stdout.write(content);
    return;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = file + '.tmp';
  fs.writeFileSync(temp, content);
  fs.renameSync(temp, file);
}
