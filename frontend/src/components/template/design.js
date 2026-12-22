export const discussionUrl = 'https://t.me/+dSgck2GM29syZTQ6';
export const designs = ['cloud', 'draft', 'mallow'];
const key = 'vsqr-design';

export function loadDesign() {
  try {
    const saved = localStorage.getItem(key);
    if (designs.includes(saved)) return saved;
  } catch {
    // Browsers may disable storage.
  }
  return designs[0];
}

export function saveDesign(design) {
  try {
    localStorage.setItem(key, design);
  } catch {
    // The selection still applies until the next reload.
  }
}

// Print bed colours are rendered by Three.js, including the scale and tick marks.
export const bedPalettes = {
  cloud: {
    light: { background: '#eeedfc', grid: '#6f65b4', ruler: '#56517f', minor: 0.11, major: 0.32 },
    dark: { background: '#262437', grid: '#b0a7f8', ruler: '#c9c4fa', minor: 0.10, major: 0.30 },
  },
  draft: {
    light: { background: '#e6f3fd', grid: '#2775af', ruler: '#164b7b', minor: 0.16, major: 0.44 },
    dark: { background: '#122c47', grid: '#72beff', ruler: '#b4ddff', minor: 0.15, major: 0.44 },
  },
  mallow: {
    light: { background: '#ffede6', grid: '#c0617c', ruler: '#843a55', minor: 0.10, major: 0.30 },
    dark: { background: '#3a2431', grid: '#f199ae', ruler: '#ffc0cb', minor: 0.10, major: 0.32 },
  },
};
