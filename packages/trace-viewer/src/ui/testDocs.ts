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

import type { ActionEntry } from '@isomorphic/trace/entries';
import type * as reporterTypes from 'playwright/types/testReporter';

export type TestDocsSection = {
  doc: string;
  anchor: string;
  heading: string;
  section: string;
};

export type TestDocsEntry = TestDocsSection & {
  steps?: Record<string, TestDocsSection>;
};

export type TestDocsMap = {
  generated?: string;
  docs: Record<string, { title?: string; status?: string }>;
  tests: Record<string, TestDocsEntry>;
};

let cachedMap: Promise<TestDocsMap | undefined> | undefined;

export function loadTestDocsMap(): Promise<TestDocsMap | undefined> {
  cachedMap ??= fetch('./test-docs.map.json', { cache: 'no-cache' })
      .then(response => response.ok ? response.json() as Promise<TestDocsMap> : undefined)
      .then(map => map && typeof map.tests === 'object' && typeof map.docs === 'object' ? map : undefined)
      .catch(() => undefined);
  return cachedMap;
}

export function testDocsKey(testCase: reporterTypes.TestCase, rootDir?: string): string {
  let file = testCase.location.file.replace(/\\/g, '/');
  if (rootDir) {
    const root = rootDir.replace(/\\/g, '/').replace(/\/+$/, '');
    if (file === root)
      file = '';
    else if (file.startsWith(root + '/'))
      file = file.slice(root.length + 1);
  }
  file = file.replace(/^\.?\//, '');
  return `${file}::${testCase.title}`;
}

export function resolveTestDocsEntry(map: TestDocsMap, testCase: reporterTypes.TestCase, rootDir?: string): { key: string, entry: TestDocsEntry } | undefined {
  const exact = testDocsKey(testCase, rootDir);
  if (map.tests[exact])
    return { key: exact, entry: map.tests[exact] };

  // Map keys are relative to the Playwright test directory. The UI knows the
  // absolute file and the config root, not the test directory, so match the
  // longest key that is a path suffix of the test file.
  const file = testCase.location.file.replace(/\\/g, '/');
  let best: { key: string, entry: TestDocsEntry } | undefined;
  let bestFileLength = 0;
  for (const [key, entry] of Object.entries(map.tests)) {
    const separator = key.lastIndexOf('::');
    if (separator < 0 || key.slice(separator + 2) !== testCase.title)
      continue;
    const keyFile = key.slice(0, separator).replace(/\\/g, '/');
    if (file !== keyFile && !file.endsWith('/' + keyFile))
      continue;
    if (keyFile.length > bestFileLength) {
      best = { key, entry };
      bestFileLength = keyFile.length;
    }
  }
  return best;
}

export function selectedStepTitle(selected: ActionEntry | undefined, actions: ActionEntry[] | undefined): string | undefined {
  let current = selected;
  while (current) {
    if (current.class === 'Test' && current.method === 'test.step')
      return current.title || undefined;
    const parentId = current.parentId;
    current = parentId ? actions?.find(action => action.callId === parentId) : undefined;
  }
  return undefined;
}
