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
import type { TraceModel } from '@isomorphic/trace/traceModel';
import { ToolbarButton } from '@web/components/toolbarButton';
import { findQaStepId, findQaStepUrl } from './qa';
import { useQa } from './qaContext';
import { reviewsChangedEvent, saveReview } from './review';
import './reviewPane.css';

function resolveReviewStep(model: TraceModel | undefined, action: ActionEntry | undefined, qa: ReturnType<typeof useQa>, testTitle: string): ActionEntry | undefined {
  if (!model || !action)
    return undefined;
  const byCall = new Map(model.actions.map(candidate => [candidate.callId, candidate]));
  let current: ActionEntry | undefined = action;
  const seen = new Set<string>();
  let nearestStep: ActionEntry | undefined;
  while (current && !seen.has(current.callId)) {
    seen.add(current.callId);
    if (current.class === 'Test' && current.method === 'test.step') {
      nearestStep = current;
      break;
    }
    current = (current.parentId ? byCall.get(current.parentId) : undefined) ?? (current.stepId ? byCall.get(current.stepId) : undefined);
  }
  if (!nearestStep)
    return undefined;
  if (findQaStepId(qa, testTitle, nearestStep.title ?? ''))
    return nearestStep;
  const start = action.startTime ?? Number.POSITIVE_INFINITY;
  const previousQaStep = model.actions
      .filter(candidate => candidate.class === 'Test' && candidate.method === 'test.step' && (candidate.startTime ?? Number.POSITIVE_INFINITY) <= start && findQaStepId(qa, testTitle, candidate.title ?? ''))
      .sort((a, b) => (b.startTime ?? 0) - (a.startTime ?? 0))[0];
  return previousQaStep ?? nearestStep;
}

export const ReviewPane: React.FunctionComponent<{
  action: ActionEntry | undefined;
  model: TraceModel | undefined;
  onOpenReviews: () => void;
}> = ({ action, model, onOpenReviews }) => {
  const qa = useQa();
  const [expanded, setExpanded] = React.useState<boolean>(() => {
    const stored = localStorage.getItem('qa.reviewPaneOpen');
    return stored ? stored === 'true' : window.innerWidth >= 700;
  });
  const [observation, setObservation] = React.useState('');
  const [url, setUrl] = React.useState('');
  const [status, setStatus] = React.useState('');
  const [severity, setSeverity] = React.useState('normal');
  const [saving, setSaving] = React.useState(false);

  const testTitle = model?.title ?? '';
  const step = React.useMemo(() => resolveReviewStep(model, action, qa, testTitle), [model, action, qa, testTitle]);
  const stepTitle = step?.title ?? action?.title ?? '';
  const actionId = findQaStepId(qa, testTitle, stepTitle);
  const actionKey = `${testTitle}::${stepTitle}::${actionId ?? stepTitle}`;
  const selectedUrl = findQaStepUrl(qa, testTitle, stepTitle) ?? '';

  React.useEffect(() => {
    setUrl(selectedUrl);
    setStatus('');
    try {
      setObservation(localStorage.getItem('qa.reviewDraft:' + actionKey) ?? '');
    } catch {
      setObservation('');
    }
  }, [actionKey, selectedUrl]);

  React.useEffect(() => {
    localStorage.setItem('qa.reviewPaneOpen', expanded ? 'true' : 'false');
  }, [expanded]);

  const updateDraft = (value: string) => {
    setObservation(value);
    try {
      if (value)
        localStorage.setItem('qa.reviewDraft:' + actionKey, value);
      else
        localStorage.removeItem('qa.reviewDraft:' + actionKey);
    } catch {
    }
  };

  const save = async () => {
    if (!action || !step || !observation.trim() || saving)
      return;
    setSaving(true);
    setStatus('Saving…');
    try {
      const screenshot = action.attachments?.find(attachment => attachment.contentType.startsWith('image/'));
      await saveReview({
        testTitle,
        stepTitle,
        actionTitle: step.title ?? '',
        actionKey,
        url,
        observation: observation.trim(),
        severity,
        evidence: {
          traceUri: model?.traceUri,
          callId: action.callId,
          stepTitle,
          attachments: action.attachments?.map(attachment => ({ name: attachment.name, contentType: attachment.contentType })) ?? [],
          screenshotPath: screenshot?.path,
          screenshotName: screenshot?.name,
        },
      });
      updateDraft('');
      setStatus('Saved');
      window.dispatchEvent(new Event(reviewsChangedEvent));
    } catch (e) {
      setStatus('Not saved: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setSaving(false);
    }
  };

  return <div className={`review-pane ${expanded ? 'expanded' : 'collapsed'}`} data-testid='review-pane'>
    <div className='review-pane-header' onClick={event => {
      if ((event.target as HTMLElement).closest('button'))
        return;
      setExpanded(!expanded);
    }}>
      <span className='codicon codicon-comment-discussion' />
      <span className='review-pane-title'>Review</span>
      {!expanded && <span className='review-pane-summary'>{step ? `${step.title} · ${url || 'no page URL'}` : 'Select an action'}</span>}
      <div className='spacer' />
      <ToolbarButton title='All reviews' icon='list-flat' onClick={onOpenReviews} />
      <ToolbarButton
        title={expanded ? 'Minimize review pane' : 'Maximize review pane'}
        icon={expanded ? 'chevron-down' : 'chevron-up'}
        onClick={() => setExpanded(!expanded)}
        testId='review-pane-toggle'
      />
    </div>
    {expanded && <div className='review-pane-body'>
      {step ? <>
        <div className='review-target'>{step.title}{url ? <> · <a href={url} target='_blank' rel='noreferrer'>{url}</a></> : null}</div>
        <select className='review-severity' value={severity} onChange={e => setSeverity(e.target.value)} aria-label='Severity'>
          <option value='low'>Low</option>
          <option value='normal'>Normal</option>
          <option value='high'>High</option>
          <option value='blocker'>Blocker</option>
        </select>
        <textarea
          className='review-observation'
          placeholder='What did you observe on this page?'
          value={observation}
          onChange={e => updateDraft(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              void save();
            }
          }}
        />
        <div className='review-actions'>
          <button className='review-save' disabled={!observation.trim() || saving} onClick={() => void save()}>Save observation</button>
          <span className='review-status'>{status}</span>
        </div>
      </> : <div className='review-empty'>Select an action to write a review.</div>}
    </div>}
  </div>;
};
