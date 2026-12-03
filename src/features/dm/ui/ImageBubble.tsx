'use client';

import { useState } from 'react';
import { thumbhashDataUrl } from '../../post';
import type { MessageImage } from '../model/schema';

const SIZES = '(max-width: 767px) 60vw, 320px';
const BOX = 'block w-[min(75vw,320px)] max-w-full';

/**
 * A photo in a bubble. The box takes the photo's shape from `width` and `height` before a byte
 * arrives and shows the blurred ThumbHash until it is painted. The file comes from the app's own
 * route (`/api/direct/media/…`), never from storage. A photo that cannot be read says so.
 * `localSrc` is the photo still on this device while it is being sent.
 */
export function ImageBubble({
  image,
  localSrc,
}: {
  image: MessageImage | null;
  localSrc?: string;
}) {
  const [broken, setBroken] = useState(false);
  if (broken) {
    return (
      <p className="max-w-[75%] rounded-3xl bg-highlight px-4 py-2 text-[length:var(--font-size-sm)] text-text-secondary">
        写真を表示できません
      </p>
    );
  }
  if (!image) {
    return (
      <img
        src={localSrc}
        alt="送信された写真"
        className={`${BOX} h-auto rounded-3xl opacity-70`}
        onError={() => setBroken(true)}
      />
    );
  }
  const { w320, w640, w1080 } = image.srcset;
  const placeholder = thumbhashDataUrl(image.thumbhash);
  return (
    <img
      src={localSrc ?? w640}
      srcSet={localSrc ? undefined : `${w320} 320w, ${w640} 640w, ${w1080} 1080w`}
      sizes={SIZES}
      width={image.width}
      height={image.height}
      alt="送信された写真"
      loading="lazy"
      decoding="async"
      className={`${BOX} h-auto rounded-3xl bg-cover`}
      style={{
        aspectRatio: `${image.width} / ${image.height}`,
        backgroundImage: placeholder ? `url("${placeholder}")` : undefined,
      }}
      onError={() => setBroken(true)}
    />
  );
}
