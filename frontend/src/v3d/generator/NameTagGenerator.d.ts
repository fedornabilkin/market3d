import type { Object3D } from 'three';
import type { FontData } from 'three/examples/jsm/loaders/FontLoader.js';
import BaseGenerator, { type KeychainBuildOpts } from './base';

export interface NameTagOptions {
  message?: string;
  fontName?: string;
  customFontData?: FontData | string | null;
  customFontName?: string | null;
  size?: number;
  depth?: number;
  letterSpacing?: number;
  color?: string | null;
  backing?: { active: boolean; padding?: number; depth?: number; color?: string; curveSegments?: number };
  bevel?: { active: boolean; size?: number; thickness?: number; segments?: number };
  hollow?: { active: boolean; wallThickness?: number; floorThickness?: number };
  randomHeight?: { active: boolean; variance?: number; seed?: number };
  keychain?: KeychainBuildOpts['kc'];
}

export function getBundledFontList(): { value: string; label: string }[];

export default class NameTagGenerator extends BaseGenerator {
  constructor(options?: NameTagOptions);
  generate(): Record<string, Object3D>;
}
