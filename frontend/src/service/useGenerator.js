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
 * @param {number} [opts.exportTimer=5000] — delay before export runs, matches the progress modal
 */
export function useGenerator({ containerId = 'container3d', fileName, exportTimer = 5000 } = {}) {
  const storeExport = useExportList();
  const v3dFacade = markRaw(new V3DFacade({ debug: false }));

  const expSettings = reactive({ active: false, ascii: false, multiple: false });
  const options = ref({});
  const sceneReady = ref(false);
  const isGenerating = ref(false);
  const exportModalVisible = ref(false);
  const exportWarning = ref('');
  const historyDownloadModalVisible = ref(false);

  let camera = null;
  let renderer = null;
  let scene = null;

  onBeforeUnmount(() => {
    v3dFacade.dispose();
    camera = null;
    renderer = null;
    scene = null;
  });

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
    camera = markRaw(v3dFacade.getCamera());
    renderer = markRaw(v3dFacade.getRenderer());
    scene = markRaw(v3dFacade.getScene());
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

  function exportSTL() {
    exportWarning.value = '';
    exportModalVisible.value = true;
    setTimeout(async () => {
      try {
        await v3dFacade.exportSTL({
          binary: !expSettings.ascii,
          multiple: expSettings.multiple,
          filename: `${_name()}.stl`,
          onWarning: (warning) => { exportWarning.value = warning; },
        });
        _recordExport();
      } catch (error) {
        console.error(error);
        ElMessage.error(error instanceof Error ? error.message : 'Не удалось экспортировать STL.');
      }
    }, exportTimer);
  }

  function exportOBJ() {
    exportWarning.value = '';
    exportModalVisible.value = true;
    setTimeout(async () => {
      await v3dFacade.exportOBJ(`${_name()}.obj`, {
        onWarning: (warning) => { exportWarning.value = warning; },
      });
      _recordExport();
    }, exportTimer);
  }

  function export3MF() {
    exportWarning.value = '';
    exportModalVisible.value = true;
    setTimeout(async () => {
      try {
        await v3dFacade.export3MF({ filename: `${_name()}.3mf` });
        _recordExport();
      } catch (error) {
        exportModalVisible.value = false;
        ElMessage.error(error instanceof Error ? error.message : 'Не удалось экспортировать 3MF.');
      }
    }, exportTimer);
  }

  function exportPNG() {
    if (!renderer || !scene || !camera) return;
    const container = document.getElementById(containerId);
    const origWidth = container.clientWidth;
    const origHeight = container.clientHeight;
    const origPixelRatio = renderer.getPixelRatio();

    const scale = 3;
    renderer.setPixelRatio(scale);
    renderer.setSize(origWidth, origHeight);
    renderer.render(scene, camera);

    const dataUrl = renderer.domElement.toDataURL('image/png');

    renderer.setPixelRatio(origPixelRatio);
    renderer.setSize(origWidth, origHeight);

    const a = document.createElement('a');
    a.href = dataUrl;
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
    exportSTL,
    exportOBJ,
    export3MF,
    exportPNG,
    fillExportList,
    generatorMenu,
    historyStore,
    recoveryModel,
  };
}
