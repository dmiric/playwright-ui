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

import type { TraceModel } from '@isomorphic/trace/traceModel';

export type AttachmentData = {
  name: string;
  contentType: string;
  file?: string;
  path?: string;
};

export function attachmentURL(model: TraceModel | undefined, attachment: AttachmentData) {
  if (model && attachment.file)
    return model.createRelativeUrl(`file/${attachment.file}`);
  return `file?path=${encodeURIComponent(attachment.path!)}`;
}

export function downloadURL(model: TraceModel | undefined, attachment: AttachmentData) {
  let suffix = attachment.contentType ? `&dn=${encodeURIComponent(attachment.name)}` : '';
  if (attachment.contentType)
    suffix += `&dct=${encodeURIComponent(attachment.contentType)}`;
  return attachmentURL(model, attachment) + suffix;
}

export function imageAttachment<T extends AttachmentData>(attachments: T[] | undefined): T | undefined {
  return attachments?.find(attachment => attachment.contentType.startsWith('image/'));
}

export async function copyImageAttachment(model: TraceModel | undefined, attachment: AttachmentData): Promise<'copied' | 'downloaded'> {
  const download = () => {
    const link = document.createElement('a');
    link.href = downloadURL(model, attachment);
    link.download = attachment.name;
    link.click();
  };

  if (!window.isSecureContext || !navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
    download();
    return 'downloaded';
  }

  try {
    const response = await fetch(attachmentURL(model, attachment));
    if (!response.ok)
      throw new Error(`HTTP ${response.status}`);
    // The attachment response omits a content type, so type the bytes before
    // constructing the ClipboardItem.
    const type = attachment.contentType.startsWith('image/') ? attachment.contentType : 'image/png';
    const blob = new Blob([await response.blob()], { type });
    await navigator.clipboard.write([new ClipboardItem({ [type]: blob })]);
    return 'copied';
  } catch {
    download();
    return 'downloaded';
  }
}
