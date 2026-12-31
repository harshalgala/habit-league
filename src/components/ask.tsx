import { Alert, type AlertButton } from 'react-native';

/** Asks a question over whatever is on screen. */
export const ask = (title: string, message: string, buttons?: AlertButton[]) => Alert.alert(title, message, buttons);

/** Phones draw their own dialogs. The web version of this file draws them here. */
export const Dialogs = () => null;
