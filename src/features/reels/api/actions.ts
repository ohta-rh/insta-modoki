'use server';

import { headers } from 'next/headers';
import { failure } from '../../../shared/action';
import type { ErrorBody } from '../../../shared/errors';
import type { Page } from '../../post';
import type { ReelView } from '../model/reel-view';
import { createReel } from './create-reel';
import { listReels } from './list-reels';
import { requestReelVideoUpload } from './request-reel-video-upload';

export type RequestReelVideoUploadResult =
  { ok: true; putUrl: string } | { ok: false; error: ErrorBody };
export type CreateReelResult = { ok: true; postId: string } | { ok: false; error: ErrorBody };
export type ListReelsResult = { ok: true; page: Page<ReelView> } | { ok: false; error: ErrorBody };

/** The Server Actions the browser calls; they never throw to the client, they return the error body. */
export async function requestReelVideoUploadAction(
  input: unknown,
): Promise<RequestReelVideoUploadResult> {
  try {
    const { putUrl } = await requestReelVideoUpload(input, { headers: await headers() });
    return { ok: true, putUrl };
  } catch (error) {
    return failure('requestReelVideoUpload', error);
  }
}

export async function createReelAction(input: unknown): Promise<CreateReelResult> {
  try {
    const { postId } = await createReel(input, { headers: await headers() });
    return { ok: true, postId };
  } catch (error) {
    return failure('createReel', error);
  }
}

export async function listReelsAction(input: unknown): Promise<ListReelsResult> {
  try {
    return { ok: true, page: await listReels(input, { headers: await headers() }) };
  } catch (error) {
    return failure('listReels', error);
  }
}
