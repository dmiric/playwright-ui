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

// SQLite-backed QA service for changes, reviews, coverage and run actions.
//   node scripts/qa-review-server.mjs --db qa/qa.db --port 4310

import http from 'node:http';
import path from 'node:path';
import {
  appendChange,
  appendReview,
  coverage,
  visualDiffs,
  defaultDbPath,
  listActions,
  listChanges,
  listReviews,
  openQaDb,
  recordRun,
  resolveChange,
  updateReview,
} from './qa-db.mjs';

const options = {
  db: defaultDbPath(),
  port: 4310,
  host: '127.0.0.1',
};
for (let i = 2; i < process.argv.length; ++i) {
  const arg = process.argv[i];
  if (arg === '--db')
    options.db = path.resolve(process.argv[++i]);
  else if (arg === '--port')
    options.port = Number(process.argv[++i]);
  else if (arg === '--host')
    options.host = process.argv[++i];
  else if (arg === '--help' || arg === '-h') {
    console.log('Usage: qa-review-server.mjs [--db <path>] [--port <port>] [--host <host>]');
    process.exit(0);
  } else {
    throw new Error(`Unknown argument: ${arg}`);
  }
}

const db = openQaDb(options.db);

function json(response, status, body) {
  const data = JSON.stringify(body);
  response.writeHead(status, {
    'content-type': 'application/json',
    'content-length': Buffer.byteLength(data),
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, PATCH, OPTIONS',
    'access-control-allow-headers': 'content-type, x-pw-serviceworker',
    'access-control-allow-private-network': 'true',
  });
  response.end(data);
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = '';
    request.on('data', chunk => {
      body += chunk;
      if (body.length > 2 * 1024 * 1024)
        reject(new Error('Request body too large'));
    });
    request.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });
    request.on('error', reject);
  });
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  if (request.method === 'OPTIONS') {
    response.writeHead(204, {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, POST, PATCH, OPTIONS',
      'access-control-allow-headers': 'content-type, x-pw-serviceworker',
      'access-control-allow-private-network': 'true',
    });
    response.end();
    return;
  }
  try {
    let pathname = url.pathname;
    if (pathname === '/qa' || pathname.startsWith('/qa/'))
      pathname = pathname.slice(3) || '/';
    if (request.method === 'GET' && pathname === '/reviews') {
      const reviews = listReviews(db, {
        status: url.searchParams.get('status') ?? undefined,
        open: url.searchParams.get('open') === '1',
        url: url.searchParams.get('url') ?? undefined,
        actionKey: url.searchParams.get('actionKey') ?? undefined,
      });
      json(response, 200, { version: 1, reviews });
      return;
    }
    if (request.method === 'POST' && pathname === '/reviews') {
      const body = await readBody(request);
      if (!body.observation || !body.actionKey) {
        json(response, 400, { error: 'observation and actionKey are required' });
        return;
      }
      json(response, 201, appendReview(db, body));
      return;
    }
    if (request.method === 'PATCH' && pathname.startsWith('/reviews/')) {
      const id = decodeURIComponent(pathname.slice('/reviews/'.length));
      json(response, 200, updateReview(db, id, await readBody(request)));
      return;
    }
    if (request.method === 'GET' && pathname === '/changes') {
      json(response, 200, { version: 1, changes: listChanges(db, { status: url.searchParams.get('status') ?? undefined }) });
      return;
    }
    if (request.method === 'POST' && pathname === '/changes') {
      json(response, 201, appendChange(db, await readBody(request)));
      return;
    }
    if (request.method === 'PATCH' && pathname.startsWith('/changes/')) {
      const id = decodeURIComponent(pathname.slice('/changes/'.length));
      json(response, 200, resolveChange(db, id));
      return;
    }
    if (request.method === 'GET' && pathname === '/coverage') {
      json(response, 200, coverage(db));
      return;
    }
    if (request.method === 'GET' && pathname === '/diffs') {
      json(response, 200, { diffs: visualDiffs(db) });
      return;
    }
    if (request.method === 'GET' && pathname === '/actions') {
      json(response, 200, { actions: listActions(db, url.searchParams.get('runId') ?? undefined) });
      return;
    }
    if (request.method === 'POST' && pathname === '/runs') {
      const body = await readBody(request);
      json(response, 201, { id: recordRun(db, body) });
      return;
    }
    json(response, 404, { error: 'not found' });
  } catch (e) {
    json(response, 500, { error: e instanceof Error ? e.message : String(e) });
  }
});

server.listen(options.port, options.host, () => {
  console.log(`QA service: http://${options.host}:${options.port}`);
  console.log(`SQLite: ${options.db}`);
});
