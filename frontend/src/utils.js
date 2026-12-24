/* eslint-disable no-plusplus */
export const save = (blob, filename) => {
  const link = document.createElement('a');
  link.style.display = 'none';
  document.body.appendChild(link);
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href)
};

export const saveAsString = (text, filename) => {
  save(new Blob([text], { type: 'text/plain' }), filename);
};

export const saveAsArrayBuffer = (buffer, filename) => {
  save(
    new Blob([buffer], { type: 'application/octet-stream' }),
    filename,
  );
};

export const dataURItoBlob = (dataURI, callback) => {
  // convert base64 to raw binary data held in a string
  // doesn't handle URLEncoded DataURIs - see SO answer #6850276 for code that does this
  const byteString = atob(dataURI.split(',')[1]);

  // separate out the mime component
  const mimeString = dataURI.split(',')[0].split(':')[1].split(';')[0]

  // write the bytes of the string to an ArrayBuffer
  const ab = new ArrayBuffer(byteString.length);
  let ia = new Uint8Array(ab);
  for (var i = 0; i < byteString.length; i++) {
    ia[i] = byteString.charCodeAt(i);
  }

  // write the ArrayBuffer to a blob, and you're done
  return new Blob([ab])
}

// https://gist.github.com/timdown/021d9c8f2aabc7092df564996f5afbbf
// eslint-disable-next-line func-names
export const trimCanvas = (function () {
  function rowBlank(imageData, width, y) {
    for (let x = 0; x < width; ++x) {
      if (imageData.data[y * width * 4 + x * 4 + 3] !== 0) return false;
    }
    return true;
  }

  function columnBlank(imageData, width, x, top, bottom) {
    for (let y = top; y < bottom; ++y) {
      if (imageData.data[y * width * 4 + x * 4 + 3] !== 0) return false;
    }
    return true;
  }

  return function (canvas, padding = 0, longSide) {
    const { width, height } = canvas;
    if (!width || !height) return canvas;

    const ctx = canvas.getContext('2d');
    const imageData = ctx.getImageData(0, 0, width, height);
    let top = 0;
    let bottom = height;
    let left = 0;
    let right = width;

    while (top < bottom && rowBlank(imageData, width, top)) ++top;
    if (top === bottom) return canvas;
    while (rowBlank(imageData, width, bottom - 1)) --bottom;
    while (columnBlank(imageData, width, left, top, bottom)) ++left;
    while (columnBlank(imageData, width, right - 1, top, bottom)) --right;

    // Round only the short side. Rasterisation can leave a partly covered
    // vertex just inside the projected bounds, even at the requested scale.
    const w = right - left;
    const h = bottom - top;
    const scale = longSide ? (longSide - 2 * padding) / Math.max(w, h) : 1;
    const targetW = Math.max(1, Math.round(w * scale));
    const targetH = Math.max(1, Math.round(h * scale));
    const copy = canvas.ownerDocument.createElement('canvas');
    copy.width = targetW + 2 * padding;
    copy.height = targetH + 2 * padding;
    copy.getContext('2d').drawImage(canvas, left, top, w, h, padding, padding, targetW, targetH);
    return copy;
  };
}());
