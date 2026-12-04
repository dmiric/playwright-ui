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
import { fetchCoverage, fetchDiffs, reviewEndpoint, reviewsChangedEvent, setReviewEndpoint, updateReview, useReviews, type Coverage, type Review, type VisualDiff } from './review';

type ReviewFilter = 'all' | 'open' | 'fixed' | 'verified';

export const ReviewsTab: React.FunctionComponent = () => {
  const reviews = useReviews();
  const [filter, setFilter] = React.useState<ReviewFilter>('open');
  const [coverage, setCoverage] = React.useState<Coverage | undefined>();
  const [diffs, setDiffs] = React.useState<VisualDiff[]>([]);
  const [status, setStatus] = React.useState('Loading…');
  const [serviceUrl, setServiceUrl] = React.useState(reviewEndpoint());

  const reloadCoverage = React.useCallback(async () => {
    try {
      const [nextCoverage, nextDiffs] = await Promise.all([fetchCoverage(), fetchDiffs()]);
      setCoverage(nextCoverage);
      setDiffs(nextDiffs);
      setStatus('');
    } catch {
      setStatus('Review service unavailable');
    }
  }, []);

  React.useEffect(() => {
    void reloadCoverage();
    const listener = () => void reloadCoverage();
    window.addEventListener(reviewsChangedEvent, listener);
    return () => window.removeEventListener(reviewsChangedEvent, listener);
  }, [reloadCoverage]);

  React.useEffect(() => {
    if (!status && reviews.length)
      setStatus('');
  }, [reviews.length, status]);

  const counts = React.useMemo(() => {
    const result = { open: 0, acknowledged: 0, fixed: 0, verified: 0, wontfix: 0 };
    for (const review of reviews)
      ++result[review.status as keyof typeof result];
    return result;
  }, [reviews]);

  const visible = reviews.filter(review => {
    if (filter === 'all')
      return true;
    if (filter === 'open')
      return review.status === 'open' || review.status === 'acknowledged';
    return review.status === filter;
  });

  const update = async (review: Review, next: Review['status']) => {
    try {
      await updateReview(review.id, { status: next });
    } catch {
      setStatus('Could not update review');
    }
  };

  return <div className='reviews-tab'>
    <div className='reviews-tab-header'>
      <span className='reviews-tab-title'>Review ledger</span>
      <span className='reviews-tab-status'>{counts.open + counts.acknowledged + counts.fixed} open · {reviews.length} total</span>
      <div className='spacer'></div>
      <div className='reviews-filters'>
        {(['open', 'fixed', 'verified', 'all'] as ReviewFilter[]).map(value => <button key={value} className={filter === value ? 'review-filter active' : 'review-filter'} onClick={() => setFilter(value)}>{value}</button>)}
      </div>
    </div>
    {status && <div className='reviews-tab-status'>{status}</div>}
    {status === 'Review service unavailable' && <div className='reviews-service-config'>
      <span className='reviews-tab-status'>Review service URL</span>
      <input value={serviceUrl} onChange={e => setServiceUrl(e.target.value)} />
      <button className='review-save' onClick={() => { setReviewEndpoint(serviceUrl); window.location.reload(); }}>Use</button>
    </div>}
    {coverage?.changedRoutes.some(route => !route.covered) && <div className='reviews-coverage'>
      <div className='reviews-tab-title'>Changes without journey coverage</div>
      {coverage.changedRoutes.filter(route => !route.covered).map(route => <div className='reviews-tab-status' key={route.changeId + route.route}>{route.route} · {route.changeId}</div>)}
    </div>}
    {!!diffs.length && <div className='reviews-coverage'>
      <div className='reviews-tab-title'>Screenshot changes</div>
      {diffs.map(diff => <div className='reviews-tab-status' key={diff.actionKey}>{diff.url || diff.actionKey}</div>)}
    </div>}
    {!!coverage?.orphanReviews.length && <div className='reviews-coverage'>
      <div className='reviews-tab-title'>Reviews whose action is gone</div>
      <div className='reviews-tab-status'>{coverage.orphanReviews.join(', ')}</div>
    </div>}
    {visible.length === 0 && <div className='reviews-tab-status'>No {filter === 'all' ? '' : filter} observations.</div>}
    {visible.map(review => <div className='review-row' key={review.id}>
      <div className='review-row-meta'>
        <span className='review-row-url'>{review.url || 'no page URL'}</span>
        <span>{review.actionKey}</span>
        {review.changeId && <span>change: {review.changeId}</span>}
      </div>
      <div className='review-row-observation'>{review.observation}</div>
      <div className='review-row-actions'>
        <span className={review.status === 'verified' || review.status === 'wontfix' ? 'review-row-resolved' : 'review-row-open'}>{review.status}</span>
        {(review.status === 'open' || review.status === 'acknowledged' || review.status === 'fixed') && <button className='review-save' onClick={() => void update(review, 'verified')}>Verify</button>}
        {review.status !== 'verified' && review.status !== 'wontfix' && <button className='review-save' onClick={() => void update(review, 'wontfix')}>Wont fix</button>}
        {review.agentNote && <span className='review-row-meta'>agent: {review.agentNote}</span>}
        {review.commit && <span className='review-row-meta'>commit: {review.commit}</span>}
      </div>
    </div>)}
  </div>;
};
