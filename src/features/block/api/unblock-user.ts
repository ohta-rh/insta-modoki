import { setBlock, type BlockDeps } from './set-block';

/** Lifts the signed-in user's block of a user. The follows are not restored. */
export const unblockUser = (input: unknown, deps: BlockDeps) => setBlock(input, deps, false);
