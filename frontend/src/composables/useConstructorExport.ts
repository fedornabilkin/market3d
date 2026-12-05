import { ref } from 'vue';
import type { ConstructorSceneService } from '@/v3d/constructor/ConstructorSceneService';
import { sendExportScreenshot } from '@/service/sendExportScreenshot';

export function useConstructorExport(
  getService: () => ConstructorSceneService | null,
  getBaseName: () => string,
) {
  const visible = ref(false);
  const format = ref<'stl' | 'obj'>('stl');
  const onlySelected = ref(false);
  const exporting = ref(false);
  const percent = ref(0);
  const status = ref('');
  const warning = ref('');

  async function start(): Promise<void> {
    const service = getService();
    if (!service || exporting.value) return;
    exporting.value = true;
    percent.value = 0;
    warning.value = '';
    status.value = 'Подготовка модели...';
    const extension = format.value;
    const timestamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '_').slice(0, 15);
    const filename = `${getBaseName() || 'vsqr'}_${timestamp}.${extension}`;
    const onProgress = (done: number, total: number) => {
      percent.value = total === 0 ? 100 : Math.round((done / total) * 90);
      status.value = `CSG: ${done} / ${total}`;
    };
    const onWarning = (message: string) => {
      warning.value = message;
      status.value = 'Файл скачан с предупреждением';
    };
    try {
      await delay(50);
      const exporter = service.getExporter();
      if (extension === 'stl') {
        await exporter.exportSTLAsync(filename, onlySelected.value, onProgress, onWarning);
      }
      else await exporter.exportOBJAsync(filename, onlySelected.value, onProgress);
      percent.value = 100;
      status.value = warning.value ? 'Файл скачан с предупреждением' : 'Готово!';
      void sendExportScreenshot(service.getScreenshotDataUrl(), `${window.location.origin}/constructor`);
      if (!warning.value) await delay(400);
    } catch (error) {
      console.error('[Export] failed:', error);
      status.value = 'Ошибка экспорта';
      await delay(1500);
    } finally {
      exporting.value = false;
      if (!warning.value) {
        percent.value = 0;
        visible.value = false;
      }
    }
  }

  return { visible, format, onlySelected, exporting, percent, status, warning, start };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
