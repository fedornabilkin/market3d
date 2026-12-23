import { describe, expect, it } from 'vitest';
import { defaultSteleSettings } from '@/v3d/generator/SteleGenerator';
import { buildSteleFileName } from './steleFileName';

describe('Stele downloads', () => {
  it('names the inscriptions, dimensions, heart, stand and loop and distinguishes repeat downloads', () => {
    const stele = { ...defaultSteleSettings(), standDepth: 6.25, heartDepth: 4.5 };
    const name = buildSteleFileName({ stele });
    expect(name).toMatch(/^stele_Я_VSQR_40x30x3_heart4\.5_stand28x9x6\.25_key_\d+$/);
    expect(buildSteleFileName({ stele })).not.toBe(name);
  });

  it('omits inactive parts and limits the filename to safe characters', () => {
    const stele = defaultSteleSettings();
    stele.left.active = stele.standEnabled = stele.keychain.active = false;
    stele.right.message = '**Юлия** / A:*?<>|\n' + 'a'.repeat(100);
    expect(buildSteleFileName({ stele })).toMatch(/^stele_Юлия-A-a{9}_40x30x3_heart4_\d+$/);
  });
});
