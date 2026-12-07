// The dm slice's public entry: the parts other slices and the routes use (ADR-0053). The screens
// are in ./ui/index.ts. No server-only code here; the one client component is ShareButton, whose
// import chain must not reach the post slice (post's screens import it).
export { MessageButton } from './ui/MessageButton';
export { ShareButton } from './ui/ShareButton';
