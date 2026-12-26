import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, ErrorState, Screen, StitchText } from '../src/components/stitch';
import { createThemedStyles, stitchColors, stitchLayout } from '../src/theme/stitch';

export default function NotFoundScreen() {
  const router = useRouter();
  return (
    <Screen padded={false} scroll={false} background={stitchColors.lightBackground}>
      <View style={styles.container}>
        <StitchText variant="labelMd" color={stitchColors.tealText} align="center">
          404
        </StitchText>
        <ErrorState
          kind="generic"
          title="We couldn’t find that screen"
          message="The link may have changed, or the screen may no longer be available."
        />
        <Button label="Return to CreditCompass" onPress={() => router.replace('/')} />
      </View>
    </Screen>
  );
}

const styles = createThemedStyles((colors) => StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', gap: 12, paddingHorizontal: stitchLayout.pageMargin },
}));
