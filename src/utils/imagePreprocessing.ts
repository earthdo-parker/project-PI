export interface PreprocessedResult {
  originalDataUrl: string;
  enhancedDataUrl: string;
  binaryDataUrl: string;
  colorSeparatedDataUrl: string;
  width: number;
  height: number;
  resizedWidth: number;
  resizedHeight: number;
  fileType: string;
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar ke canvas.'));
    img.src = dataUrl;
  });
}

function inferMimeType(dataUrl: string): string {
  const m = dataUrl.match(/^data:([^;]+);/);
  return m ? m[1] : 'image/jpeg';
}

/**
 * Rotate image 90 degrees clockwise.
 */
export async function rotateImage90(dataUrl: string): Promise<string> {
  const img = await loadImage(dataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalHeight;
  canvas.height = img.naturalWidth;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  return canvas.toDataURL('image/png');
}

/**
 * Crop image to a centered region of interest (keeps 70% width x 70% height)
 * to help remove cluttered backgrounds around medicine packaging.
 */
export async function cropCenterRegion(dataUrl: string): Promise<string> {
  const img = await loadImage(dataUrl);
  const sx = Math.round(img.naturalWidth * 0.12);
  const sy = Math.round(img.naturalHeight * 0.12);
  const sw = Math.round(img.naturalWidth * 0.76);
  const sh = Math.round(img.naturalHeight * 0.76);

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  return canvas.toDataURL('image/png');
}

/**
 * Gentle, medicine-packaging-safe image preprocessing:
 * 1. Resize large photos to <= 1600px max edge (and gently upscale tiny photos >= 800px).
 * 2. Grayscale conversion.
 * 3. Percentile contrast stretching (preserves faint/small lettering).
 * 4. Light 3x3 unsharp mask sharpening.
 * 5. Adaptive-like Otsu/mean binary variant for a fallback OCR pass on shiny blisters.
 */
export async function preprocessImageForOcr(dataUrl: string): Promise<PreprocessedResult> {
  const img = await loadImage(dataUrl);
  const origW = img.naturalWidth;
  const origH = img.naturalHeight;
  const maxDim = Math.max(origW, origH);

  let scale = 1;
  if (maxDim > 1600) {
    scale = 1600 / maxDim;
  } else if (maxDim < 800 && maxDim > 0) {
    scale = Math.min(2, 1000 / maxDim);
  }

  const w = Math.max(1, Math.round(origW * scale));
  const h = Math.max(1, Math.round(origH * scale));

  // Draw resized original
  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = w;
  baseCanvas.height = h;
  const baseCtx = baseCanvas.getContext('2d');
  if (!baseCtx) {
    throw new Error('Browser tidak mendukung pemrosesan canvas 2D.');
  }
  baseCtx.drawImage(img, 0, 0, w, h);

  const imgData = baseCtx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Grayscale + histogram for gentle percentile contrast stretch
  const gray = new Uint8Array(w * h);
  const hist = new Uint32Array(256);
  for (let i = 0; i < w * h; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    gray[i] = lum;
    hist[lum]++;
  }

  const totalPixels = w * h;
  const lowCut = Math.round(totalPixels * 0.02);
  const highCut = Math.round(totalPixels * 0.98);
  let cum = 0;
  let minVal = 0;
  let maxVal = 255;
  for (let v = 0; v < 256; v++) {
    cum += hist[v];
    if (cum >= lowCut) {
      minVal = v;
      break;
    }
  }
  cum = 0;
  for (let v = 0; v < 256; v++) {
    cum += hist[v];
    if (cum >= highCut) {
      maxVal = v;
      break;
    }
  }
  const range = Math.max(30, maxVal - minVal);

  const stretched = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const s = ((gray[i] - minVal) * 255) / range;
    stretched[i] = Math.max(0, Math.min(255, Math.round(s)));
  }

  // Write enhanced grayscale + mild sharpen
  const enhCanvas = document.createElement('canvas');
  enhCanvas.width = w;
  enhCanvas.height = h;
  const enhCtx = enhCanvas.getContext('2d')!;
  const enhData = enhCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      let val = stretched[idx];
      if (x > 0 && x < w - 1 && y > 0 && y < h - 1) {
        const avgNeighbors =
          (stretched[idx - 1] +
            stretched[idx + 1] +
            stretched[idx - w] +
            stretched[idx + w]) /
          4;
        val = Math.max(0, Math.min(255, Math.round(val + 0.35 * (val - avgNeighbors))));
      }
      enhData.data[idx * 4] = val;
      enhData.data[idx * 4 + 1] = val;
      enhData.data[idx * 4 + 2] = val;
      enhData.data[idx * 4 + 3] = 255;
    }
  }
  enhCtx.putImageData(enhData, 0, 0);

  // Build gentle global Otsu-like binary version for glossy/high-contrast packaging fallback
  let sum = 0;
  for (let i = 0; i < totalPixels; i++) sum += stretched[i];
  const mean = sum / Math.max(1, totalPixels);
  const threshold = Math.max(95, Math.min(185, mean * 0.92));

  const binCanvas = document.createElement('canvas');
  binCanvas.width = w;
  binCanvas.height = h;
  const binCtx = binCanvas.getContext('2d')!;
  const binData = binCtx.createImageData(w, h);
  for (let i = 0; i < totalPixels; i++) {
    const v = stretched[i] >= threshold ? 255 : 0;
    binData.data[i * 4] = v;
    binData.data[i * 4 + 1] = v;
    binData.data[i * 4 + 2] = v;
    binData.data[i * 4 + 3] = 255;
  }
  binCtx.putImageData(binData, 0, 0);

  // Build color-separated inverted version for white text printed on green/red/blue glossy strips (e.g. PROMAG)
  // On green strips: Red channel is very dark while white text stays very bright -> invert so text is dark on white!
  const csCanvas = document.createElement('canvas');
  csCanvas.width = w;
  csCanvas.height = h;
  const csCtx = csCanvas.getContext('2d')!;
  const csData = csCtx.createImageData(w, h);
  for (let i = 0; i < totalPixels; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const minChannel = Math.min(r, g, b); // Low on saturated green/red/blue, high on white text!
    const inverted = minChannel > 135 ? 0 : 255; // Dark text on pure white background
    csData.data[i * 4] = inverted;
    csData.data[i * 4 + 1] = inverted;
    csData.data[i * 4 + 2] = inverted;
    csData.data[i * 4 + 3] = 255;
  }
  csCtx.putImageData(csData, 0, 0);

  return {
    originalDataUrl: dataUrl,
    enhancedDataUrl: enhCanvas.toDataURL('image/png'),
    binaryDataUrl: binCanvas.toDataURL('image/png'),
    colorSeparatedDataUrl: csCanvas.toDataURL('image/png'),
    width: origW,
    height: origH,
    resizedWidth: w,
    resizedHeight: h,
    fileType: inferMimeType(dataUrl),
  };
}
