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
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { openQaDb, recordRun } from './qa-db.mjs';

const cwd = process.cwd();
const extraArgs = [];
let qaDbFile = path.join(cwd, 'qa', 'qa.db');
for (let i = 2; i < process.argv.length; ++i) {
  if (process.argv[i] === '--qa-db') {
    qaDbFile = path.resolve(process.argv[++i]);
    continue;
  }
  extraArgs.push(process.argv[i]);
}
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

try {
  const run = buildQaRun(messages);
  recordRun(openQaDb(qaDbFile), run);
  console.log(`save-ui-run: indexed ${run.actions.length} actions in ${qaDbFile}`);
} catch (error) {
  console.warn('save-ui-run: could not index actions: ' + (error instanceof Error ? error.message : String(error)));
}

fs.rmSync(blobDir, { recursive: true, force: true });

function buildQaRun(messages) {
  const tests = new Map();
  const testsById = new Map();
  const stepsByTest = new Map();
  const visitSuite = suite => {
    for (const entry of suite.entries || []) {
      if (entry.testId) {
        const file = entry.location?.file ?? '';
        const key = `${file}::${entry.title}`;
        const displayTitle = `${file}:${entry.location?.line ?? 0} › ${entry.title}`;
        tests.set(key, { key, title: entry.title, displayTitle, file, tags: entry.tags ?? [] });
        testsById.set(entry.testId, key);
      } else {
        visitSuite(entry);
      }
    }
  };
  for (const message of messages) {
    if (message.method === 'onProject') {
      for (const suite of message.params.project.suites || [])
        visitSuite(suite);
    }
  }
  for (const message of messages) {
    if (message.method === 'onStepBegin') {
      const key = testsById.get(message.params.testId);
      if (!key)
        continue;
      let steps = stepsByTest.get(key);
      if (!steps) {
        steps = [];
        stepsByTest.set(key, steps);
      }
      steps.push({ title: message.params.step.title, url: '', actionId: '', screenshotHash: '' });
    }
  }
  const lastScreenshot = new Map();
  for (const message of messages) {
    if (message.method !== 'onAttach')
      continue;
    const key = testsById.get(message.params.testId);
    const steps = stepsByTest.get(key);
    if (!steps)
      continue;
    for (const attachment of message.params.attachments || []) {
      if (attachment.contentType?.startsWith('image/') && attachment.name !== '_qa') {
        lastScreenshot.set(message.params.testId, attachment);
        continue;
      }
      if (attachment.name !== '_qa' || !attachment.base64)
        continue;
      try {
        const body = JSON.parse(Buffer.from(attachment.base64, 'base64').toString());
        const step = steps.find(step => step.title === body.step);
        if (step && body.url)
          step.url = body.url;
        if (step && body.actionId)
          step.actionId = body.actionId;
        if (step && body.screenshotHash)
          step.screenshotHash = body.screenshotHash;
        const screenshot = lastScreenshot.get(message.params.testId);
        if (step && !step.screenshotHash && screenshot) {
          const buffer = screenshot.base64 ? Buffer.from(screenshot.base64, 'base64') : screenshot.path ? fs.readFileSync(path.resolve(outputDir, screenshot.path)) : undefined;
          if (buffer)
            step.screenshotHash = createHash('sha256').update(buffer).digest('hex');
        }
      } catch {
      }
    }
  }
  const actions = [];
  for (const [key, steps] of stepsByTest) {
    const test = tests.get(key);
    if (!test)
      continue;
    for (const step of steps) {
      const actionKey = `${test.displayTitle}::${step.title}::${step.actionId || step.title}`;
      actions.push({
        testKey: key,
        testTitle: test.displayTitle,
        file: test.file,
        stepTitle: step.title,
        actionTitle: step.title,
        actionKey,
        url: step.url,
        route: '',
        screenshotHash: step.screenshotHash,
      });
    }
  }
  return { id: `saved-${Date.now()}`, tags: [...new Set([...tests.values()].flatMap(test => test.tags))], actions };
}

console.log(`save-ui-run: saved ${messages.length} events${testsFailed ? ' (tests failed)' : ''}`);
console.log(`save-ui-run: resources ${outputDir}`);
console.log(`save-ui-run: preload ${savedRunFile}`);
console.log(`save-ui-run: tree ${savedTreeFile}`);
console.log(`save-ui-run: qa changes ${fs.existsSync(qaChanges) ? qaChanges : '(none)'}`);
process.exitCode = testsFailed ? 1 : 0;
