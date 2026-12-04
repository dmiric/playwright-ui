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

export type Review = {
  id: string;
  createdAt: string;
  testTitle: string;
  stepTitle: string;
  actionTitle: string;
  actionKey: string;
  url: string;
  observation: string;
  status: 'open' | 'acknowledged' | 'fixed' | 'verified' | 'wontfix';
  severity?: string;
  resolvedAt?: string | null;
  verifiedAt?: string | null;
  agentNote?: string | null;
  commit?: string | null;
  changeId?: string | null;
  evidence?: Record<string, unknown>;
};

export type ReviewInput = {
  testTitle: string;
  stepTitle: string;
  actionTitle: string;
  actionKey: string;
  url: string;
  observation: string;
  severity?: string;
  changeId?: string | null;
  evidence?: Record<string, unknown>;
};

export type VisualDiff = {
  actionKey: string;
  url: string;
  previousRun: string;
  currentRun: string;
  previousHash: string;
  currentHash: string;
};

export type Coverage = {
  changedRoutes: { changeId: string, route: string, covered: boolean, actions: string[] }[];
  orphanReviews: string[];
};

export function reviewEndpoint(): string {
  try {
    const configured = localStorage.getItem('qa.reviewEndpoint');
    if (configured)
      return configured;
  } catch {
  }
  const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (location.protocol === 'https:' && !local)
    return location.origin + '/qa';
  return 'http://127.0.0.1:4310';
}

export function setReviewEndpoint(value: string) {
  try {
    if (value.trim())
      localStorage.setItem('qa.reviewEndpoint', value.trim());
    else
      localStorage.removeItem('qa.reviewEndpoint');
  } catch {
  }
}

export async function fetchReviews(): Promise<Review[]> {
  const response = await fetch(reviewEndpoint() + '/reviews', { cache: 'no-cache', headers: { 'x-pw-serviceworker': 'skip' } });
  if (!response.ok)
    throw new Error(`Review ledger returned ${response.status}`);
  const body = await response.json();
  return body.reviews ?? [];
}

export async function saveReview(input: ReviewInput): Promise<Review> {
  const response = await fetch(reviewEndpoint() + '/reviews', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-pw-serviceworker': 'skip' },
    body: JSON.stringify(input),
  });
  if (!response.ok)
    throw new Error(await response.text() || `Review service returned ${response.status}`);
  return await response.json();
}

export async function updateReview(id: string, patch: { status?: string, agentNote?: string, commit?: string }): Promise<Review> {
  const response = await fetch(reviewEndpoint() + '/reviews/' + encodeURIComponent(id), {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', 'x-pw-serviceworker': 'skip' },
    body: JSON.stringify(patch),
  });
  if (!response.ok)
    throw new Error(await response.text() || `Review service returned ${response.status}`);
  return await response.json();
}

export async function resolveReview(id: string, agentNote = ''): Promise<Review> {
  return updateReview(id, { status: 'verified', agentNote });
}

export async function fetchDiffs(): Promise<VisualDiff[]> {
  const response = await fetch(reviewEndpoint() + '/diffs', { cache: 'no-cache', headers: { 'x-pw-serviceworker': 'skip' } });
  if (!response.ok)
    throw new Error(`Diffs returned ${response.status}`);
  return (await response.json()).diffs ?? [];
}

export async function fetchCoverage(): Promise<Coverage> {
  const response = await fetch(reviewEndpoint() + '/coverage', { cache: 'no-cache', headers: { 'x-pw-serviceworker': 'skip' } });
  if (!response.ok)
    throw new Error(`Coverage returned ${response.status}`);
  return await response.json();
}

export const reviewsChangedEvent = 'qa-reviews-changed';

export function useDiffs(): VisualDiff[] {
  const [diffs, setDiffs] = React.useState<VisualDiff[]>([]);
  React.useEffect(() => {
    let cancelled = false;
    const reload = () => {
      fetchDiffs().then(next => {
        if (!cancelled)
          setDiffs(next);
      }).catch(() => {});
    };
    reload();
    window.addEventListener(reviewsChangedEvent, reload);
    return () => {
      cancelled = true;
      window.removeEventListener(reviewsChangedEvent, reload);
    };
  }, []);
  return diffs;
}

export function useReviews(): Review[] {
  const [reviews, setReviews] = React.useState<Review[]>([]);
  React.useEffect(() => {
    let cancelled = false;
    const reload = () => {
      fetchReviews().then(next => {
        if (!cancelled)
          setReviews(next);
      }).catch(() => {});
    };
    reload();
    window.addEventListener(reviewsChangedEvent, reload);
    return () => {
      cancelled = true;
      window.removeEventListener(reviewsChangedEvent, reload);
    };
  }, []);
  return reviews;
}

export function isOpenReview(review: Review): boolean {
  return review.status !== 'verified' && review.status !== 'wontfix';
}

export function reviewMatchesTest(review: Review, title: string): boolean {
  return review.testTitle === title || review.testTitle.endsWith('› ' + title) || review.testTitle.includes(title);
}

export function openReviewsForStep(reviews: Review[], testTitle: string, stepTitle: string): Review[] {
  return reviews.filter(review => isOpenReview(review) && review.stepTitle === stepTitle && reviewMatchesTest(review, testTitle));
}
