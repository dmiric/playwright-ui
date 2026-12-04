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

// List the journeys affected by open QA changes.
//   node scripts/qa-affected.mjs --db qa/qa.db
//   node scripts/qa-affected.mjs --db qa/qa.db --json

import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { affectedJourneys, defaultDbPath, openQaDb } from './qa-db.mjs';

let db = defaultDbPath();
let json = false;
let command = false;
let run = false;
for (let i = 2; i < process.argv.length; ++i) {
  const arg = process.argv[i];
  if (arg === '--db')
    db = process.argv[++i];
  else if (arg === '--json')
    json = true;
  else if (arg === '--command')
    command = true;
  else if (arg === '--run')
    run = true;
  else if (arg === '--help' || arg === '-h') {
    console.log('Usage: qa-affected.mjs [--db <path>] [--json] [--command] [--run]');
    process.exit(0);
  } else {
    throw new Error(`Unknown argument: ${arg}`);
  }
}

const result = affectedJourneys(openQaDb(db));
if (json) {
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}
const titles = result.tests.map(test => test.testTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
if (command) {
  console.log(titles.length ? `npx playwright test --grep "${titles.join('|')}" --trace on` : 'npx playwright test --trace on');
  process.exit(0);
}
if (run) {
  if (!titles.length) {
    console.error('No affected tests to run.');
    process.exit(1);
  }
  const binary = path.join(process.cwd(), 'node_modules', '.bin', 'playwright');
  execFileSync(binary, ['test', '--grep', titles.join('|'), '--trace', 'on'], { cwd: process.cwd(), stdio: 'inherit', env: process.env });
  process.exit(0);
}

console.log(`# Affected journeys (${result.tests.length})`);
for (const test of result.tests) {
  console.log(`\n## ${test.file ?? test.testKey}`);
  console.log(test.testTitle);
  console.log(`changes: ${test.changes.join(', ')}`);
  for (const action of test.actions) {
    console.log(`  - ${action.stepTitle}${action.url ? ` · ${action.url}` : ''}`);
    for (const reason of action.reasons)
      console.log(`    ${reason}`);
  }
}
if (result.uncovered.length) {
  console.log('\n# Uncovered changes');
  for (const item of result.uncovered)
    console.log(`- ${item.route ?? item.changeId} (${item.changeId})`);
}
