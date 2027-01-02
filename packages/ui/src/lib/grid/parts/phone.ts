/** `true` on a screen of a phone. A panel reads it when it opens: only the browser opens one. */
export const phone = () => matchMedia('(max-width: 600px)').matches;
