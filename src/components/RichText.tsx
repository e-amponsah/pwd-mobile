import type { ReactNode } from 'react';
import { Linking, Text, View } from 'react-native';
import { AppText } from '@/components/ui';
import { font, space, useTheme } from '@/theme';

/*
 * Shows the assistant's answers. Gemini writes light Markdown (paragraphs, lists, **bold**); this turns that into
 * paragraphs and bulleted or numbered lines, and makes web, email and phone details tappable. Same rules as the web
 * portal's RichText (pwd-frontend/src/features/assistant/RichText.tsx).
 */

const INLINE = /(\*\*[^*\n]+\*\*|https?:\/\/[^\s)]+[^\s).,;:!?]|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|\+233[\d ]{9,13}\d|\b0\d{2,3}[ -]?\d{3}[ -]?\d{3,4}\b|\b(?:112|191)\b)/g;

const clean = (text: string) => text.replace(/(^|[\s(])\*(?!\s)([^*\n]+?)\*(?=$|[\s.,;:!?)])/g, '$1$2').replace(/`([^`]+)`/g, '$1');

/** The answer as plain sentences, for reading aloud. */
export const plainText = (text: string) =>
  clean(text)
    .replace(/\*\*/g, '')
    .replace(/^\s*(?:[-*•]|\d+[.)]|#{1,6})\s+/gm, '')
    .replace(/\n+/g, '. ')
    .replace(/\.\s*\./g, '.');

function Inline({ text, color }: { text: string; color: string }): ReactNode[] {
  const t = useTheme();
  return clean(text)
    .split(INLINE)
    .map((part, i) => {
      if (i % 2 === 0) return part;
      if (part.startsWith('**')) {
        return (
          <Text key={i} style={{ fontFamily: font.semibold }}>
            {part.slice(2, -2)}
          </Text>
        );
      }
      const href = /^https?:/.test(part) ? part : part.includes('@') ? `mailto:${part}` : `tel:${part.replace(/[ -]/g, '')}`;
      return (
        <Text
          key={i}
          accessibilityRole="link"
          onPress={() => void Linking.openURL(href)}
          style={{ color: color === t.ink ? t.primary : color, fontFamily: font.semibold, textDecorationLine: 'underline' }}
        >
          {part.replace(/^https?:\/\/(www\.)?/, '')}
        </Text>
      );
    });
}

export function RichText({ text, color }: { text: string; color: string }) {
  type Block = { kind: 'p'; text: string } | { kind: 'li'; text: string; marker: string };
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: 'p', text: para.join(' ') });
    para = [];
  };
  let n = 0;
  for (const raw of text.split('\n')) {
    const line = raw.trim().replace(/^#{1,6}\s+/, '');
    const bullet = /^[-*•]\s+(.*)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.*)$/.exec(line);
    if (bullet || numbered) {
      flush();
      n = numbered ? n + 1 : 0;
      blocks.push({ kind: 'li', text: (bullet ?? numbered)![1]!, marker: numbered ? `${n}.` : '•' });
    } else if (!line) {
      flush();
      n = 0;
    } else {
      n = 0;
      para.push(line);
    }
  }
  flush();

  return (
    <View style={{ gap: space.sm }}>
      {blocks.map((b, i) =>
        b.kind === 'p' ? (
          <AppText key={i} color={color}>
            <Inline text={b.text} color={color} />
          </AppText>
        ) : (
          <View key={i} style={{ flexDirection: 'row', gap: space.sm }}>
            <AppText color={color} importantForAccessibility="no" accessibilityElementsHidden>
              {b.marker}
            </AppText>
            <AppText color={color} style={{ flex: 1 }}>
              <Inline text={b.text} color={color} />
            </AppText>
          </View>
        ),
      )}
    </View>
  );
}
