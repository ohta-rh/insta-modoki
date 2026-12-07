import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { isUnauthenticated, requireUser } from '@/features/auth';
import { getProfile } from '@/features/profile';
import { EditProfileForm, PrivacySwitch } from '@/features/profile/ui';

export const metadata = { title: 'プロフィールを編集' };

// Under (app) the layout already sends visitors to the login screen, but the read and the save
// each check the session themselves (ADR-0031). Built per viewer, never cached.
export default async function EditProfilePage() {
  const requestHeaders = await headers();
  let profile;
  try {
    const user = await requireUser(requestHeaders);
    profile = await getProfile({ username: user.username }, { headers: requestHeaders });
  } catch (error) {
    if (!isUnauthenticated(error)) throw error;
    redirect('/accounts/login');
  }
  return (
    <>
      <EditProfileForm profile={profile} />
      <PrivacySwitch initialIsPrivate={profile.isPrivate} />
    </>
  );
}
