import { Header, Screen } from '../src/components/stitch';
import { NotificationPreferencesPanel } from '../src/features/notifications/NotificationPreferencesPanel';

export default function NotificationPreferencesScreen() {
  return (
    <Screen padded={false}>
      <Header title="Notification preferences" />
      <NotificationPreferencesPanel />
    </Screen>
  );
}
