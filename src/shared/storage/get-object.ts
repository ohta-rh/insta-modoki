import { objectUrl, type StorageClient } from './client';

/**
 * A signed GET of one object: the response (its body is the file), or null when it is absent.
 * Any other failure throws.
 */
export async function getObject(client: StorageClient, key: string): Promise<Response | null> {
  const res = await client.aws.fetch(objectUrl(client, key));
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`オブジェクトを読めませんでした: ${res.status}`);
  return res;
}
