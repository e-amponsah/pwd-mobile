/*
 * Adds what app.json can't hold: the Firebase file Android needs for push notifications (FCM).
 *
 * Where the file comes from, in order:
 *   1. GOOGLE_SERVICES_JSON: an EAS "file" environment variable (set on expo.dev, or with `eas env:create`).
 *      Use this if you don't want the file in git.
 *   2. ./google-services.json in this folder. EAS only uploads files git tracks, so commit it if you use this way
 *      (Firebase says this file is safe to commit: it only identifies the app).
 * Without either, the app still builds and runs, but Android can't receive notifications.
 */
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const local = path.join(__dirname, 'google-services.json');
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON ?? (fs.existsSync(local) ? './google-services.json' : undefined);
  return {
    ...config,
    android: { ...config.android, ...(googleServicesFile ? { googleServicesFile } : {}) },
  };
};
