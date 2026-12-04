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

import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const reviewStatuses = ['open', 'acknowledged', 'fixed', 'verified', 'wontfix'];

export function defaultDbPath(cwd = process.cwd()) {
  return path.join(cwd, 'qa', 'qa.db');
}

export function openQaDb(file = defaultDbPath()) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.__qaFile = file;
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS changes (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      summary TEXT NOT NULL,
      routes TEXT NOT NULL DEFAULT '[]',
      tests TEXT NOT NULL DEFAULT '[]',
      actions TEXT NOT NULL DEFAULT '[]',
      resolved_at TEXT
    );
    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      change_id TEXT,
      test_title TEXT NOT NULL,
      step_title TEXT NOT NULL,
      action_title TEXT NOT NULL,
      action_key TEXT NOT NULL,
      url TEXT NOT NULL DEFAULT '',
      route TEXT NOT NULL DEFAULT '',
      observation TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'normal',
      status TEXT NOT NULL DEFAULT 'open',
      resolved_at TEXT,
      verified_at TEXT,
      agent_note TEXT,
      commit_sha TEXT,
      evidence TEXT NOT NULL DEFAULT '{}'
    );
    CREATE TABLE IF NOT EXISTS review_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      review_id TEXT NOT NULL,
      at TEXT NOT NULL,
      status TEXT NOT NULL,
      note TEXT
    );
    CREATE TABLE IF NOT EXISTS runs (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      source TEXT,
      tags TEXT NOT NULL DEFAULT '[]'
    );
    CREATE TABLE IF NOT EXISTS actions (
      run_id TEXT NOT NULL,
      test_key TEXT NOT NULL,
      test_title TEXT NOT NULL,
      file TEXT,
      step_title TEXT NOT NULL,
      action_title TEXT NOT NULL,
      action_key TEXT NOT NULL,
      url TEXT NOT NULL DEFAULT '',
      route TEXT NOT NULL DEFAULT '',
      screenshot_path TEXT,
      screenshot_hash TEXT,
      PRIMARY KEY (run_id, action_key)
    );
    CREATE INDEX IF NOT EXISTS reviews_status ON reviews(status);
    CREATE INDEX IF NOT EXISTS reviews_url ON reviews(url);
    CREATE INDEX IF NOT EXISTS actions_url ON actions(url);
    CREATE INDEX IF NOT EXISTS actions_run ON actions(run_id);
  `);
  migrateJson(db, file);
  return db;
}

export function appendChange(db, change) {
  const now = new Date().toISOString();
  const id = change.id || `${now.slice(0, 10)}-${slug(change.summary)}`;
  if (db.prepare('SELECT 1 FROM changes WHERE id = ?').get(id))
    throw new Error(`Change ${id} already exists`);
  db.prepare(`INSERT INTO changes (id, created_at, updated_at, summary, routes, tests, actions)
    VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(id, change.createdAt || now, now, change.summary, json(change.routes), json(change.tests), json(change.actions));
  exportChanges(db);
  reopenReviewsForChange(db, id);
  return getChange(db, id);
}

export function getChange(db, id) {
  const row = db.prepare('SELECT * FROM changes WHERE id = ?').get(id);
  return row ? rowToChange(row) : undefined;
}

export function listChanges(db, options = {}) {
  const rows = options.status === 'open'
    ? db.prepare('SELECT * FROM changes WHERE resolved_at IS NULL ORDER BY created_at DESC').all()
    : db.prepare('SELECT * FROM changes ORDER BY created_at DESC').all();
  return rows.map(rowToChange);
}

export function resolveChange(db, id) {
  const now = new Date().toISOString();
  const result = db.prepare('UPDATE changes SET resolved_at = ?, updated_at = ? WHERE id = ?').run(now, now, id);
  if (!result.changes)
    throw new Error(`Change ${id} not found`);
  exportChanges(db);
  return getChange(db, id);
}

