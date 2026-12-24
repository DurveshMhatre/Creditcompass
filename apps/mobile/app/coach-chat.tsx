import { Screen } from '../src/components/stitch';
import { CoachChat } from '../src/features/coach/CoachChat';

export default function CoachChatScreen() {
  return (
    <Screen padded={false} keyboardAvoiding scroll={false}>
      <CoachChat />
    </Screen>
  );
}
