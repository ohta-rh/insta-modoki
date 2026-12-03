import { z } from 'zod';

const uuid = z.uuid();

/** A post id is a UUID; anything else can never name a post. */
export const isUuid = (value: unknown): value is string => uuid.safeParse(value).success;
