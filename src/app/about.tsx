import { Linking, View } from 'react-native';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { giv, givPrinciples, givServices } from '@/content/site';
import { space, useTheme } from '@/theme';

/** About the GIV Office: the same content as the web portal's About page (content/site.ts, from giv.knust.edu.gh). */
export default function About() {
  const t = useTheme();
  return (
    <Screen edges={[]}>
      <AppText>{giv.intro}</AppText>
      <AppText muted>
        Led by {giv.head.name}, {giv.head.title}.
      </AppText>

      <Card tone="tint">
        <AppText variant="small" muted style={{ fontWeight: '600', letterSpacing: 0.5 }}>
          OUR MISSION
        </AppText>
        <AppText variant="subheading" color={t.primary}>
          {giv.mission}
        </AppText>
        <AppText variant="small" muted style={{ fontWeight: '600', letterSpacing: 0.5, marginTop: space.sm }}>
          OUR VISION
        </AppText>
        <AppText variant="subheading">{giv.vision}</AppText>
      </Card>

      <AppText variant="heading">Our mandate</AppText>
      {givServices.map((s) => (
        <Card key={s.title}>
          <AppText variant="subheading">{s.title}</AppText>
          <AppText muted>{s.body}</AppText>
        </Card>
      ))}

      <AppText variant="heading">Our values</AppText>
      {givPrinciples.map((p) => (
        <View key={p.title} style={{ borderLeftWidth: 4, borderLeftColor: t.primary, paddingLeft: space.md, gap: 2 }}>
          <AppText variant="label">{p.title}</AppText>
          <AppText muted>{p.body}</AppText>
        </View>
      ))}

      <AppText variant="heading">Visit or contact us</AppText>
      <Card>
        <AppText variant="label">{giv.location}</AppText>
        <AppText>{giv.hours}</AppText>
        <AppText muted>{giv.responseTime}</AppText>
        <Button variant="secondary" icon="call-outline" label={`Call ${giv.phone}`} onPress={() => void Linking.openURL(`tel:${giv.phone.replace(/\s/g, '')}`)} />
        <Button variant="secondary" icon="mail-outline" label={`Email ${giv.email}`} onPress={() => void Linking.openURL(`mailto:${giv.email}`)} />
        <Button variant="ghost" icon="globe-outline" label="giv.knust.edu.gh" onPress={() => void Linking.openURL(giv.website)} />
        {giv.social.map((s) => (
          <Button
            key={s.label}
            variant="ghost"
            icon={s.label === 'Instagram' ? 'logo-instagram' : 'logo-twitter'}
            label={`${s.label} ${s.handle}`}
            onPress={() => void Linking.openURL(s.url)}
          />
        ))}
      </Card>
    </Screen>
  );
}
