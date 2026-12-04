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

export type QaChange = {
  id?: string;
  summary?: string;
  createdAt?: string;
  updatedAt?: string;
  resolvedAt?: string | null;
  routes?: string[];
  tests?: string[];
  actions?: string[];
};

export type QaManifest = {
  updatedAt?: string;
  changes?: QaChange[];
};

export type QaTestMark = {
  updated: boolean;
  isNew: boolean;
  reason?: string;
  opened: boolean;
};

export type QaStepMark = QaTestMark;

export type QaStateData = {
  tests: Map<string, QaTestMark>;
  steps: Map<string, QaStepMark>;
  urls: Map<string, string>;
  actionIds: Map<string, string>;
};

type ParsedStep = {
  key: string;
  title: string;
  url?: string;
  actionId?: string;
};

type ParsedTest = {
  key: string;
  title: string;
  file: string;
  tags: string[];
  steps: Map<string, ParsedStep>;
};

export function qaTestKey(file: string, title: string): string {
  const normalized = file.replace(/\\/g, '/').replace(/^.*?\/tests\/(?:e2e\/)?/, '').replace(/^tests\/(?:e2e\/)?/, '');
  return `${normalized}::${title}`;
}

export function findQaStepMark(state: QaStateData, modelTitle: string, stepTitle: string): { key: string; mark: QaStepMark } | undefined {
  const exactKey = `${modelTitle}::${stepTitle}`;
  const exact = state.steps.get(exactKey);
  if (exact)
    return { key: exactKey, mark: exact };
  for (const [key, mark] of state.steps) {
    const index = key.lastIndexOf('::');
    if (index === -1 || key.slice(index + 2) !== stepTitle)
      continue;
    const testTitle = key.slice(0, index);
    if (modelTitle === testTitle || modelTitle.endsWith('› ' + testTitle) || modelTitle.includes(testTitle))
      return { key, mark };
  }
  return undefined;
}

export function findQaStepUrl(state: QaStateData | undefined, modelTitle: string, stepTitle: string): string | undefined {
  if (!state)
    return undefined;
  const exact = state.urls.get(`${modelTitle}::${stepTitle}`);
  if (exact)
    return exact;
  for (const [key, url] of state.urls) {
    const index = key.lastIndexOf('::');
    if (index === -1 || key.slice(index + 2) !== stepTitle)
      continue;
    const testTitle = key.slice(0, index);
    if (modelTitle === testTitle || modelTitle.endsWith('› ' + testTitle) || modelTitle.includes(testTitle))
      return url;
  }
  return undefined;
}

export function findQaStepId(state: QaStateData | undefined, modelTitle: string, stepTitle: string): string | undefined {
  if (!state)
    return undefined;
  const exact = state.actionIds.get(`${modelTitle}::${stepTitle}`);
  if (exact)
    return exact;
  for (const [key, id] of state.actionIds) {
    const index = key.lastIndexOf('::');
    if (index === -1 || key.slice(index + 2) !== stepTitle)
      continue;
    const testTitle = key.slice(0, index);
    if (modelTitle === testTitle || modelTitle.endsWith('› ' + testTitle) || modelTitle.includes(testTitle))
      return id;
  }
  return undefined;
}

export async function loadQaState(): Promise<QaStateData> {
  const opened = readJson<Record<string, string>>('qa.opened', {});
  const previous = readJson<{ tests: string[], steps: string[] } | undefined>('qa.index', undefined);
  const manifest = await fetchJson<QaManifest>('./ui-qa-changes.json');
  const report = await fetchText('./ui-saved-run.jsonl');
  const parsed = report ? parseReport(report) : new Map<string, ParsedTest>();

  const changes = (manifest?.changes ?? []).filter(change => !change.resolvedAt);
  const fallbackTime = manifest?.updatedAt;
  const tests = new Map<string, QaTestMark>();
  const steps = new Map<string, QaStepMark>();
  const urls = new Map<string, string>();
  const actionIds = new Map<string, string>();
  const previousTests = new Set(previous?.tests ?? []);
  const previousSteps = new Set(previous?.steps ?? []);
  const currentTests: string[] = [];
  const currentSteps: string[] = [];

  for (const test of parsed.values()) {
    currentTests.push(test.key);
    const explicitTest = newestChange(changes, change => matchesTest(change, test), fallbackTime);
    let testReason = explicitTest?.change.summary;
    let testTime = explicitTest?.time;
    let testUpdated = explicitTest ? changedAfter(testTime, opened[`test:${test.key}`]) : false;

    for (const step of test.steps.values()) {
      const stepKey = `${test.title}::${step.title}`;
      currentSteps.push(stepKey);
      if (step.url)
        urls.set(stepKey, step.url);
      if (step.actionId)
        actionIds.set(stepKey, step.actionId);
      const openedAt = opened[`step:${stepKey}`];
      const stepChange = newestChange(changes, change => {
        return !!change.routes?.some(route => step.url && routeMatches(route, step.url))
          || !!change.actions?.some(action => action === step.title || action === stepKey || action === `${test.title}::${step.title}`);
      }, fallbackTime);
      const change = stepChange ?? explicitTest;
      const reason = change?.change.summary;
      const isNew = !!previous && !previousSteps.has(stepKey);
      const updated = !!change && changedAfter(change.time, openedAt);
      if (reason && (!testReason || (change!.time ?? 0) >= (testTime ?? 0))) {
        testReason = reason;
        testTime = change!.time;
      }
      if (updated || isNew) {
        steps.set(stepKey, { updated, isNew, reason, opened: !!openedAt });
        testUpdated = testUpdated || updated;
      }
    }

    const isNew = !!previous && !previousTests.has(test.key);
    if (testUpdated || isNew)
      tests.set(test.key, { updated: testUpdated, isNew, reason: testReason ?? 'Test changed', opened: !!opened[`test:${test.key}`] });
  }

  writeJson('qa.index', { tests: currentTests, steps: currentSteps });
  return { tests, steps, urls, actionIds };
}

