import { Share } from 'react-native';

/** True when the text was copied instead, because there is no share sheet. */
export const share = async (message: string) => {
  await Share.share({ message });
  return false;
};
