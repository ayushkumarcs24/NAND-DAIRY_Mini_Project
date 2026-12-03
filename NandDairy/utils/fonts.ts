import { Platform } from 'react-native';

// Google Sans variable font (SIL Open Font License, see /fonts/OFL.txt).
// Its four axes are italic, optical size, weight and grade.
const RANGE = {
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
  'latin-ext': 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF',
  devanagari: 'U+0900-097F,U+1CD0-1CF9,U+200C-200D,U+20A8,U+20B9,U+20F0,U+25CC,U+A830-A839,U+A8E0-A8FF',
};

const face = (set: keyof typeof RANGE, style: 'normal' | 'italic') =>
  `@font-face{font-family:'Google Sans';font-style:${style};font-weight:400 700;font-display:swap;` +
  `src:url(/fonts/google-sans-${set}-full-${style}.woff2) format('woff2');unicode-range:${RANGE[set]}}`;

export function loadFonts() {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || document.getElementById('nd-fonts')) return;
  const style = document.createElement('style');
  style.id = 'nd-fonts';
  style.textContent = [
    face('latin', 'normal'), face('latin-ext', 'normal'), face('devanagari', 'normal'),
    face('latin', 'italic'), face('latin-ext', 'italic'),
    `*,*::placeholder{font-family:'Google Sans',system-ui,-apple-system,'Segoe UI',sans-serif!important;` +
    `font-optical-sizing:auto;font-variant-numeric:tabular-nums}`,
    `body{-webkit-font-smoothing:antialiased}`,
    `input:focus-visible,textarea:focus-visible{outline:none}`,
    `[role=button]:focus-visible,[role=link]:focus-visible,[role=tab]:focus-visible{outline:2px solid #7A1230;outline-offset:2px}`,
  ].join('');
  document.head.appendChild(style);
}
