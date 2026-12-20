import { describe, expect, it, vi } from 'vitest';
import { Code } from '@/v3d/entity';
import { useExportList } from '@/store/exportList';
import { restoreSettings } from './generatorHistory';

describe('generator download history', () => {
  it('restores a detached snapshot into the live menu and queues a rebuild', () => {
    const menu = {
      options: { code: new Code({ active: true }), content: 'https://example.org/a' },
      scheduleAutoGenerate: vi.fn(),
    };
    const store = useExportList();
    store.add({ options: menu.options });
    const [item] = store.getCollection();
    menu.options.content = 'https://example.org/b';
    menu.options.code.block.ratio = 60;
    menu.options.code.color = '#000000';

    restoreSettings(menu, item.options);
    expect(menu.options.content).toBe('https://example.org/a');
    expect(menu.options.code).toBeInstanceOf(Code);
    expect(menu.options.code.block.ratio).toBe(100);
    expect(menu.options.code.color).toBeNull();
    expect(menu.scheduleAutoGenerate).toHaveBeenCalledOnce();
    menu.options.code.block.ratio = 80;
    expect(item.options.code.block.ratio).toBe(100);
    store.removeItem(item);
  });

  it.each([null, '{', [], { nametag: {} }, { code: { block: null } }])(
    'ignores damaged or unrelated settings %j', saved => {
      const menu = { options: { code: new Code() }, scheduleAutoGenerate: vi.fn() };
      restoreSettings(menu, saved);
      expect(menu.options.code.block.ratio).toBe(100);
      expect(menu.scheduleAutoGenerate).not.toHaveBeenCalled();
    },
  );
});
