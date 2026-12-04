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

// Read or update the review queue.
//   node scripts/qa-review.mjs --open --markdown
//   node scripts/qa-review.mjs --fix <id> --note "Changed the heading" --commit abc123

import { defaultDbPath, listReviews, openQaDb, updateReview } from './qa-db.mjs';

const options = {
  db: defaultDbPath(),
  status: undefined,
  open: false,
  url: undefined,
  action: undefined,
  json: false,
  markdown: false,
  note: undefined,
  commit: undefined,
  update: undefined,
  id: undefined,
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
  else if (arg === '--status')
    options.status = next();
  else if (arg === '--open')
    options.open = true;
  else if (arg === '--url')
    options.url = next();
  else if (arg === '--action')
    options.action = next();
  else if (arg === '--json')
    options.json = true;
  else if (arg === '--markdown')
    options.markdown = true;
  else if (arg === '--note')
    options.note = next();
  else if (arg === '--commit')
    options.commit = next();
  else if (arg === '--ack' || arg === '--fix' || arg === '--verify' || arg === '--wontfix') {
    options.update = arg.slice(2);
    options.id = next();
  } else if (arg === '--help' || arg === '-h') {
    console.log(`Usage:
  qa-review.mjs [--open|--status <status>] [--url <url>] [--action <key>] [--json|--markdown]
  qa-review.mjs (--ack|--fix|--verify|--wontfix) <id> [--note text] [--commit sha]
Options: --db <path>`);
    process.exit(0);
  } else {
    throw new Error(`Unknown argument: ${arg}`);
  }
}

const db = openQaDb(options.db);

if (options.update) {
  if (!options.id)
    throw new Error('A review id is required');
  const review = updateReview(db, options.id, {
    status: ({ ack: 'acknowledged', fix: 'fixed', verify: 'verified', wontfix: 'wontfix' })[options.update],
    agentNote: options.note,
    commit: options.commit,
  });
  console.log(`${review.id} ${review.status}`);
  process.exit(0);
}

const reviews = listReviews(db, {
  status: options.status,
  open: options.open,
  url: options.url,
  actionKey: options.action,
});

if (options.json) {
  console.log(JSON.stringify({ reviews }, null, 2));
  process.exit(0);
}

if (options.markdown) {
  console.log('# QA review queue\n');
  for (const review of reviews) {
    console.log(`## ${review.url || 'no page URL'} — ${review.actionTitle}`);
    console.log(`- id: ${review.id}`);
    console.log(`- status: ${review.status}`);
    console.log(`- severity: ${review.severity}`);
    console.log(`- action: ${review.actionKey}`);
    if (review.agentNote)
      console.log(`- agent note: ${review.agentNote}`);
    if (review.commit)
      console.log(`- commit: ${review.commit}`);
    console.log(`\n${review.observation}\n`);
  }
  process.exit(0);
}

for (const review of reviews) {
  console.log(`${review.id}  ${review.status.padEnd(12)}  ${review.url || 'no-url'}  ${review.actionTitle}`);
  console.log(`  ${review.observation}`);
  if (review.agentNote)
    console.log(`  agent: ${review.agentNote}`);
}
console.log(`\n${reviews.length} review(s)`);
