import { Linking } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { PORTAL_URL } from '@/api/client';
import { giv } from '@/content/site';

/* Leaving the app: the student portal (in an in-app browser, in our colours), a phone call or an email. */

export const openPortal = (path = '') =>
  void WebBrowser.openBrowserAsync(`${PORTAL_URL}${path}`, { toolbarColor: '#0e4a36', controlsColor: '#ffffff', showTitle: true }).catch(() => {});

export const openWeb = (url: string) => void WebBrowser.openBrowserAsync(url, { toolbarColor: '#0e4a36', controlsColor: '#ffffff' }).catch(() => {});

export const call = (phone: string) => void Linking.openURL(`tel:${phone.replace(/\s/g, '')}`).catch(() => {});

export const callGiv = () => call(giv.phone);

export const emailGiv = () => void Linking.openURL(`mailto:${giv.email}`).catch(() => {});
