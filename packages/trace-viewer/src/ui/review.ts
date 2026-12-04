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

export type Coverage = {
  changedRoutes: { changeId: string, route: string, covered: boolean, actions: string[] }[];
  orphanReviews: string[];
};

export function reviewEndpoint(): string {
  try {
    return localStorage.getItem('qa.reviewEndpoint') || 'http://127.0.0.1:4310';
  } catch {
    return 'http://127.0.0.1:4310';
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

export async function resolveReview(id: string, agentNote = ''): Promise<Review> {
  const response = await fetch(reviewEndpoint() + '/reviews/' + encodeURIComponent(id), {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', 'x-pw-serviceworker': 'skip' },
    body: JSON.stringify({ status: 'verified', agentNote }),
  });
  if (!response.ok)
    throw new Error(await response.text() || `Review service returned ${response.status}`);
  return await response.json();
}

export async function fetchCoverage(): Promise<Coverage> {
  const response = await fetch(reviewEndpoint() + '/coverage', { cache: 'no-cache', headers: { 'x-pw-serviceworker': 'skip' } });
  if (!response.ok)
    throw new Error(`Coverage returned ${response.status}`);
  return await response.json();
}

export const reviewsChangedEvent = 'qa-reviews-changed';
