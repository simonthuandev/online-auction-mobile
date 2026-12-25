import React, { useMemo } from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { colors, fontFamily, radius, spacing } from '../theme';

export interface MarkdownTextProps {
  content?: string | null;
  compact?: boolean;
  maxLines?: number;
  emptyText?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

type InlineToken =
  | { type: 'text'; value: string }
  | { type: 'bold'; value: string }
  | { type: 'italic'; value: string }
  | { type: 'code'; value: string };

type BlockNode =
  | { type: 'heading'; level: 1 | 2 | 3; text: string }
  | { type: 'bullet'; text: string }
  | { type: 'ordered'; index: string; text: string }
  | { type: 'quote'; text: string }
  | { type: 'paragraph'; text: string };

function tokenizeInline(raw: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = pattern.exec(raw);

  while (match !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: raw.slice(lastIndex, match.index) });
    }
    const segment = match[0];
    if (segment.startsWith('**') && segment.endsWith('**')) {
      tokens.push({ type: 'bold', value: segment.slice(2, -2) });
    } else if (segment.startsWith('`') && segment.endsWith('`')) {
      tokens.push({ type: 'code', value: segment.slice(1, -1) });
    } else if (segment.startsWith('*') && segment.endsWith('*')) {
      tokens.push({ type: 'italic', value: segment.slice(1, -1) });
    } else {
      tokens.push({ type: 'text', value: segment });
    }
    lastIndex = pattern.lastIndex;
    match = pattern.exec(raw);
  }

  if (lastIndex < raw.length) {
    tokens.push({ type: 'text', value: raw.slice(lastIndex) });
  }
  return tokens;
}

function stripMarkdownToPlainText(raw: string): string {
  return raw
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^\s*[-*]\s+/gm, '• ')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/\r\n/g, '\n')
    .replace(/\n{2,}/g, ' · ')
    .replace(/\n/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function parseBlocks(raw: string): BlockNode[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: BlockNode[] = [];
  let paragraphLines: string[] = [];

  const flushParagraph = () => {
    const joined = paragraphLines.join('\n').trim();
    if (joined) {
      blocks.push({ type: 'paragraph', text: joined });
    }
    paragraphLines = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      const level = Math.min(3, headingMatch[1].length) as 1 | 2 | 3;
      blocks.push({ type: 'heading', level, text: headingMatch[2].trim() });
      continue;
    }

    const quoteMatch = trimmed.match(/^>\s?(.*)$/);
    if (quoteMatch) {
      flushParagraph();
      blocks.push({ type: 'quote', text: quoteMatch[1].trim() });
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*]\s+(.+)$/);
    if (bulletMatch) {
      flushParagraph();
      blocks.push({ type: 'bullet', text: bulletMatch[1].trim() });
      continue;
    }

    const orderedMatch = trimmed.match(/^(\d+)\.\s+(.+)$/);
    if (orderedMatch) {
      flushParagraph();
      blocks.push({
        type: 'ordered',
        index: orderedMatch[1],
        text: orderedMatch[2].trim(),
      });
      continue;
    }

    paragraphLines.push(trimmed);
  }

  flushParagraph();
  return blocks;
}

function renderInlineTokens(text: string, baseStyle: StyleProp<TextStyle>) {
  const tokens = tokenizeInline(text);
  return tokens.map((token, idx) => {
    if (token.type === 'bold') {
      return (
        <Text key={idx} style={[baseStyle, styles.bold]}>
          {token.value}
        </Text>
      );
    }
    if (token.type === 'italic') {
      return (
        <Text key={idx} style={[baseStyle, styles.italic]}>
          {token.value}
        </Text>
      );
    }
    if (token.type === 'code') {
      return (
        <Text key={idx} style={[baseStyle, styles.inlineCode]}>
          {token.value}
        </Text>
      );
    }
    return <React.Fragment key={idx}>{token.value}</React.Fragment>;
  });
}

/**
 * Lightweight pure React Native Markdown renderer (zero external deps, Expo Go safe).
 * Supports headings (#-###), bullets (-/*), ordered lists, quotes (>), bold, italic, and inline code.
 */
