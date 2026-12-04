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

// Append a QA change to the SQLite ledger. Run from the app directory:
//   node /path/to/playwright-ui/scripts/qa-change.mjs \
//     --summary "Cohort page shows status" --route "/mentor/cohorts/:id"

import { appendChange, defaultDbPath, listChanges, openQaDb, resolveChange } from './qa-db.mjs';

const options = {
  db: defaultDbPath(),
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

for (let i = 2; i < process.argv.length; ++i) {
  const arg = process.argv[i];
  const next = () => {
    const value = process.argv[++i];
    if (value === undefined || value.startsWith('--'))
      throw new Error(`${arg} requires a value`);
    return value;
  };
  if (arg === '--db')
    options.db = next();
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
  --db <path>         SQLite ledger (default ./qa/qa.db)
  --id <id>           Stable change id
  --created-at <iso>  Override the change timestamp
  --dry-run           Print the entry without writing
`);
  process.exit(0);
}

const db = openQaDb(options.db);

if (options.list) {
  for (const change of listChanges(db, { status: 'open' })) {
    console.log(`${change.id}  ${change.createdAt}  ${change.summary}`);
    for (const route of change.routes)
      console.log(`  route ${route}`);
  }
  process.exit(0);
}

if (options.resolve) {
  const change = resolveChange(db, options.resolve);
  console.log(`resolved ${change.id}`);
  process.exit(0);
}

if (!options.summary)
  throw new Error('--summary is required (or use --resolve/--list)');
if (!options.routes.length && !options.tests.length && !options.actions.length)
  throw new Error('Provide at least one --route, --test or --action');

const change = {
  id: options.id,
  createdAt: options.createdAt,
  summary: options.summary,
  routes: options.routes.map(route => route.startsWith('/') ? route : '/' + route),
  tests: options.tests,
  actions: options.actions,
};
if (options.dryRun) {
  console.log(JSON.stringify(change, null, 2));
  process.exit(0);
}
const saved = appendChange(db, change);
console.log(`appended ${saved.id}`);
console.log(`ledger ${options.db}`);
