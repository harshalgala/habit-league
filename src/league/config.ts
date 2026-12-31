const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';

export const config = {
  url,
  key,
  /** False in a build made without the online service: habits work, leagues say so plainly. */
  enabled: !!url && !!key,
  /** Text-message codes cost money to send, so they stay off until a provider is set up. */
  phoneSignIn: process.env.EXPO_PUBLIC_PHONE_SIGN_IN === '1',
};
