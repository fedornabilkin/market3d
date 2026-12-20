const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);

// History predates generator IDs. Match the menu's settings without migrating stored entries.
export function compatibleSettings(current, saved) {
  if (!record(saved) || !current || !Object.keys(current).length) return false;
  return Object.keys(current).every(key => {
    const value = saved[key];
    if (!Object.hasOwn(saved, key)) return false;
    if (!record(current[key])) return typeof value === typeof current[key];
    if (!record(value)) return false;
    return Object.entries(current[key]).every(([field, initial]) => {
      // Optional uploads and colours can be unset in a valid snapshot.
      if (['src', 'srcCustom', 'data', 'color', 'customFontData', 'customFontName'].includes(field)) {
        return value[field] == null || typeof value[field] === 'string';
      }
      if (initial == null) return true;
      return record(initial) ? record(value[field]) : typeof value[field] === typeof initial;
    });
  });
}

export function restoreSettings(menu, saved) {
  if (!compatibleSettings(menu?.options, saved)) return;
  // Preserve entity prototypes (eventActive, toJSON, etc.) and detach nested settings.
  const snapshot = JSON.parse(JSON.stringify(saved));
  for (const [key, current] of Object.entries(menu.options)) {
    if (record(current)) {
      for (const field of Object.keys(current)) current[field] = snapshot[key][field];
    } else {
      menu.options[key] = snapshot[key];
    }
  }
  // Also queue a rebuild if the menu's deep watcher is muted during generation.
  menu.scheduleAutoGenerate();
}
