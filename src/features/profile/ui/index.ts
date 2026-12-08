// The profile slice's entry for its components, client and server (ADR-0057). `../index.ts` publishes
// only processing and types, so importing a process never loads a component.
export { PostGrid } from './PostGrid';
export { EditProfileForm } from '../edit/EditProfileForm';
export { PrivacySwitch } from '../edit/PrivacySwitch';
export { PrivateNotice } from './PrivateNotice';
export { PostModal } from './PostModal';
export { ProfilePostsProvider, useDeletedPosts } from './ProfilePostsProvider';
export { ProfileTabs } from './ProfileTabs';
export { SavedGrid } from './SavedGrid';
export { ProfileEmptyState } from './ProfileEmptyState';
export { ProfileHeader } from './ProfileHeader';
