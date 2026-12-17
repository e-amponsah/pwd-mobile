import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { api, ApiError } from '@/api/client';
import { newRequestSchema, VOICE_NOTE_MAX_PER_MESSAGE, type NewRequest, type VoiceNote } from '@/api/schema';
import { categoryIcon, CheckCircleIcon, PaperPlaneTiltIcon } from '@/components/icons';
import { AppText, Button, FieldError, Notice, Screen, Segmented, TextField } from '@/components/ui';
import { useVoiceNotes, VoiceInput } from '@/components/VoiceNotes';
import { options, urgencyLabels } from '@/content/options';
import { haptic } from '@/lib/haptics';
import { font, radius, space, useTheme } from '@/theme';

type Errors = Partial<Record<keyof NewRequest, string>>;
type Category = NewRequest['category'];
type Urgency = NewRequest['urgency'];

/** "15/12/2026" → "2026-12-15"; empty stays empty; anything else is an error. */
function toIsoDate(text: string): string | null {
  const s = text.trim();
  if (!s) return '';
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (!m) return null;
  const [, d, mo, y] = m;
  const date = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d)));
  if (date.getUTCDate() !== Number(d) || date.getUTCMonth() !== Number(mo) - 1) return null;
  return date.toISOString().slice(0, 10);
}

export default function NewRequestScreen() {
  const headerHeight = useHeaderHeight();
  const params = useLocalSearchParams<{ category?: string }>();
  const [category, setCategory] = useState<Category | undefined>(params.category as Category | undefined);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [urgency, setUrgency] = useState<Urgency | undefined>();
  const [neededBy, setNeededBy] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [voiceNotes, setVoiceNotes] = useState<VoiceNote[]>([]);
  const voice = useVoiceNotes({
    notes: voiceNotes,
    onNotesChange: setVoiceNotes,
    onText: (words) => setDetails((cur) => (cur.trim() ? `${cur.trimEnd()}${/[.!?]$/.test(cur.trim()) ? '' : '.'} ${words}` : words)),
    fieldLabel: 'What do you need?',
    max: VOICE_NOTE_MAX_PER_MESSAGE,
  });

  async function submit() {
    setFormError('');
    const iso = toIsoDate(neededBy);
    const parsed = newRequestSchema.safeParse({ category, title, details, urgency, neededBy: iso ?? '' });
    const next: Errors = {};
    if (!parsed.success) for (const issue of parsed.error.issues) next[issue.path[0] as keyof NewRequest] ??= issue.message;
    if (iso === null) next.neededBy = 'Enter the date like 15/12/2026, or leave it empty.';
    setErrors(next);
    if (Object.keys(next).length || !parsed.success) {
      haptic.warning();
      setFormError('Some answers are missing or need fixing. They are marked below.');
      return;
    }
    setBusy(true);
    try {
      const created = await api.createRequest(parsed.data, voiceNotes.map((n) => n.id));
      haptic.success();
      router.replace({ pathname: '/requests/[id]', params: { id: created.id, justCreated: '1' } });
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : 'Your request was not sent. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? headerHeight : 0}
    >
      <Screen
        edges={[]}
        footer={<Button icon={PaperPlaneTiltIcon} label={busy ? 'Sending…' : 'Send to the GIV Office'} busy={busy} disabled={voice.phase !== 'idle'} onPress={submit} />}
      >
        <AppText muted>An officer will reply in the app, and contact you the way you asked in your registration.</AppText>
        {formError ? <Notice tone="error">{formError}</Notice> : null}

        <CategoryPicker value={category} onChange={setCategory} error={errors.category} />

        <TextField
          label="Short title"
          hint='For example, "Extra time in exams"'
          value={title}
          onChangeText={setTitle}
          maxLength={120}
          error={errors.title}
        />
        <TextField
          label="What do you need?"
          hint="Include course codes, dates or places if they help."
          value={details}
          onChangeText={setDetails}
          multiline
          maxLength={3000}
          error={errors.details}
        />
        <VoiceInput v={voice} notes={voiceNotes} fieldLabel="What do you need?" />

        <View style={{ gap: space.sm }}>
          <AppText variant="label">How soon do you need this?</AppText>
          <Segmented label="How soon do you need this?" options={options.urgency as { value: Urgency; label: string }[]} value={urgency} onChange={setUrgency} />
          {urgency ? (
            <AppText variant="small" muted>
              {urgencyLabels[urgency].hint}
            </AppText>
          ) : null}
          {errors.urgency ? <FieldError message={errors.urgency} /> : null}
        </View>

        <TextField
          label="Date you need it by"
          optional
          hint="For example, 15/12/2026"
          placeholder="DD/MM/YYYY"
          value={neededBy}
          onChangeText={setNeededBy}
          keyboardType="numbers-and-punctuation"
          error={errors.neededBy}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}

/** The kinds of request as large tiles with icons, two to a row (one choice; screen readers hear radio buttons). */
function CategoryPicker({ value, onChange, error }: { value: Category | undefined; onChange: (v: Category) => void; error?: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      <AppText variant="label">What is it about?</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel="What is it about?" style={styles.grid}>
        {options.requestCategories.map((o) => {
          const v = o.value as Category;
          const on = value === v;
          const I = categoryIcon[v];
          return (
            <Pressable
              key={v}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={[o.label, o.hint].filter(Boolean).join('. ')}
              onPress={() => {
                if (!on) haptic.select();
                onChange(v);
              }}
              style={[
                styles.tile,
                { backgroundColor: on ? t.tint : t.surface, borderColor: on ? t.primary : error ? t.danger : t.line, borderWidth: on ? 2 : 1 },
              ]}
            >
              <View style={styles.tileTop}>
                <I size={28} color={t.primary} weight={on ? 'fill' : 'duotone'} />
                {on ? <CheckCircleIcon size={20} color={t.primary} weight="fill" /> : null}
              </View>
              <AppText variant="label" style={{ fontFamily: on ? font.semibold : font.medium }}>
                {o.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {value && options.requestCategories.find((o) => o.value === value)?.hint ? (
        <AppText variant="small" muted>
          {options.requestCategories.find((o) => o.value === value)!.hint}
        </AppText>
      ) : null}
      {error ? <FieldError message={error} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { flexGrow: 1, flexBasis: '46%', minHeight: 96, borderRadius: radius.md, padding: space.md, gap: space.sm, justifyContent: 'space-between' },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
});
