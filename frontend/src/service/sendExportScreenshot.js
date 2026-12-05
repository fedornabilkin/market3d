import { dataURItoBlob } from '@/utils';
import { useUrlCreator } from '@/service/urlCreator';

export async function sendExportScreenshot(image, url = window.location.origin + window.location.pathname) {
  const { host } = window.location;
  if (!image || host.includes('localhost')) return;

  try {
    const { endpoint } = useUrlCreator('/api/image', { url, host });
    const response = await fetch(endpoint.value, {
      method: 'POST',
      headers: { 'Content-Type': 'image/png' },
      body: dataURItoBlob(image),
    });
    if (!response.ok) console.warn('Screenshot upload failed', response.status);
  } catch (error) {
    console.warn('Screenshot upload failed', error);
  }
}
