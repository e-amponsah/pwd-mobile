import { useEffect, useState } from 'react';
import * as Speech from 'expo-speech';
import { SpeakerHighIcon, StopIcon } from '@/components/icons';
import { Button } from '@/components/ui';

/*
 * "Listen": reads a screen's main text aloud with the phone's own voice (offline, no account, no permission),
 * like the web portal's read-aloud. For students who find reading hard; screen-reader users have their own.
 */
export function ReadAloud({ text, label = 'Listen', variant = 'secondary' }: { text: string; label?: string; variant?: 'secondary' | 'onBrand' }) {
  const [speaking, setSpeaking] = useState(false);

  // Stop when leaving the screen.
  useEffect(() => () => void Speech.stop(), []);

  const toggle = () => {
    if (speaking) {
      void Speech.stop();
      setSpeaking(false);
      return;
    }
    void Speech.stop();
    setSpeaking(true);
    Speech.speak(text.replace(/\s+/g, ' ').trim(), {
      language: 'en-GB',
      rate: 0.95,
      onDone: () => setSpeaking(false),
      onStopped: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  return (
    <Button
      compact
      variant={variant}
      icon={speaking ? StopIcon : SpeakerHighIcon}
      label={speaking ? 'Stop' : label}
      accessibilityHint={speaking ? 'Stops reading aloud' : 'Reads this aloud'}
      onPress={toggle}
    />
  );
}
