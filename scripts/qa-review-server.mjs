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

// Small local ledger service for UI review observations.
//   node scripts/qa-review-server.mjs --file qa/reviews.json --port 4310

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const options = {
  file: path.join(process.cwd(), 'qa', 'reviews.json'),
  port: 4310,
  host: '127.0.0.1',
};
for (let i = 2; i < process.argv.length; ++i) {
  const arg = process.argv[i];
  if (arg === '--file')
    options.file = path.resolve(process.argv[++i]);
  else if (arg === '--port')
    options.port = Number(process.argv[++i]);
  else if (arg === '--host')
    options.host = process.argv[++i];
  else if (arg === '--help' || arg === '-h') {
    console.log('Usage: qa-review-server.mjs [--file <path>] [--port <port>] [--host <host>]');
    process.exit(0);
  } else {
    throw new Error(`Unknown argument: ${arg}`);
  }
}

function readLedger() {
  if (!fs.existsSync(options.file))
    return { version: 1, reviews: [] };
  const ledger = JSON.parse(fs.readFileSync(options.file, 'utf8'));
  ledger.version ??= 1;
  ledger.reviews ??= [];
  return ledger;
}

function writeLedger(ledger) {
  fs.mkdirSync(path.dirname(options.file), { recursive: true });
  const temp = options.file + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(ledger, null, 2) + '\n');
  fs.renameSync(temp, options.file);
}

function slug(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'review';
}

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
      if (body.length > 1024 * 1024)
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
    'access-control-allow-private-network': 'true',
    });
    response.end();
    return;
  }
  try {
    if (request.method === 'GET' && url.pathname === '/reviews') {
      json(response, 200, readLedger());
      return;
    }
    if (request.method === 'POST' && url.pathname === '/reviews') {
      const body = await readBody(request);
      if (!body.observation || !body.actionKey) {
        json(response, 400, { error: 'observation and actionKey are required' });
        return;
      }
      const ledger = readLedger();
      const now = new Date().toISOString();
      const review = {
        id: `${now.slice(0, 19).replace(/[:T]/g, '-')}-${slug(body.observation)}`,
        createdAt: now,
        testTitle: body.testTitle ?? '',
        stepTitle: body.stepTitle ?? '',
        actionTitle: body.actionTitle ?? '',
        actionKey: body.actionKey,
        url: body.url ?? '',
        observation: body.observation,
        status: 'open',
        resolvedAt: null,
        agentNote: null,
      };
      ledger.reviews.push(review);
      writeLedger(ledger);
      json(response, 201, review);
      return;
    }
    if (request.method === 'PATCH' && url.pathname.startsWith('/reviews/')) {
      const id = decodeURIComponent(url.pathname.slice('/reviews/'.length));
      const body = await readBody(request);
      const ledger = readLedger();
      const review = ledger.reviews.find(review => review.id === id);
      if (!review) {
        json(response, 404, { error: 'review not found' });
        return;
      }
      if (body.status)
        review.status = body.status;
      if (body.status === 'resolved' && !review.resolvedAt)
        review.resolvedAt = new Date().toISOString();
      if (body.agentNote !== undefined)
        review.agentNote = body.agentNote;
      writeLedger(ledger);
      json(response, 200, review);
      return;
    }
    json(response, 404, { error: 'not found' });
  } catch (e) {
    json(response, 500, { error: e instanceof Error ? e.message : String(e) });
  }
});

server.listen(options.port, options.host, () => {
  console.log(`Review ledger: http://${options.host}:${options.port}/reviews`);
  console.log(`File: ${options.file}`);
});
