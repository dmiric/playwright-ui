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
import { fetchCoverage, fetchReviews, resolveReview, reviewsChangedEvent, type Coverage, type Review } from './review';

export const ReviewsTab: React.FunctionComponent = () => {
  const [reviews, setReviews] = React.useState<Review[]>([]);
  const [status, setStatus] = React.useState('Loading…');
  const [coverage, setCoverage] = React.useState<Coverage | undefined>();

  const reload = React.useCallback(async () => {
    try {
      const [next, nextCoverage] = await Promise.all([fetchReviews(), fetchCoverage()]);
      setReviews(next);
      setCoverage(nextCoverage);
      setStatus(`${next.filter(review => review.status !== 'verified' && review.status !== 'wontfix').length} open · ${next.length} total`);
    } catch (e) {
      setStatus('Review service unavailable');
    }
  }, []);

  React.useEffect(() => {
    void reload();
    const listener = () => void reload();
    window.addEventListener(reviewsChangedEvent, listener);
    return () => window.removeEventListener(reviewsChangedEvent, listener);
  }, [reload]);

  return <div className='reviews-tab'>
    <div className='reviews-tab-header'>
      <span className='reviews-tab-title'>Review ledger</span>
      <span className='reviews-tab-status'>{status}</span>
    </div>
    {reviews.length === 0 && status !== 'Loading…' && <div className='reviews-tab-status'>No observations yet.</div>}
    {coverage?.changedRoutes.some(route => !route.covered) && <div className='reviews-coverage'>
      <div className='reviews-tab-title'>Changes without journey coverage</div>
      {coverage.changedRoutes.filter(route => !route.covered).map(route => <div className='reviews-tab-status' key={route.changeId + route.route}>{route.route} · {route.changeId}</div>)}
    </div>}
    {!!coverage?.orphanReviews.length && <div className='reviews-coverage'>
      <div className='reviews-tab-title'>Reviews whose action is gone</div>
      <div className='reviews-tab-status'>{coverage.orphanReviews.join(', ')}</div>
    </div>}
    {reviews.map(review => <div className='review-row' key={review.id}>
      <div className='review-row-meta'>
        <span className='review-row-url'>{review.url || 'no page URL'}</span>
        <span>{review.actionKey}</span>
        {review.changeId && <span>change: {review.changeId}</span>}
      </div>
      <div className='review-row-observation'>{review.observation}</div>
      <div className='review-row-actions'>
        {review.status === 'verified' || review.status === 'wontfix' ? <span className='review-row-resolved'>{review.status}</span> : <span className='review-row-open'>{review.status}</span>}
        {review.status !== 'verified' && review.status !== 'wontfix' && <button className='review-save' onClick={async () => {
          try {
            await resolveReview(review.id);
            await reload();
          } catch {
            setStatus('Could not resolve review');
          }
        }}>Verify</button>}
        {review.agentNote && <span className='review-row-meta'>agent: {review.agentNote}</span>}
        {review.commit && <span className='review-row-meta'>commit: {review.commit}</span>}
      </div>
    </div>)}
  </div>;
};
