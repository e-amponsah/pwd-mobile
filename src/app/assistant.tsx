import { useRef, useState } from 'react';
import { AccessibilityInfo, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Stack } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ReadAloud } from '@/a11y/ReadAloud';
import { api, ApiError, fn } from '@/api/client';
import { useLive } from '@/api/live';
import { CHAT_MESSAGE_MAX } from '@/api/schema';
import { PaperPlaneRightIcon, SparkleIcon } from '@/components/icons';
import { plainText, RichText } from '@/components/RichText';
import { AppText, IconButton, Loading, Notice, TextLink } from '@/components/ui';
import { giv } from '@/content/site';
import { haptic } from '@/lib/haptics';
import { font, radius, space, useTextStyle, useTheme } from '@/theme';

/*
 * The assistant: a chatbot (Google Gemini, through the backend's assistant:* functions) that answers general
 * questions about the GIV Office, support and the app. It can't see or change the student's records. The
 * conversation is saved to the student's account, so it is the same one they see on the web portal.
 */

const STARTERS = [
  'How do I register with the GIV Office?',
  'What support can I get for exams?',
  'How do I make a support request?',
  'Where is the GIV Office, and when is it open?',
];

export default function AssistantScreen() {
  const t = useTheme();
  const text = useTextStyle();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const history = useLive(fn.chatHistory, {});
  const messages = history.data ?? [];
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState('');
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  async function ask(question: string) {
    const q = question.trim();
    if (!q || pending) return;
    setError('');
    setPending(q);
    setDraft('');
    AccessibilityInfo.announceForAccessibility('Question sent. Waiting for an answer.');
    try {
      const answer = await api.askAssistant(q);
      haptic.success();
      AccessibilityInfo.announceForAccessibility(`The assistant says: ${plainText(answer.text)}`);
    } catch (e) {
      // The question wasn't kept, so put it back for them to try again.
      setDraft(q);
      setError(e instanceof ApiError ? e.message : 'Your question was not sent. Please try again.');
      haptic.warning();
    } finally {
      setPending(null);
    }
  }

  const clear = () => {
    const run = () =>
      void api
        .clearChat()
        .then(() => AccessibilityInfo.announceForAccessibility('Conversation cleared.'))
        .catch((e) => setError(e instanceof ApiError ? e.message : "We couldn't clear the conversation."));
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.('Delete this conversation?')) run();
      return;
    }
    Alert.alert('Delete this conversation?', 'This removes it from the app and the website.', [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: run },
    ]);
  };

  // The saved question appears in the history before the answer arrives; don't show it twice.
  const showPending = pending && messages.at(-1)?.text !== pending;
  const empty = !messages.length && !pending;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: t.canvas }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? headerHeight : 0}
    >
      <Stack.Screen
        options={{
          headerRight: messages.length
            ? () => (
                <View style={{ paddingHorizontal: space.xs }}>
                  <TextLink label="Clear" accessibilityLabel="Clear conversation" onPress={clear} />
                </View>
              )
            : undefined,
        }}
      />
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
      >
        {history.error && !history.data ? <Notice tone="error">{history.error.message}</Notice> : null}
        {!history.data && !history.error ? <Loading label="Loading your conversation" /> : null}

        {empty && history.data ? (
          <View style={{ gap: space.lg }}>
            <View style={styles.hello}>
              <SparkleIcon size={26} color={t.primary} weight="fill" />
              <AppText style={{ flex: 1 }}>
                Hello! I can answer questions about the GIV Office, the support it offers and how to use Ability Connect. What
                would you like to know?
              </AppText>
            </View>
            <View style={{ gap: space.sm }}>
              <AppText variant="small" muted style={{ fontFamily: font.semibold }}>
                You could ask:
              </AppText>
              {STARTERS.map((s) => (
                <Pressable
                  key={s}
                  accessibilityRole="button"
                  onPress={() => {
                    haptic.tap();
                    void ask(s);
                  }}
                  style={({ pressed }) => [styles.starter, { borderColor: t.line, backgroundColor: pressed ? t.tint : t.surface }]}
                >
                  <AppText variant="label">{s}</AppText>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        <View style={{ gap: space.md }}>
          {messages.map((m) => (
            <Bubble key={m.id} role={m.role} text={m.text} />
          ))}
          {showPending ? <Bubble role="student" text={pending} /> : null}
          {pending ? (
            <AppText variant="small" muted accessibilityLiveRegion="polite">
              Thinking…
            </AppText>
          ) : null}
        </View>
      </ScrollView>

      <View style={[styles.bar, { backgroundColor: t.surface, borderTopColor: t.line, paddingBottom: Math.max(insets.bottom, space.md) }]}>
        {error ? (
          <AppText variant="small" color={t.danger} accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ fontFamily: font.medium }}>
            {error}
          </AppText>
        ) : null}
        <View style={styles.composer}>
          <TextInput
            accessibilityLabel="Your question"
            accessibilityHint="Answers come from AI and can be wrong"
            placeholder="Ask a question"
            placeholderTextColor={t.muted}
            value={draft}
            onChangeText={(v) => {
              setDraft(v);
              if (error) setError('');
            }}
            multiline
            maxLength={CHAT_MESSAGE_MAX}
            style={[text(styles.input), { backgroundColor: t.canvas, borderColor: error ? t.danger : t.line, color: t.ink }, t.high && { borderWidth: 1.5 }]}
          />
          <IconButton icon={PaperPlaneRightIcon} label="Send question" onPress={() => void ask(draft)} busy={!!pending} disabled={!draft.trim()} />
        </View>
        <AppText variant="caption" muted style={styles.note}>
          Answers come from AI (Google Gemini) and can be wrong. It can't see your registration or requests. For your own
          support, make a request or call GIV on {giv.phone}.
        </AppText>
      </View>
    </KeyboardAvoidingView>
  );
}

function Bubble({ role, text }: { role: 'student' | 'assistant'; text: string }) {
  const t = useTheme();
  const mine = role === 'student';
  return (
    <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '88%', gap: space.xs }}>
      <View
        accessible={mine}
        accessibilityLabel={mine ? `You asked: ${text}` : undefined}
        style={[
          styles.bubble,
          mine
            ? { backgroundColor: t.primary, borderBottomRightRadius: 6 }
            : { backgroundColor: t.surface, borderBottomLeftRadius: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: t.line },
        ]}
      >
        {mine ? <AppText color={t.onPrimary}>{text}</AppText> : <RichText text={text} color={t.ink} />}
      </View>
      {!mine ? <ReadAloud text={plainText(text)} label="Listen" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 680, alignSelf: 'center', padding: space.lg, gap: space.lg },
  hello: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  starter: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 48, justifyContent: 'center' },
  bubble: { borderRadius: radius.lg, paddingHorizontal: space.lg, paddingVertical: space.md },
  bar: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.lg, paddingTop: space.md, gap: space.xs },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, width: '100%', maxWidth: 680, alignSelf: 'center' },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 140,
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: space.lg,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 16,
    fontFamily: font.regular,
  },
  note: { width: '100%', maxWidth: 680, alignSelf: 'center', textAlign: 'center' },
});
