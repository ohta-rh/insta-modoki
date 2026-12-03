import { setBlock, type BlockDeps } from './set-block';

/** Blocks a user as the signed-in user. Blocking again changes nothing and returns the same result. */
export const blockUser = (input: unknown, deps: BlockDeps) => setBlock(input, deps, true);
