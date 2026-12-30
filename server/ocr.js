const path = require('node:path');
const sharp = require('sharp');
const { createWorker, OEM, PSM } = require('tesseract.js');

const { code, langPath } = require('@tesseract.js-data/chi_sim');
let workerPromise;
let busy = false;

function warmOcr() {
  if (!workerPromise) {
    workerPromise = createWorker(code, OEM.LSTM_ONLY, {
      langPath: path.join(path.dirname(langPath), '4.0.0_best_int'),
      cacheMethod: 'none',
      errorHandler: () => {}
    }).catch(error => {
      workerPromise = undefined;
      throw error;
    });
  }
  return workerPromise;
}

async function extractText(image, signal) {
  if (busy || signal.aborted) return '';
  busy = true;
  try {
    const worker = await warmOcr();
    const input = await sharp(image, { limitInputPixels: 24_000_000 })
      .autoOrient().resize({ width: 1150, height: 2600, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' }).greyscale().png().toBuffer();
    if (signal.aborted) return '';
    const { data } = await worker.recognize(input, { tessedit_pageseg_mode: PSM.SPARSE_TEXT });
    return data.text;
  } finally {
    busy = false;
  }
}

module.exports = { warmOcr, extractText };
