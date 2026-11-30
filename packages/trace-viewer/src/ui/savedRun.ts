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

import type { TeleSuiteUpdater } from '@testIsomorphic/teleSuiteUpdater';

// A saved run is a JSONL file of the same report events the test server sends.
// It is produced from a blob report and served next to uiMode.html.

// The tree snapshot contains onConfigure/onProject/onBegin. Using it before the
// live list lets the saved tree render while test discovery is still running.
export async function loadSavedTree(updater: TeleSuiteUpdater): Promise<boolean> {
  try {
    const response = await fetch('./ui-saved-tree.jsonl', { cache: 'no-cache' });
    if (!response.ok)
      return false;
    const messages = (await response.text()).split('\n')
        .filter(line => line.trim())
        .map(line => JSON.parse(line));
    updater.processListReport(messages);
    return true;
  } catch {
    return false;
  }
}

export async function loadSavedRun(updater: TeleSuiteUpdater): Promise<boolean> {
  try {
    const response = await fetch('./ui-saved-run.jsonl', { cache: 'no-cache' });
    if (!response.ok)
      return false;
    const text = await response.text();
    const liveTestIds = new Set((updater.rootSuite?.allTests() || []).map(test => test.id));
    const resultMethods = new Set(['onTestBegin', 'onTestEnd', 'onAttach', 'onStepBegin', 'onStepEnd']);
    for (const line of text.split('\n')) {
      if (!line.trim())
        continue;
      const message = JSON.parse(line);
      if (!resultMethods.has(message.method))
        continue;
      const testId = message.params?.testId ?? message.params?.test?.testId;
      if (testId && !liveTestIds.has(testId))
        continue;
      // Dispatch to the main receiver only. processTestReportEvent also feeds
      // the per-run receiver, which has no test list until a live run starts.
      void (updater as any)._receiver.dispatch(message);
    }
    return true;
  } catch {
    return false;
  }
}
