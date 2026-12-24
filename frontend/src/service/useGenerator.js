import { ref, reactive, markRaw, onBeforeUnmount, inject, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { V3DFacade } from '@/v3d/V3DFacade';
import { useExportList } from '@/store/exportList';
import { compatibleSettings, restoreSettings } from './generatorHistory';
import { Share } from '@/entity/share';
import { sendExportScreenshot } from '@/service/sendExportScreenshot';

/**
 * Shared scene + export plumbing for every /generator/* view.
 *
 * Each view differs only by its settings menu, tour, and filename convention;
 * everything else (V3DFacade lifecycle, STL/OBJ/PNG export, history store,
 * localStorage persistence) is identical. This composable owns that common
 * state and exposes it as plain properties so Options-API views can spread it
 * out of setup() directly.
 *
 * @param {Object} opts
 * @param {string} [opts.containerId='container3d'] — id of the DOM node hosting the renderer
 * @param {(options:Object) => string} opts.fileName — builds base filename (no extension)
 */
export function useGenerator({ containerId = 'container3d', fileName } = {}) {
  const storeExport = useExportList();
  const v3dFacade = markRaw(new V3DFacade({ debug: false }));

  const expSettings = reactive({ active: false, ascii: false, multiple: false });
  const options = ref({});
  const sceneReady = ref(false);
  const isGenerating = ref(false);
  const exportModalVisible = ref(false);
  const exportStatus = reactive({ busy: false, format: '' });
  const exportWarning = ref('');
  const historyDownloadModalVisible = ref(false);

  onBeforeUnmount(() => v3dFacade.dispose());

  const bedPalette = inject('bedPalette');
  watch(bedPalette, (palette) => {
    if (!sceneReady.value) return;
    v3dFacade.getBox().setBedPalette(palette);
    v3dFacade.render();
  });

  function initScene() {
    const container = document.getElementById(containerId);
    v3dFacade.initialize(container);
    v3dFacade.getBox().setBedPalette(bedPalette.value);
    sceneReady.value = true;
  }

  function startAnimation() {
    v3dFacade.startAnimation((time) => {
      v3dFacade.getBox().animate(false, time);
    });
  }

  function generating() {
    isGenerating.value = true;
  }

  function exportReady(newOptions) {
    expSettings.active = true;
    try {
      options.value = newOptions;
    } catch (error) {
      console.error(error);
    } finally {
      isGenerating.value = false;
    }
  }

  function menuVisible() {
    return sceneReady.value;
  }

  function _recordExport() {
    const image = v3dFacade.getImageDataUrl();
    void sendExportScreenshot(image);
    storeExport.add(new Share({ img: { src: image }, options: options.value, date: Date.now() }));
    storeExport.downloadAllUpdate();
    window.localStorage.setItem(storeExport.keyStoreAll, storeExport.getDownloadAll());
  }

  function _name() {
    return typeof fileName === 'function' ? fileName(options.value) : `model_${Date.now()}`;
  }

  // Capture the active scene on click. Delaying the call until after a
  // countdown could export a later edit or an already disposed scene.
  async function downloadModel(format, record = _recordExport) {
    if (exportStatus.busy) return;
    exportStatus.format = format;
    exportStatus.busy = true;
    exportWarning.value = '';
    exportModalVisible.value = true;
    try {
      const filename = `${_name()}.${format.toLowerCase()}`;
      const onWarning = warning => { exportWarning.value = warning; };
      if (format === 'STL') {
        await v3dFacade.exportSTL({
          binary: !expSettings.ascii,
          multiple: expSettings.multiple,
          filename,
          onWarning,
        });
      } else if (format === 'OBJ') {
        await v3dFacade.exportOBJ(filename, { onWarning });
      } else if (format === '3MF') {
        await v3dFacade.export3MF({ filename });
      }
    } catch (error) {
      exportModalVisible.value = false;
      ElMessage.error(error instanceof Error ? error.message : `Не удалось экспортировать ${format}.`);
      return;
    } finally {
      exportStatus.busy = false;
    }

    // A failure to save local history must not report a failed download.
    try {
      record();
    } catch (error) {
      console.warn('Could not record download', error);
      ElMessage.warning('Файл скачан, но сохранить запись в истории не удалось.');
    }
  }

  function exportPNG(size) {
    const box = v3dFacade.getBox();
    if (!box) return;
    const a = document.createElement('a');
    a.href = box.capturePNG(size);
    a.download = `${_name()}.png`;
    a.click();
  }

  function fillExportList() {
    let list;
    let readable = true;
    try {
      list = JSON.parse(window.localStorage.getItem(storeExport.keyStore) ?? '[]');
      if (!Array.isArray(list)) throw new TypeError('Invalid download history');
    } catch {
      // Do not overwrite an unreadable history on the next export.
      readable = false;
      list = [];
    }
    const collection = list.map((item) => new Share(item));
    storeExport.fillCollection(collection);
    storeExport.setCallback((coll) => {
      if (readable) window.localStorage.setItem(storeExport.keyStore, JSON.stringify(coll));
    });
    let downloadAll = window.localStorage.getItem(storeExport.keyStoreAll);
    if (collection.length > 0 && collection.length > downloadAll) {
      downloadAll = collection.length;
    }
    storeExport.setDownloadAll(downloadAll);
  }

  const generatorMenu = ref(null);
  const historyStore = {
    getCollection: () => storeExport.getCollection().filter(item =>
      compatibleSettings(generatorMenu.value?.options, item.options)),
    removeItem: storeExport.removeItem,
  };

  function recoveryModel(item) {
    restoreSettings(generatorMenu.value, item.options);
  }

  return {
    v3dFacade,
    storeExport,
    expSettings,
    options,
    sceneReady,
    isGenerating,
    exportModalVisible,
    exportWarning,
    historyDownloadModalVisible,
    initScene,
    startAnimation,
    generating,
    exportReady,
    menuVisible,
    exportStatus,
    downloadModel,
    exportSTL: () => downloadModel('STL'),
    exportOBJ: () => downloadModel('OBJ'),
    export3MF: () => downloadModel('3MF'),
    exportPNG,
    fillExportList,
    generatorMenu,
    historyStore,
    recoveryModel,
  };
}
