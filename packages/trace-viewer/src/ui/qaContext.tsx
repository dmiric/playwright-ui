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
import { loadQaState, markQaOpened, type QaStateData } from './qa';

export type QaContextValue = QaStateData & {
  markTestOpened: (key: string) => void;
  markStepOpened: (key: string) => void;
};

const emptyState: QaStateData = { tests: new Map(), steps: new Map(), urls: new Map(), actionIds: new Map() };
export const QaContext = React.createContext<QaContextValue | undefined>(undefined);

export const QaProvider: React.FunctionComponent<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = React.useState<QaStateData>(emptyState);

  React.useEffect(() => {
    let cancelled = false;
    loadQaState().then(data => {
      if (!cancelled)
        setState(data);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const value = React.useMemo<QaContextValue>(() => ({
    ...state,
    markTestOpened: (key: string) => setState(current => markQaOpened('test', key, current)),
    markStepOpened: (key: string) => setState(current => markQaOpened('step', key, current)),
  }), [state]);

  return <QaContext.Provider value={value}>{children}</QaContext.Provider>;
};

export function useQa(): QaContextValue | undefined {
  return React.useContext(QaContext);
}
