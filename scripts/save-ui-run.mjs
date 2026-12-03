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

// Runs tagged tests, turns the blob report into the JSONL the UI mode preloads,
// and copies that JSONL next to the installed uiMode.html.
//
// Usage from the project that owns the tests:
//   node /path/to/playwright-ui/scripts/save-ui-run.mjs --grep @journey

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const cwd = process.cwd();
const extraArgs = process.argv.slice(2);
if (!extraArgs.some(arg => arg === '--grep' || arg.startsWith('--grep=')))
  console.warn('save-ui-run: no --grep given, so every test will be saved.');

const playwright = path.join(cwd, 'node_modules', '.bin', 'playwright');
if (!fs.existsSync(playwright))
  throw new Error(`Cannot find ${playwright}. Run this from the project that owns the Playwright tests.`);

const blobDir = path.join(cwd, 'blob-report');
fs.rmSync(blobDir, { recursive: true, force: true });

console.log('save-ui-run: running tests');
let testsFailed = false;
try {
  execFileSync(playwright, ['test', '--reporter=blob', '--trace=on', ...extraArgs], {
    cwd,
    stdio: 'inherit',
    env: process.env,
  });
} catch (error) {
  // Playwright exits non-zero when tests fail, but the blob report is still
  // written. Keep that report so failures are visible in the saved run.
  if (!fs.existsSync(blobDir))
    throw error;
  testsFailed = true;
}

const zip = fs.readdirSync(blobDir)
    .filter(name => name.endsWith('.zip'))
    .map(name => ({ name, time: fs.statSync(path.join(blobDir, name)).mtimeMs }))
    .sort((a, b) => b.time - a.time)[0];
if (!zip)
  throw new Error(`No blob report found in ${blobDir}.`);

const outputDir = path.join(cwd, 'ui-saved-run');
fs.rmSync(outputDir, { recursive: true, force: true });
fs.mkdirSync(outputDir, { recursive: true });
execFileSync('unzip', ['-q', path.join(blobDir, zip.name), '-d', outputDir], { cwd, stdio: 'inherit' });

const reportFile = path.join(outputDir, 'report.jsonl');
if (!fs.existsSync(reportFile))
  throw new Error(`The blob report did not contain report.jsonl.`);

const messages = fs.readFileSync(reportFile, 'utf8')
    .split('\n')
    .filter(line => line.trim())
    .map(line => JSON.parse(line));
for (const message of messages) {
  const visit = value => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (!value || typeof value !== 'object')
      return;
    for (const [key, child] of Object.entries(value)) {
      if (key === 'path' && typeof child === 'string' && child.startsWith('resources/'))
        value[key] = path.join(outputDir, child);
      else
        visit(child);
    }
  };
  visit(message);
}
fs.writeFileSync(reportFile, messages.map(message => JSON.stringify(message)).join('\n') + '\n');

const require = createRequire(path.join(cwd, 'package.json'));
const playwrightCore = require.resolve('playwright-core/package.json');
const traceViewerDir = path.join(path.dirname(playwrightCore), 'lib', 'vite', 'traceViewer');
const savedRunFile = path.join(traceViewerDir, 'ui-saved-run.jsonl');
fs.copyFileSync(reportFile, savedRunFile);

const treeFile = path.join(outputDir, 'tree.jsonl');
const treeMethods = new Set(['onConfigure', 'onProject', 'onBegin']);
const treeMessages = messages.filter(message => treeMethods.has(message.method));
fs.writeFileSync(treeFile, treeMessages.map(message => JSON.stringify(message)).join('\n') + '\n');
const savedTreeFile = path.join(traceViewerDir, 'ui-saved-tree.jsonl');
fs.copyFileSync(treeFile, savedTreeFile);

const qaChanges = path.join(cwd, 'qa', 'changes.json');
const qaChangesTarget = path.join(traceViewerDir, 'ui-qa-changes.json');
if (fs.existsSync(qaChanges))
  fs.copyFileSync(qaChanges, qaChangesTarget);
else
  fs.rmSync(qaChangesTarget, { force: true });

fs.rmSync(blobDir, { recursive: true, force: true });
console.log(`save-ui-run: saved ${messages.length} events${testsFailed ? ' (tests failed)' : ''}`);
console.log(`save-ui-run: resources ${outputDir}`);
console.log(`save-ui-run: preload ${savedRunFile}`);
console.log(`save-ui-run: tree ${savedTreeFile}`);
console.log(`save-ui-run: qa changes ${fs.existsSync(qaChanges) ? qaChanges : '(none)'}`);
process.exitCode = testsFailed ? 1 : 0;