export function appendReview(db, input) {
  const now = new Date().toISOString();
  const id = `${now.slice(0, 19).replace(/[:T]/g, '-')}-${slug(input.observation)}`;
  const changeId = input.changeId ?? findChangeForReview(db, input)?.id ?? null;
  const evidence = { ...(input.evidence ?? {}) };
  if (typeof evidence.screenshotPath === 'string' && fs.existsSync(evidence.screenshotPath)) {
    const targetDir = path.join(path.dirname(db.__qaFile), 'reviews');
    fs.mkdirSync(targetDir, { recursive: true });
    const target = path.join(targetDir, id + '.png');
    fs.copyFileSync(evidence.screenshotPath, target);
    evidence.imagePath = target;
  }
  db.prepare(`INSERT INTO reviews
    (id, created_at, change_id, test_title, step_title, action_title, action_key, url, route, observation, severity, status, evidence)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`)
      .run(id, now, changeId, input.testTitle ?? '', input.stepTitle ?? '', input.actionTitle ?? '', input.actionKey, input.url ?? '', input.route ?? '', input.observation, input.severity ?? 'normal', json(evidence, {}));
  addReviewEvent(db, id, 'open', null);
  exportReviews(db);
  return getReview(db, id);
}

export function getReview(db, id) {
  const row = db.prepare('SELECT * FROM reviews WHERE id = ?').get(id);
  return row ? rowToReview(row) : undefined;
}

export function listReviews(db, options = {}) {
  let sql = 'SELECT * FROM reviews';
  const clauses = [];
  const values = [];
  if (options.status) {
    clauses.push('status = ?');
    values.push(options.status);
  }
  if (options.open) {
    clauses.push("status IN ('open', 'acknowledged', 'fixed')");
  }
  if (options.url) {
    clauses.push('url = ?');
    values.push(options.url);
  }
  if (options.actionKey) {
    clauses.push('action_key = ?');
    values.push(options.actionKey);
  }
  if (clauses.length)
    sql += ' WHERE ' + clauses.join(' AND ');
  sql += ' ORDER BY created_at DESC';
  return db.prepare(sql).all(...values).map(rowToReview);
}

export function updateReview(db, id, patch) {
  const review = getReview(db, id);
  if (!review)
    throw new Error(`Review ${id} not found`);
  const status = patch.status ?? review.status;
  if (!reviewStatuses.includes(status))
    throw new Error(`Unknown review status ${status}`);
  const now = new Date().toISOString();
  const resolvedAt = status === 'open' ? null : status === 'verified' || status === 'wontfix' ? review.resolvedAt ?? now : review.resolvedAt;
  const verifiedAt = status === 'open' ? null : status === 'verified' ? review.verifiedAt ?? now : review.verifiedAt;
  db.prepare(`UPDATE reviews SET status = ?, resolved_at = ?, verified_at = ?,
    agent_note = ?, commit_sha = ?, evidence = ? WHERE id = ?`)
      .run(status, resolvedAt, verifiedAt, patch.agentNote ?? review.agentNote ?? null, patch.commit ?? review.commit ?? null, json(patch.evidence ?? review.evidence ?? {}, {}), id);
  addReviewEvent(db, id, status, patch.agentNote ?? null);
  exportReviews(db);
  return getReview(db, id);
}

export function listReviewEvents(db, id) {
  return db.prepare('SELECT * FROM review_events WHERE review_id = ? ORDER BY id').all(id);
}

