// The notification slice's public entry for other slices: only the five statement functions
// (ADR-0014, ADR-0053). It must stay free of components: the like, comment and follow APIs import it, and
// a component here would drag a server-only screen into the client bundle of every screen that
// shows a post. The routes and the root layout import the screen and the badge from './ui'.
export {
  deleteFollowNotification,
  deleteLikeNotification,
  insertCommentNotification,
  insertFollowNotification,
  insertLikeNotification,
} from './db/statements';
// The stream's pure constants and function, for the dm slice's stream (ADR-0050, ADR-0053): no
// components and nothing server-only.
export {
  PING_LINE,
  reconnectDelay,
  STREAM_PING_MS,
  STREAM_RETRY_MS,
  STREAM_TICK_MS,
  STREAM_WINDOW_MS,
} from './model/sse';
