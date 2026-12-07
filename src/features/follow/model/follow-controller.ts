import { INTERNAL_MESSAGE } from '../../../shared/errors';

export type FollowState = { following: boolean; requested?: boolean; count: number };
type Relation = 'none' | 'requested' | 'following';
export type FollowSendResult =
  | { ok: true; following: boolean; requested?: boolean; followerCount: number }
  | { ok: false; code: string; message: string };
export type FollowSnapshot = { following: boolean; requested: boolean; count: number } & {
  /** The message of the last failure (shown in role="alert"), or null. */
  error: string | null;
  /** The last failure was UNAUTHENTICATED: the screen sends the person to the login page. */
  needsLogin: boolean;
  /** Counts up on every change a person made, so a screen can tell "just changed" from "loaded". */
  touched: number;
};

export type FollowControllerOptions = {
  initial: FollowState;
  /** The person's account is private: a follow press asks for a request instead of following. */
  isPrivate?: boolean;
  /** Sends the wanted state to the server (a request that never throws). */
  send: (following: boolean) => Promise<FollowSendResult>;
  onChange: (snapshot: FollowSnapshot) => void;
};

/**
 * The optimistic state of one follow button. A press flips the shown state at once; only one
 * request is in flight, and while it runs presses only change the wanted state, so when it ends
 * one more request is sent only if the server's answer differs from what is wanted (the server
 * operations are "make it so", so a repeat is harmless). A failure goes back to the last state the
 * server confirmed and keeps the server's message.
 */
export function createFollowController({
  initial,
  isPrivate = false,
  send,
  onChange,
}: FollowControllerOptions) {
  const relationOf = (following: boolean, requested?: boolean): Relation =>
    following ? 'following' : requested ? 'requested' : 'none';
  let confirmed = {
    relation: relationOf(initial.following, initial.requested),
    count: initial.count,
  };
  let wanted: Relation = confirmed.relation;
  let inFlight = false;
  let error: string | null = null;
  let needsLogin = false;
  let touched = 0;

  const snapshot = (): FollowSnapshot => {
    // While a request is pending the count is the confirmed count moved by this person's own follow.
    const delta = (wanted === 'following' ? 1 : 0) - (confirmed.relation === 'following' ? 1 : 0);
    return {
      following: wanted === 'following',
      requested: wanted === 'requested',
      count: Math.max(confirmed.count + delta, 0),
      error,
      needsLogin,
      touched,
    };
  };
  const emit = () => onChange(snapshot());

  const flush = async () => {
    if (inFlight || wanted === confirmed.relation) return;
    inFlight = true;
    let result: FollowSendResult;
    try {
      result = await send(wanted !== 'none');
    } catch {
      result = {
        ok: false,
        code: 'INTERNAL',
        message: INTERNAL_MESSAGE,
      };
    }
    inFlight = false;
    if (result.ok) {
      confirmed = {
        relation: relationOf(result.following, result.requested),
        count: result.followerCount,
      };
      // The server decides between following and requesting; only a wish for the opposite
      // (none vs. some) is sent again.
      if ((wanted !== 'none') === (confirmed.relation !== 'none')) wanted = confirmed.relation;
      emit();
      void flush();
      return;
    }
    wanted = confirmed.relation;
    error = result.message;
    needsLogin = result.code === 'UNAUTHENTICATED';
    emit();
  };

  return {
    snapshot,
    /** A button press: flips the wanted state. */
    press: () => {
      wanted = wanted === 'none' ? (isPrivate ? 'requested' : 'following') : 'none';
      error = null;
      needsLogin = false;
      touched += 1;
      emit();
      void flush();
    },
  };
}
