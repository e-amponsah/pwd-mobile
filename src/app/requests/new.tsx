import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api, ApiError } from '@/api/client';
import { newRequestSchema, type NewRequest } from '@/api/schema';
import { AppText, Button, ChoiceGroup, Notice, Screen, TextField } from '@/components/ui';
import { options } from '@/content/options';

type Errors = Partial<Record<keyof NewRequest, string>>;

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
  const params = useLocalSearchParams<{ category?: string }>();
  const [category, setCategory] = useState<string | undefined>(params.category);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [urgency, setUrgency] = useState<string | undefined>();
  const [neededBy, setNeededBy] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setFormError('');
    const iso = toIsoDate(neededBy);
    const parsed = newRequestSchema.safeParse({ category, title, details, urgency, neededBy: iso ?? '' });
    const next: Errors = {};
    if (!parsed.success) for (const issue of parsed.error.issues) next[issue.path[0] as keyof NewRequest] ??= issue.message;
    if (iso === null) next.neededBy = 'Enter the date like 15/12/2026, or leave it empty.';
    setErrors(next);
    if (Object.keys(next).length || !parsed.success) {
      setFormError('Some answers are missing or need fixing. They are marked below.');
      return;
    }
    setBusy(true);
    try {
      const created = await api.createRequest(parsed.data);
      router.replace({ pathname: '/requests/[id]', params: { id: created.id, justCreated: '1' } });
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : 'Your request was not sent. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen edges={[]}>
        <AppText muted>Tell GIV what you need. An officer will reply here, and contact you the way you asked in your registration.</AppText>
        {formError ? <Notice tone="error">{formError}</Notice> : null}
        <ChoiceGroup label="What is your request about?" options={options.requestCategories} value={category} onChange={setCategory} error={errors.category} />
        <TextField
          label="Short title"
          hint='For example, "Extra time for end of semester exams"'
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
        <ChoiceGroup label="How soon do you need this?" options={options.urgency} value={urgency} onChange={setUrgency} error={errors.urgency} />
        <TextField
          label="Is there a date you need it by?"
          hint="For example, 15/12/2026"
          optional
          value={neededBy}
          onChangeText={setNeededBy}
          keyboardType="numbers-and-punctuation"
          error={errors.neededBy}
        />
        <Button icon="paper-plane-outline" label={busy ? 'Sending…' : 'Send to the GIV Office'} busy={busy} onPress={submit} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
