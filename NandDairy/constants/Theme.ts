import { Platform } from 'react-native';

// Colours follow the maroon, gold and cream of the Nand Dairy price list.
export const C = {
  bg: '#F8F5EF', white: '#FFFFFF', soft: '#F3EEE4', border: '#EAE3D6',
  text: '#241C1A', muted: '#6F645F', faint: '#A0958E',
  primary: '#7A1230', primaryDark: '#4A0A1D', primarySoft: '#F6E7EA',
  gold: '#C2902F', goldSoft: '#FBF1DC',
  success: '#1F7A4D', successSoft: '#E5F3EB',
  warning: '#9A6200', warningSoft: '#FBF0D8',
  danger: '#B3261E', dangerSoft: '#FBE9E7',
  teal: '#1D7A8C',
};

export const SERIF = Platform.select({ web: 'Georgia, "Times New Roman", serif', ios: 'Georgia', default: 'serif' });

export const shadow = {
  shadowColor: '#4A2A10', shadowOpacity: 0.07, shadowRadius: 16,
  shadowOffset: { width: 0, height: 4 }, elevation: 2,
};
