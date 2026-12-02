/** Phone notifications don't exist when the app runs in a browser (development and testing), so nothing to route. */
export function useNotificationRouting(signedIn: boolean) {
  void signedIn;
}
