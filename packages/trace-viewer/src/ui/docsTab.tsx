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

import * as React from 'react';
import type { ActionEntry } from '@isomorphic/trace/entries';
import type * as reporterTypes from 'playwright/types/testReporter';
import { loadTestDocsMap, resolveTestDocsEntry, selectedStepTitle, testDocsKey } from './testDocs';
import type { TestDocsEntry, TestDocsMap } from './testDocs';
import './docsTab.css';

export const DocsTab: React.FunctionComponent<{
  testCase?: reporterTypes.TestCase;
  rootDir?: string;
  actions?: ActionEntry[];
  selectedAction?: ActionEntry;
}> = ({ testCase, rootDir, actions, selectedAction }) => {
  const [map, setMap] = React.useState<TestDocsMap | null>();

  React.useEffect(() => {
    let cancelled = false;
    loadTestDocsMap().then(value => {
      if (!cancelled)
        setMap(value ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (map === undefined)
    return <div className='docs-tab docs-tab-message'>Loading documentation map...</div>;

  if (!testCase)
    return <div className='docs-tab docs-tab-message'>Select a test to see its documentation.</div>;

  if (!map)
    return <div className='docs-tab docs-tab-message'>No documentation map found. Junior Hub copies <code>test-docs.map.json</code> next to <code>uiMode.html</code>.</div>;

  const resolved = resolveTestDocsEntry(map, testCase, rootDir);
  const key = resolved?.key ?? testDocsKey(testCase, rootDir);
  const relativeFile = key.slice(0, key.lastIndexOf('::'));
  const testEntry = resolved?.entry;
  const stepTitle = selectedStepTitle(selectedAction, actions);
  const stepEntry = stepTitle ? testEntry?.steps?.[stepTitle] : undefined;
  const entry: TestDocsEntry | undefined = stepEntry ?? testEntry;

  if (!entry) {
    return <div className='docs-tab docs-tab-gap' data-testid='docs-gap' data-docs-key={key}>
      <div className='docs-tab-gap-title'>No documentation yet</div>
      <div className='docs-tab-gap-file'>{relativeFile}</div>
      <div className='docs-tab-gap-test'>{testCase.title}</div>
      <div className='docs-tab-gap-hint'>Add a <code>{'// @docs docs/...md#anchor'}</code> comment above this test or its steps, then rebuild the map.</div>
    </div>;
  }

  const doc = map.docs[entry.doc];
  return <div className='docs-tab' data-testid='docs-panel' data-docs-key={key}>
    <div className='docs-tab-header'>
      <div className='docs-tab-heading'>{entry.heading}</div>
      <div className='docs-tab-meta'>
        <span className='docs-tab-doc'>{entry.doc}</span>
        <span className='docs-tab-status'>{doc?.status ? `Status: ${doc.status}` : 'Status: not recorded'}</span>
      </div>
      {stepTitle && <div className='docs-tab-step'>{stepEntry ? `Step: ${stepTitle}` : `Step: ${stepTitle} (test-level documentation)`}</div>}
    </div>
    <pre className='docs-tab-section'>{entry.section}</pre>
  </div>;
};
