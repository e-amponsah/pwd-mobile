import { Linking, View } from 'react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { PORTAL_URL } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { NotificationsCard } from '@/components/NotificationsCard';
import { giv } from '@/content/site';
import { space } from '@/theme';

export default function Me() {
  const { student, logout } = useAuth();
  if (!student) return null;
  const rows: [string, string][] = [
    ['Student ID', student.studentId],
    ['Programme', student.programme],
    ['College', student.college],
    ['Level', student.level],
    ['University email', student.universityEmail],
  ];

  return (
    <Screen>
      <AppText variant="title">{student.fullName}</AppText>

      <Card>
        <AppText variant="heading">From your student record</AppText>
        {rows.map(([label, value]) => (
          <View key={label} accessible accessibilityLabel={`${label}: ${value}`}>
            <AppText variant="small" muted>
              {label}
            </AppText>
            <AppText variant="label">{value}</AppText>
          </View>
        ))}
      </Card>

      <NotificationsCard />

      <Card>
        <AppText variant="heading">Talk to the GIV Office</AppText>
        <AppText muted>{giv.hours}</AppText>
        <View style={{ gap: space.sm }}>
          <Button variant="secondary" icon="call-outline" label={`Call ${giv.phone}`} onPress={() => void Linking.openURL(`tel:${giv.phone.replace(/\s/g, '')}`)} />
          <Button variant="secondary" icon="mail-outline" label={`Email ${giv.email}`} onPress={() => void Linking.openURL(`mailto:${giv.email}`)} />
          <Button variant="ghost" icon="information-circle-outline" label="About the GIV Office" onPress={() => router.push('/about')} />
        </View>
      </Card>

      <Card>
        <AppText variant="heading">Your registration</AppText>
        <AppText muted>See or change everything you told GIV, and your privacy choices, in the student portal.</AppText>
        <Button variant="secondary" icon="open-outline" label="Open my details on the web" onPress={() => void WebBrowser.openBrowserAsync(`${PORTAL_URL}/profile`)} />
      </Card>

      <Button variant="danger" icon="log-out-outline" label="Sign out" onPress={() => void logout()} />
    </Screen>
  );
}