export function recordRun(db, run) {
  const now = run.createdAt || new Date().toISOString();
  db.prepare('INSERT OR REPLACE INTO runs (id, created_at, source, tags) VALUES (?, ?, ?, ?)')
      .run(run.id, now, run.source ?? null, json(run.tags ?? []));
  const insert = db.prepare(`INSERT OR REPLACE INTO actions
    (run_id, test_key, test_title, file, step_title, action_title, action_key, url, route, screenshot_path, screenshot_hash)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  for (const action of run.actions ?? []) {
    insert.run(run.id, action.testKey, action.testTitle, action.file ?? null, action.stepTitle, action.actionTitle, action.actionKey, action.url ?? '', action.route ?? '', action.screenshotPath ?? null, action.screenshotHash ?? null);
  }
  return run.id;
}

export function listActions(db, runId) {
  if (runId)
    return db.prepare('SELECT * FROM actions WHERE run_id = ?').all(runId);
  return db.prepare('SELECT * FROM actions').all();
}

export function coverage(db) {
  const changes = listChanges(db, { status: 'open' });
  const actions = db.prepare('SELECT * FROM actions').all();
  const reviews = listReviews(db);
  const actionKeys = new Set(actions.map(row => normalizeActionKey(row.action_key)));
  const changedRoutes = [];
  for (const change of changes) {
    for (const route of change.routes) {
      const matches = actions.filter(action => routeMatches(route, action.url || action.route));
      changedRoutes.push({ changeId: change.id, route, covered: matches.length > 0, actions: matches.map(action => action.action_key) });
    }
  }
  return {
    changedRoutes,
    orphanReviews: reviews.filter(review => !actionKeys.has(normalizeActionKey(review.actionKey))).map(review => review.id),
  };
}

export function visualDiffs(db) {
  const rows = db.prepare("SELECT * FROM actions WHERE screenshot_hash IS NOT NULL AND screenshot_hash != '' ORDER BY action_key, run_id").all();
  const byKey = new Map();
  for (const row of rows) {
    let list = byKey.get(row.action_key);
    if (!list) {
      list = [];
      byKey.set(row.action_key, list);
    }
    list.push(row);
  }
  const diffs = [];
  for (const [actionKey, list] of byKey) {
    const uniqueRuns = [...new Map(list.map(row => [row.run_id, row])).values()];
    if (uniqueRuns.length < 2)
      continue;
    const current = uniqueRuns[uniqueRuns.length - 1];
    const previous = uniqueRuns[uniqueRuns.length - 2];
    if (current.screenshot_hash === previous.screenshot_hash)
      continue;
    diffs.push({
      actionKey,
      url: current.url,
      previousRun: previous.run_id,
      currentRun: current.run_id,
      previousHash: previous.screenshot_hash,
      currentHash: current.screenshot_hash,
    });
  }
  return diffs;
}

export function affectedJourneys(db) {
  const changes = listChanges(db, { status: 'open' });
  const actions = db.prepare('SELECT * FROM actions ORDER BY test_key, step_title').all();
  const tests = new Map();
  const uncovered = [];

  const add = (action, change) => {
    let test = tests.get(action.test_key);
    if (!test) {
      test = { testKey: action.test_key, testTitle: action.test_title, file: action.file, changes: new Set(), actions: new Map() };
      tests.set(action.test_key, test);
    }
    test.changes.add(change.id);
    test.actions.set(action.action_key, {
      actionKey: action.action_key,
      stepTitle: action.step_title,
      actionTitle: action.action_title,
      url: action.url,
      reasons: [...(test.actions.get(action.action_key)?.reasons ?? []), change.summary],
    });
  };

  for (const change of changes) {
    let matched = false;
    for (const action of actions) {
      const matchesRoute = change.routes.some(route => routeMatches(route, action.url || action.route));
      const matchesAction = change.actions.some(value => value === action.action_title || value === action.action_key);
      const matchesTest = change.tests.some(value => value === action.test_key || value === action.test_title);
      if (matchesRoute || matchesAction || matchesTest) {
        add(action, change);
        matched = true;
      }
    }
    for (const route of change.routes) {
      const routeMatched = actions.some(action => routeMatches(route, action.url || action.route));
      if (!routeMatched)
        uncovered.push({ changeId: change.id, route });
    }
    if (!matched && !change.routes.length)
      uncovered.push({ changeId: change.id, route: null });
  }

  return {
    changes: changes.map(change => ({ id: change.id, summary: change.summary, routes: change.routes, tests: change.tests, actions: change.actions })),
    tests: [...tests.values()].map(test => ({ ...test, changes: [...test.changes], actions: [...test.actions.values()] })),
    uncovered,
  };
}

export function exportChanges(db, file = db.__qaFile ?? defaultDbPath()) {
  const target = path.join(path.dirname(file), 'changes.json');
  const changes = listChanges(db);
  fs.writeFileSync(target, JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), changes }, null, 2) + '\n');
}

export function exportReviews(db, file = db.__qaFile ?? defaultDbPath()) {
  const target = path.join(path.dirname(file), 'reviews.json');
  const reviews = listReviews(db);
  fs.writeFileSync(target, JSON.stringify({ version: 1, reviews }, null, 2) + '\n');
}

function findChangeForReview(db, input) {
  return listChanges(db, { status: 'open' }).find(change => {
    if (change.actions?.some(action => action === input.actionTitle || action === input.actionKey))
      return true;
    if (change.tests?.some(test => test === input.testTitle || test === input.actionKey))
      return true;
    if (change.routes?.some(route => routeMatches(route, input.url || input.route || '')))
      return true;
    return false;
  });
}

function reopenReviewsForChange(db, changeId) {
  const change = getChange(db, changeId);
  if (!change)
    return;
  for (const review of listReviews(db)) {
    if (review.status === 'open')
      continue;
    const matches = change.actions?.some(action => action === review.actionTitle || action === review.actionKey)
      || change.tests?.some(test => test === review.testTitle || test === review.actionKey)
      || change.routes?.some(route => routeMatches(route, review.url || review.route || ''));
    if (matches)
      updateReview(db, review.id, { status: 'open', agentNote: review.agentNote ?? undefined });
  }
}

function addReviewEvent(db, id, status, note) {
  db.prepare('INSERT INTO review_events (review_id, at, status, note) VALUES (?, ?, ?, ?)')
      .run(id, new Date().toISOString(), status, note ?? null);
}

function migrateJson(db, dbFile) {
  const dir = path.dirname(dbFile);
  const changesFile = path.join(dir, 'changes.json');
  if (!db.prepare('SELECT COUNT(*) AS count FROM changes').get().count && fs.existsSync(changesFile)) {
    try {
      const data = JSON.parse(fs.readFileSync(changesFile, 'utf8'));
      for (const change of data.changes ?? []) {
        db.prepare('INSERT OR IGNORE INTO changes (id, created_at, updated_at, summary, routes, tests, actions, resolved_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
            .run(change.id, change.createdAt ?? data.updatedAt ?? new Date().toISOString(), change.updatedAt ?? data.updatedAt ?? new Date().toISOString(), change.summary, json(change.routes), json(change.tests), json(change.actions), change.resolvedAt ?? null);
      }
    } catch {
    }
  }
  const reviewsFile = path.join(dir, 'reviews.json');
  if (!db.prepare('SELECT COUNT(*) AS count FROM reviews').get().count && fs.existsSync(reviewsFile)) {
    try {
      const data = JSON.parse(fs.readFileSync(reviewsFile, 'utf8'));
      for (const review of data.reviews ?? []) {
        db.prepare(`INSERT OR IGNORE INTO reviews
          (id, created_at, change_id, test_title, step_title, action_title, action_key, url, route, observation, severity, status, resolved_at, verified_at, agent_note, commit_sha, evidence)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(review.id, review.createdAt, review.changeId ?? null, review.testTitle ?? '', review.stepTitle ?? '', review.actionTitle ?? '', review.actionKey, review.url ?? '', review.route ?? '', review.observation, review.severity ?? 'normal', review.status ?? 'open', review.resolvedAt ?? null, review.verifiedAt ?? null, review.agentNote ?? null, review.commit ?? null, json(review.evidence ?? {}, {}));
      }
    } catch {
    }
  }
}

