import phone from '@/data/keychain-phone-preview.json';
import address from '@/data/keychain-address-preview.json';
import qr from '@/data/keychain-qr-preview.json';
import windshield from '@/data/keychain-windshield-preview.json';
import callsign from '@/data/keychain-callsign-preview.json';
import pet from '@/data/keychain-pet-preview.json';
import child from '@/data/keychain-child-preview.json';

// Keep the calculator QR distinct from the example on the home page.
const presets = { phone, address, qr, windshield, callsign, pet, child };
export const qrProductSlugs = Object.keys(presets);

export function calculatorExample(slug: string): string | undefined {
  if (slug === 'grz') return slug;
  if (qrProductSlugs.includes(slug)) return `calculator-${slug}`;
}

export function qrPreset(slug: string) {
  if (!qrProductSlugs.includes(slug)) throw new Error(`Unknown QR preset: ${slug}`);
  const { version, appVersion, ...settings } = presets[slug as keyof typeof presets];
  return structuredClone(settings);
}
