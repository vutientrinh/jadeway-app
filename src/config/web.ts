/** The web app, where staff work. Set `EXPO_PUBLIC_WEB_URL` for a deployed build; the default is the local web dev server. */
export const webUrl = (process.env.EXPO_PUBLIC_WEB_URL ?? 'http://localhost:5173').replace(/\/$/, '');
