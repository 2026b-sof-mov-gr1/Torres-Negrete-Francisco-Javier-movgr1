import { useWindowDimensions } from 'react-native';

import * as colorsV from './colors/colors';
import * as colorsLand from './colors/colors.land';
import * as colorsEn from './colors/colors.en';
import * as colorsEnLand from './colors/colors.en-land';

import * as textoV from './valores-texto/valores-texto';
import * as textoLand from './valores-texto/valores-texto.land';
import * as textoEn from './valores-texto/valores-texto.en';
import * as textoEnLand from './valores-texto/valores-texto.en-land';

const recursos = {
  values:          { ...colorsV,      ...textoV },
  'values-land':   { ...colorsLand,   ...textoLand },
  'values-en':     { ...colorsEn,     ...textoEn },
  'values-en-land': { ...colorsEnLand, ...textoEnLand },
};

function esIngles(): boolean {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith('en');
  } catch {
    return false;
  }
}

export function useResources() {
  const { width, height } = useWindowDimensions();
  const land = width > height;
  const en = esIngles();

  if (en && land) return recursos['values-en-land'];
  if (land) return recursos['values-land'];
  if (en) return recursos['values-en'];
  return recursos.values;
}