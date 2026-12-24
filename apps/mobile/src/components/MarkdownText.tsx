import { Linking, Platform, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { stitchColors, fontFamilies } from '../theme/stitch';
import {
  isSafeExternalUrl,
  parseInlineMarkdown,
  parseMarkdownBlocks,
  type MarkdownInlineToken,
} from '../lib/markdown';

interface MarkdownTextProps {
  content: string;
  textStyle?: StyleProp<TextStyle>;
  onLinkPress?: (url: string) => void;
}

function openLink(url: string, onLinkPress?: (url: string) => void): void {
  if (!isSafeExternalUrl(url)) return;
  if (onLinkPress) {
    onLinkPress(url);
    return;
  }
  void Linking.openURL(url).catch(() => undefined);
}

function InlineText({
  text,
  style,
  onLinkPress,
}: {
  text: string;
  style?: StyleProp<TextStyle>;
  onLinkPress?: (url: string) => void;
}) {
  const tokens = parseInlineMarkdown(text);
  return (
    <Text style={style}>
      {tokens.map((token: MarkdownInlineToken, index: number) => {
        if (token.type === 'code') {
          return (
            <Text key={index} style={styles.inlineCode}>
              {token.text}
            </Text>
          );
        }
        if (token.type === 'link' && token.url) {
          return (
            <Text
              key={index}
              accessibilityRole="link"
              style={styles.link}
              onPress={() => openLink(token.url ?? '', onLinkPress)}
            >
              {token.text}
            </Text>
          );
        }
        const emphasisStyle: TextStyle[] = [];
        if (token.bold) emphasisStyle.push(styles.bold);
        if (token.italic) emphasisStyle.push(styles.italic);
        if (emphasisStyle.length === 0) {
          return <Text key={index}>{token.text}</Text>;
        }
        return (
          <Text key={index} style={emphasisStyle}>
            {token.text}
          </Text>
        );
      })}
    </Text>
  );
}

/**
 * Renders safe Markdown content using only React Native primitives.
 * Raw HTML is rendered as text; unsafe links are never clickable.
 */
export function MarkdownText({ content, textStyle, onLinkPress }: MarkdownTextProps) {
  const blocks = parseMarkdownBlocks(content);
  if (blocks.length === 0) return null;

  return (
    <View style={styles.container}>
      {blocks.map((block, index) => {
        if (block.type === 'heading') {
          const headingStyle =
            block.level === 1
              ? styles.heading1
              : block.level === 2
                ? styles.heading2
                : styles.heading3;
          return (
            <Text key={index} style={[textStyle, headingStyle]} accessibilityRole="header">
              {block.text}
            </Text>
          );
        }

        if (block.type === 'code') {
          return (
            <View key={index} style={styles.codeBlock}>
              <Text style={styles.codeText} selectable>
                {block.text}
              </Text>
            </View>
          );
        }

        if (block.type === 'quote') {
          return (
            <View key={index} style={styles.quote}>
              <InlineText
                text={block.text}
                style={[textStyle, styles.quoteText]}
                onLinkPress={onLinkPress}
              />
            </View>
          );
        }

        if (block.type === 'bullet-list' || block.type === 'ordered-list') {
          return (
            <View key={index} style={styles.list}>
              {block.items.map((item, itemIndex) => (
                <View key={`${index}-${itemIndex}`} style={styles.listRow}>
                  <Text style={[textStyle, styles.listMarker]}>
                    {block.type === 'ordered-list' ? `${itemIndex + 1}.` : '•'}
                  </Text>
                  <View style={styles.listContent}>
                    <InlineText
                      text={item}
                      style={[styles.body, textStyle]}
                      onLinkPress={onLinkPress}
                    />
                  </View>
                </View>
              ))}
            </View>
          );
        }

        return (
          <InlineText
            key={index}
            text={block.text}
            style={[styles.body, textStyle]}
            onLinkPress={onLinkPress}
          />
        );
      })}
    </View>
  );
}

const monoFont = Platform.select({
  ios: 'SourceCodePro_500Medium',
  android: fontFamilies.mono,
  default: fontFamilies.mono,
});

const styles = StyleSheet.create({
  container: { gap: 8 },
  body: {
    color: stitchColors.lightOnSurface,
    fontFamily: fontFamilies.body,
    fontSize: 14,
    lineHeight: 22,
  },
  heading1: {
    color: stitchColors.lightPrimary,
    fontFamily: fontFamilies.headline,
    fontSize: 22,
    lineHeight: 28,
    marginTop: 6,
  },
  heading2: {
    color: stitchColors.lightPrimary,
    fontFamily: fontFamilies.headlineSemibold,
    fontSize: 18,
    lineHeight: 24,
    marginTop: 4,
  },
  heading3: {
    color: stitchColors.lightPrimary,
    fontFamily: fontFamilies.bodySemibold,
    fontSize: 16,
    lineHeight: 22,
    marginTop: 2,
  },
  bold: { fontFamily: fontFamilies.bodySemibold },
  italic: { fontStyle: 'italic' },
  inlineCode: {
    fontFamily: monoFont,
    fontSize: 13,
    color: stitchColors.lightPrimary,
    backgroundColor: stitchColors.lightSurfaceVariant,
  },
  link: {
    color: stitchColors.tealText,
    textDecorationLine: 'underline',
  },
  codeBlock: {
    backgroundColor: stitchColors.lightPrimary,
    borderRadius: 12,
    padding: 12,
  },
  codeText: {
    color: stitchColors.lightOnPrimary,
    fontFamily: monoFont,
    fontSize: 12,
    lineHeight: 18,
  },
  quote: {
    borderLeftWidth: 3,
    borderLeftColor: stitchColors.secondary,
    paddingLeft: 12,
    paddingVertical: 4,
  },
  quoteText: {
    color: stitchColors.lightOnSurfaceVariant,
    fontStyle: 'italic',
    fontSize: 14,
    lineHeight: 22,
  },
  list: { gap: 6 },
  listRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  listMarker: {
    color: stitchColors.lightOnSurfaceVariant,
    fontFamily: fontFamilies.body,
    fontSize: 14,
    lineHeight: 22,
    minWidth: 16,
  },
  listContent: { flex: 1 },
});