export function MarkdownText({
  content,
  compact = false,
  maxLines = 3,
  emptyText = 'Chưa có mô tả chi tiết cho sản phẩm này.',
  style,
  textStyle,
}: MarkdownTextProps) {
  const normalized = content?.trim() ?? '';

  const compactText = useMemo(
    () => (compact && normalized ? stripMarkdownToPlainText(normalized) : ''),
    [compact, normalized]
  );

  const blocks = useMemo(
    () => (!compact && normalized ? parseBlocks(normalized) : []),
    [compact, normalized]
  );

  if (!normalized) {
    return (
      <View style={style}>
        <Text style={[styles.emptyText, textStyle]}>{emptyText}</Text>
      </View>
    );
  }

  if (compact) {
    return (
      <View style={style}>
        <Text style={[styles.paragraph, textStyle]} numberOfLines={maxLines}>
          {compactText}
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      {blocks.map((block, index) => {
        if (block.type === 'heading') {
          const headingStyle =
            block.level === 1
              ? styles.h1
              : block.level === 2
                ? styles.h2
                : styles.h3;
          return (
            <Text key={index} style={[headingStyle, textStyle]}>
              {renderInlineTokens(block.text, headingStyle)}
            </Text>
          );
        }

        if (block.type === 'quote') {
          return (
            <View key={index} style={styles.quoteWrap}>
              <Text style={[styles.quoteText, textStyle]}>
                {renderInlineTokens(block.text, styles.quoteText)}
              </Text>
            </View>
          );
        }

        if (block.type === 'bullet') {
          return (
            <View key={index} style={styles.listRow}>
              <Text style={styles.listMarker}>•</Text>
              <Text style={[styles.listText, textStyle]}>
                {renderInlineTokens(block.text, [styles.listText, textStyle])}
              </Text>
            </View>
          );
        }

        if (block.type === 'ordered') {
          return (
            <View key={index} style={styles.listRow}>
              <Text style={styles.orderedMarker}>{block.index}.</Text>
              <Text style={[styles.listText, textStyle]}>
                {renderInlineTokens(block.text, [styles.listText, textStyle])}
              </Text>
            </View>
          );
        }

        return (
          <Text key={index} style={[styles.paragraph, textStyle]}>
            {renderInlineTokens(block.text, [styles.paragraph, textStyle])}
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  h1: {
    fontFamily: fontFamily.sansBold,
    fontSize: 17,
    lineHeight: 24,
    color: colors.ink,
    marginTop: spacing.xs,
  },
  h2: {
    fontFamily: fontFamily.sansBold,
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
    marginTop: spacing.xs,
  },
  h3: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 15,
    lineHeight: 21,
    color: colors.ink,
  },
  paragraph: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
  },
  emptyText: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 14,
    lineHeight: 21,
    color: colors.subtle,
    fontStyle: 'italic',
  },
  bold: {
    fontFamily: fontFamily.sansBold,
    color: colors.ink,
  },
  italic: {
    fontStyle: 'italic',
  },
  inlineCode: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 13,
    backgroundColor: colors.surfaceLow,
    color: colors.primary,
  },
  quoteWrap: {
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
    backgroundColor: colors.surfaceLow,
    borderTopRightRadius: radius.sm,
    borderBottomRightRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  quoteText: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 14,
    lineHeight: 21,
    color: colors.ink,
    fontStyle: 'italic',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingLeft: spacing.xs,
  },
  listMarker: {
    fontFamily: fontFamily.sansBold,
    fontSize: 15,
    lineHeight: 22,
    color: colors.primary,
  },
  orderedMarker: {
    fontFamily: fontFamily.monoSemiBold,
    fontSize: 13,
    lineHeight: 22,
    color: colors.primary,
    minWidth: 18,
    fontVariant: ['tabular-nums'],
  },
  listText: {
    flex: 1,
    fontFamily: fontFamily.sansRegular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
  },
});

export default MarkdownText;
