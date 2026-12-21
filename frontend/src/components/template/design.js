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
