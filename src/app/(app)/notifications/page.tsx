import { NotificationsPage } from '@/features/notification/ui';
import { PushToggle } from '@/features/push/ui';

export default function Page() {
  return (
    <>
      <PushToggle />
      <NotificationsPage />
    </>
  );
}
