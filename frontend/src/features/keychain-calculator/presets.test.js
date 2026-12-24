import { describe, expect, it } from 'vitest';
import { Box3, Group, Vector3 } from 'three';
import { demoSettings, exampleRoute, settingsForExample } from '@/components/example/demoModels';
import config from '@/data/keychain-calculator.json';
import { calculatorExample, qrPreset, qrProductSlugs } from './presets';
import { defaultWhistleSettings, makeWhistle } from './whistle';

describe('calculator model links', () => {
  it('gives every active product its own generator link', () => {
    const products = config.products.filter(product => product.state === 'active');
    const links = products.map(({ slug }) => exampleRoute(calculatorExample(slug)));
    expect(new Set(links.map(link => link.query.example)).size).toBe(products.length);
    expect(exampleRoute(calculatorExample('grz'))).toEqual(exampleRoute('grz'));
    expect(exampleRoute(calculatorExample('whistle')).name).toBe('GeneratorWhistle');
  });

  it.each(qrProductSlugs)('opens an independent editable copy of the %s preview', slug => {
    const link = exampleRoute(calculatorExample(slug));
    expect(link.name).toBe('GeneratorQR');
    const preview = qrPreset(slug);
    const editor = settingsForExample(link, 'qr');
    expect(JSON.parse(JSON.stringify(editor))).toEqual(preview);
    expect(settingsForExample(link, 'grz')).toBeUndefined();
    editor.text.message = 'Edited';
    editor.code.block.ratio = 12;
    editor.code.active = false;
    editor.code.eventActive();
    editor.icon.eventActive();
    expect(qrPreset(slug)).toEqual(preview);
    expect(settingsForExample(link, 'qr')).toMatchObject(preview);
  });

  it('keeps the original gallery QR and ignores unknown or ambiguous products', () => {
    expect(calculatorExample('qr')).not.toBe('qr');
    expect(demoSettings('qr').icon.name).toBe('check');
    expect(demoSettings(calculatorExample('qr')).icon.active).toBe(false);
    for (const example of ['calculator-__proto__', 'calculator-unknown', ['calculator-phone']]) {
      expect(settingsForExample({ query: { example } }, 'qr')).toBeUndefined();
    }
  });

  it('preserves the whistle geometry, colors and initial scale', () => {
    const link = exampleRoute(calculatorExample('whistle'));
    const { whistle } = settingsForExample(link, 'whistle');
    expect(whistle).toEqual(defaultWhistleSettings());
    const size = parts => new Box3().setFromObject(new Group().add(...Object.values(parts)), true).getSize(new Vector3());
    const preview = makeWhistle();
    const editor = makeWhistle(whistle);
    expect(size(editor)).toEqual(size(preview));
    expect(editor.body.children[0].material.color.getHexString()).toBe(whistle.bodyColor.slice(1));
    expect(editor.vents.children[0].material.color.getHexString()).toBe(whistle.trimColor.slice(1));
    whistle.scale = 150;
    expect(size(makeWhistle(whistle)).distanceTo(size(preview).multiplyScalar(1.5))).toBeLessThan(1e-5);
    expect(settingsForExample(link, 'whistle').whistle.scale).toBe(100);
  });
});
