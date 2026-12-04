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

// Compare screenshot hashes between the latest indexed runs.
//   node scripts/qa-diff.mjs --db qa/qa.db

import { defaultDbPath, openQaDb, visualDiffs } from './qa-db.mjs';

let db = defaultDbPath();
let json = false;
for (let i = 2; i < process.argv.length; ++i) {
  if (process.argv[i] === '--db')
    db = process.argv[++i];
  else if (process.argv[i] === '--json')
    json = true;
  else if (process.argv[i] === '--help' || process.argv[i] === '-h') {
    console.log('Usage: qa-diff.mjs [--db <path>] [--json]');
    process.exit(0);
  } else {
    throw new Error(`Unknown argument: ${process.argv[i]}`);
  }
}

const diffs = visualDiffs(openQaDb(db));
if (json) {
  console.log(JSON.stringify({ diffs }, null, 2));
  process.exit(0);
}
if (!diffs.length) {
  console.log('No screenshot differences between the latest two runs.');
  process.exit(0);
}
for (const diff of diffs) {
  console.log(`${diff.actionKey}`);
  console.log(`  ${diff.url || 'no url'}`);
  console.log(`  ${diff.previousRun} -> ${diff.currentRun}`);
}
