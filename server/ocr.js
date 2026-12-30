const path = require('node:path');
const sharp = require('sharp');
const { createWorker, OEM, PSM } = require('tesseract.js');

const { code, langPath } = require('@tesseract.js-data/chi_sim');
const slots = Array.from({ length: 2 }, () => ({ busy: false, workerPromise: undefined }));
const waiting = [];

function warmWorker(slot) {
  if (!slot.workerPromise) {
    slot.workerPromise = createWorker(code, OEM.LSTM_ONLY, {
      langPath: path.join(path.dirname(langPath), '4.0.0_best_int'),
      cacheMethod: 'none',
      errorHandler: () => {}
    }).catch(error => {
      slot.workerPromise = undefined;
      throw error;
    });
  }
  return slot.workerPromise;
}

function warmOcr() {
  return Promise.all(slots.map(warmWorker));
}

function acquireWorker(signal) {
  if (signal.aborted) return;
  const slot = slots.find(slot => !slot.busy);
  if (slot) {
    slot.busy = true;
    return slot;
  }

  return new Promise(resolve => {
    const claim = slot => {
      signal.removeEventListener('abort', cancel);
      resolve(slot);
    };
    const cancel = () => {
      waiting.splice(waiting.indexOf(claim), 1);
      resolve();
    };
    waiting.push(claim);
    signal.addEventListener('abort', cancel, { once: true });
  });
}

function releaseWorker(slot) {
  const claim = waiting.shift();
  if (claim) claim(slot);
  else slot.busy = false;
}

async function extractText(image, signal) {
  const slot = await acquireWorker(signal);
  if (!slot) return '';
  try {
    if (signal.aborted) return '';
    const worker = await warmWorker(slot);
    if (signal.aborted) return '';
    const input = await sharp(image, { limitInputPixels: 24_000_000 })
      .autoOrient().resize({ width: 1150, height: 2600, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' }).greyscale().png().toBuffer();
    if (signal.aborted) return '';
    const { data } = await worker.recognize(input, { tessedit_pageseg_mode: PSM.SPARSE_TEXT });
    return data.text;
  } finally {
    releaseWorker(slot);
  }
}

module.exports = { warmOcr, extractText };
