import { getLocales } from 'expo-localization';

const CODES: Record<string, string> = {
  IN: '91', US: '1', CA: '1', GB: '44', AU: '61', NZ: '64', IE: '353', SG: '65', AE: '971', ZA: '27', PK: '92', BD: '880',
  LK: '94', NP: '977', DE: '49', FR: '33', ES: '34', IT: '39', NL: '31', BR: '55', MX: '52', JP: '81', PH: '63', MY: '60',
  ID: '62', NG: '234', KE: '254',
};

/** "+91 " for a phone set to India, or just "+" where we don't know. */
export const dialPrefix = () => {
  const code = CODES[getLocales()[0]?.regionCode ?? ''];
  return code ? `+${code} ` : '+';
};