function rowToChange(row) {
  return {
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    summary: row.summary,
    routes: parse(row.routes),
    tests: parse(row.tests),
    actions: parse(row.actions),
    resolvedAt: row.resolved_at,
  };
}

function rowToReview(row) {
  return {
    id: row.id,
    createdAt: row.created_at,
    changeId: row.change_id,
    testTitle: row.test_title,
    stepTitle: row.step_title,
    actionTitle: row.action_title,
    actionKey: row.action_key,
    url: row.url,
    route: row.route,
    observation: row.observation,
    severity: row.severity,
    status: row.status,
    resolvedAt: row.resolved_at,
    verifiedAt: row.verified_at,
    agentNote: row.agent_note,
    commit: row.commit_sha,
    evidence: parse(row.evidence),
  };
}

function json(value, fallback = []) {
  return JSON.stringify(value ?? fallback);
}

function parse(value) {
  try {
    return JSON.parse(value);
  } catch {
    return [];
  }
}

function slug(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'item';
}

function normalizeActionKey(key) {
  const parts = String(key).split('::');
  if (parts.length < 3)
    return key;
  const testTitle = parts[0].split('› ').pop();
  return `${testTitle}::${parts.slice(1).join('::')}`;
}

function routeMatches(pattern, url) {
  let pathname = url || '';
  try {
    pathname = new URL(url).pathname;
  } catch {
  }
  pathname = pathname.replace(/\/+$/, '') || '/';
  const normalized = (pattern || '').replace(/\/+$/, '') || '/';
  const regex = new RegExp('^' + normalized.split('/').map(part => {
    if (!part)
      return '';
    if (part === '*')
      return '.*';
    if (part.startsWith(':'))
      return '[^/]+';
    return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }).join('/') + '$');
  return regex.test(pathname) || regex.test(pathname.replace(/^\/[a-z]{2}(?=\/|$)/, '') || '/');
}
