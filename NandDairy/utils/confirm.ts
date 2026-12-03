import { Alert, Platform } from 'react-native';

// Alert.alert does nothing on web, so the browser build uses window.confirm.
export function confirmAction(title: string, message: string, okText: string, onOk: () => void, destructive = false) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onOk();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: okText, style: destructive ? 'destructive' : 'default', onPress: onOk },
  ]);
}
