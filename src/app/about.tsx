import { StyleSheet, View } from 'react-native';
import {
  ClockIcon,
  EnvelopeIcon,
  GlobeIcon,
  InstagramLogoIcon,
  MapPinIcon,
  PhoneIcon,
  SirenIcon,
  XLogoIcon,
} from '@/components/icons';
import { Logo } from '@/components/Logo';
import { AppText, ListRow, Screen, Section } from '@/components/ui';
import { emergencyContacts, giv, givPrinciples, givServices } from '@/content/site';
import { call, callGiv, emailGiv, openWeb } from '@/lib/links';
import { radius, space, useTheme } from '@/theme';

/** About the GIV Office: the same content as the web portal's About page (content/site.ts, from giv.knust.edu.gh). */
export default function About() {
  const t = useTheme();
  return (
    <Screen edges={['bottom']}>
      <View style={[styles.hero, { backgroundColor: t.brand }]}>
        <Logo size={44} />
        <AppText variant="title" color={t.onBrand}>
          {giv.name}
        </AppText>
        <AppText variant="small" color={t.onBrandMuted}>
          {giv.mission}
        </AppText>
      </View>

      <View style={{ gap: space.sm }}>
        <AppText>{giv.intro}</AppText>
        <AppText variant="small" muted>
          Led by {giv.head.name}, {giv.head.title}.
        </AppText>
      </View>

      <Section title="Contact">
        <ListRow icon={PhoneIcon} title="Call" subtitle={giv.phone} external onPress={callGiv} accessibilityLabel={`Call the GIV Office, ${giv.phone}`} />
        <ListRow icon={EnvelopeIcon} title="Email" subtitle={giv.email} external onPress={emailGiv} accessibilityLabel={`Email the GIV Office, ${giv.email}`} />
        <ListRow icon={MapPinIcon} title="Visit" subtitle={giv.location} />
        <ListRow icon={ClockIcon} title="Opening hours" subtitle={`${giv.hours}. ${giv.responseTime}`} />
      </Section>

      <Section title="In an emergency">
        {emergencyContacts
          .filter((c) => c.phone !== giv.phone)
          .map((c) => (
            <ListRow
              key={c.name}
              icon={SirenIcon}
              iconTone="danger"
              title={c.name}
              subtitle={[c.phone, c.note].filter(Boolean).join(' · ')}
              external
              onPress={() => call(c.phone)}
              accessibilityLabel={`Call ${c.name}, ${c.phone}`}
            />
          ))}
      </Section>

      <Section title="What the office does">
        {givServices.map((s) => (
          <ListRow key={s.title} title={s.title} subtitle={s.body} />
        ))}
      </Section>

      <Section title="Values">
        {givPrinciples.map((p) => (
          <ListRow key={p.title} title={p.title} subtitle={p.body} />
        ))}
      </Section>

      <Section title="Online">
        <ListRow icon={GlobeIcon} title="Website" subtitle="giv.knust.edu.gh" external onPress={() => openWeb(giv.website)} />
        {giv.social.map((s) => (
          <ListRow
            key={s.label}
            icon={s.label === 'Instagram' ? InstagramLogoIcon : XLogoIcon}
            title={s.label}
            subtitle={s.handle}
            external
            onPress={() => openWeb(s.url)}
          />
        ))}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.xl, padding: space.xl, gap: space.md },
});