export function markQaOpened(kind: 'test' | 'step', key: string, state: QaStateData): QaStateData {
  const opened = readJson<Record<string, string>>('qa.opened', {});
  opened[`${kind}:${key}`] = new Date().toISOString();
  writeJson('qa.opened', opened);
  const next: QaStateData = {
    tests: new Map(state.tests),
    steps: new Map(state.steps),
    urls: new Map(state.urls),
    actionIds: new Map(state.actionIds),
  };
  const map = kind === 'test' ? next.tests : next.steps;
  const mark = map.get(key);
  if (!mark || mark.opened)
    return state;
  map.set(key, { ...mark, opened: true });
  return next;
}

function parseReport(text: string): Map<string, ParsedTest> {
  const messages = text.split('\n').filter(Boolean).map(line => JSON.parse(line));
  const tests = new Map<string, ParsedTest>();
  const testsById = new Map<string, string>();

  const visitSuite = (suite: any) => {
    for (const entry of suite.entries || []) {
      if (entry.testId) {
        const key = qaTestKey(entry.location?.file ?? '', entry.title);
        tests.set(key, {
          key,
          title: entry.title,
          file: entry.location?.file ?? '',
          tags: entry.tags ?? [],
          steps: new Map(),
        });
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
      const test = tests.get(testsById.get(message.params.testId) ?? '');
      if (test)
        test.steps.set(message.params.step.title, { key: `${test.title}::${message.params.step.title}`, title: message.params.step.title });
    }
  }
  for (const message of messages) {
    if (message.method !== 'onAttach')
      continue;
    const test = tests.get(testsById.get(message.params.testId) ?? '');
    if (!test)
      continue;
    for (const attachment of message.params.attachments || []) {
      if (attachment.name !== '_qa' || !attachment.base64)
        continue;
      try {
        const body = JSON.parse(atob(attachment.base64));
        const step = test.steps.get(body.step);
        if (step && body.url)
          step.url = body.url;
        if (step && body.actionId)
          step.actionId = body.actionId;
      } catch {
      }
    }
  }
  return tests;
}

function newestChange(changes: QaChange[], predicate: (change: QaChange) => boolean, fallbackTime?: string): { change: QaChange, time: number | undefined } | undefined {
  let newest: { change: QaChange, time: number | undefined } | undefined;
  for (const change of changes) {
    if (!predicate(change))
      continue;
    const value = change.updatedAt ?? change.createdAt ?? fallbackTime;
    const time = value ? new Date(value).getTime() : undefined;
    if (!newest || (time ?? 0) >= (newest.time ?? 0))
      newest = { change, time };
  }
  return newest;
}

function changedAfter(time: number | undefined, openedAt: string | undefined): boolean {
  if (!openedAt || time === undefined)
    return true;
  return time > new Date(openedAt).getTime();
}

function matchesTest(change: QaChange, test: ParsedTest): boolean {
  return !!change.tests?.some(value => value === test.key || value === test.title || value === test.file);
}

function routeMatches(pattern: string, url: string): boolean {
  let pathname: string;
  try {
    pathname = new URL(url).pathname;
  } catch {
    pathname = url;
  }
  pathname = pathname.replace(/\/+$/, '') || '/';
  const normalizedPattern = pattern.replace(/\/+$/, '') || '/';
  const regex = new RegExp('^' + normalizedPattern
      .split('/')
      .map(part => {
        if (!part)
          return '';
        if (part === '*')
          return '.*';
        if (part.startsWith(':'))
          return '[^/]+';
        return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      })
      .join('/') + '$');
  if (regex.test(pathname))
    return true;
  const withoutLocale = pathname.replace(/^\/[a-z]{2}(?=\/|$)/, '') || '/';
  return regex.test(withoutLocale);
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) as T : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
  }
}

async function fetchJson<T>(url: string): Promise<T | undefined> {
  try {
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok)
      return undefined;
    return await response.json() as T;
  } catch {
    return undefined;
  }
}

async function fetchText(url: string): Promise<string | undefined> {
  try {
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok)
      return undefined;
    return await response.text();
  } catch {
    return undefined;
  }
}
