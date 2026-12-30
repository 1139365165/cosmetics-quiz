function normalizeText(value) {
  if (typeof value !== 'string') return '';

  // Fold full-width ASCII without folding superscripts or other amount notation.
  return value.normalize('NFC')
    .replace(/[！-～]/g, char => String.fromCharCode(char.charCodeAt(0) - 0xfee0))
    .replace(/\s+/gu, ' ')
    .trim()
    .replace(/(?<=\p{Script=Han}) (?=[\p{Script=Han}0-9,.!?;:、。])|(?<=[0-9,.!?;:、。]) (?=\p{Script=Han})/gu, '');
}

function normalizeStem(value) {
  if (typeof value !== 'string') return '';
  const stem = value.trimStart().replace(/^第\s*[0-9０-９]+\s*题(?:\s*[:：.．]\s*|\s+)/u, '');
  return normalizeText(stem).replace(/[。.!?]$/u, '').trimEnd();
}

function normalizeKey(value) {
  return normalizeText(value).replace(/[a-z]/g, char => char.toUpperCase());
}

function indexOptions(options) {
  if (!Array.isArray(options) || options.length === 0) return null;

  const byKey = new Map();
  for (const option of options) {
    const key = normalizeKey(option?.key);
    const text = normalizeText(option?.text);
    if (!key || !text || byKey.has(key)) return null;
    byKey.set(key, { key: option.key, text: option.text, normalizedText: text });
  }
  return byKey;
}

function selectOptions(answer, byKey) {
  if (!Array.isArray(answer) || answer.length === 0) return null;

  const selected = new Set();
  for (const label of answer) {
    const option = byKey.get(normalizeKey(label));
    if (!option) return null;
    selected.add(option);
  }
  return selected;
}

function readBankAnswer(answer, byKey) {
  if (Array.isArray(answer)) return selectOptions(answer, byKey);
  const key = normalizeKey(answer);
  if (byKey.has(key)) return selectOptions([key], byKey);
  if (/^[A-Z]+$/.test(key)) return selectOptions(key.split(''), byKey);
  return null;
}

function displayOptions(byKey, selected) {
  if (!selected) return [];
  return [...byKey.values()]
    .filter(option => selected.has(option))
    .map(({ key, text }) => ({ key, text }));
}

function resolveAnswer(modelResult, questions) {
  if (modelResult?.readable !== true) return [];

  const stem = normalizeStem(modelResult.stem);
  const screenshotOptions = indexOptions(modelResult.options);
  if (!stem || !screenshotOptions || screenshotOptions.size < 2 ||
      [...screenshotOptions.keys()].some(key => !/^[A-Z]$/.test(key))) return [];

  const fallback = () => displayOptions(
    screenshotOptions, selectOptions(modelResult.answer, screenshotOptions)
  );

  const screenshotByText = new Map(
    [...screenshotOptions.values()].map(option => [option.normalizedText, option])
  );
  if (!Array.isArray(questions) || screenshotByText.size !== screenshotOptions.size) {
    return fallback();
  }

  let bankSelection;
  for (const question of questions) {
    if (normalizeStem(question?.stem) !== stem) continue;

    const bankOptions = indexOptions(question.options);
    if (!bankOptions || bankOptions.size !== screenshotByText.size) continue;
    const bankTexts = new Set([...bankOptions.values()].map(option => option.normalizedText));
    if (bankTexts.size !== screenshotByText.size ||
        [...bankTexts].some(text => !screenshotByText.has(text))) continue;

    const answer = readBankAnswer(question.answer, bankOptions);
    if (!answer) return fallback();

    const remapped = new Set([...answer].map(option => screenshotByText.get(option.normalizedText)));
    if (bankSelection && (bankSelection.size !== remapped.size ||
        [...remapped].some(option => !bankSelection.has(option)))) return fallback();
    bankSelection = remapped;
  }

  return bankSelection ? displayOptions(screenshotOptions, bankSelection) : fallback();
}

const optionLine = /^([A-Z])(?:\s*[.、,:：()（）\])]+\s*|\s+)(.+)$/;

function resolveOcrAnswer(text, questions) {
  const lines = text.split(/\r?\n/).map(normalizeText).filter(Boolean);
  const labels = lines.map(line => line.match(optionLine));
  const byStem = new Map();
  for (const question of questions) {
    const stem = normalizeStem(question.stem);
    if (!byStem.has(stem)) byStem.set(stem, []);
    byStem.get(stem).push(question);
  }

  const firstOption = labels.findIndex(label => label?.[1] === 'A');
  if (firstOption < 1) return [];
  const indexes = [];
  for (let i = firstOption; i < lines.length; i++) {
    if (!labels[i]) continue;
    if (labels[i][1] !== String.fromCharCode(65 + indexes.length)) return [];
    indexes.push(i);
  }
  if (indexes.length < 2) return [];

  let candidates;
  let expectedStem;
  let titleEnd = firstOption;
  for (let i = firstOption - 1; i >= Math.max(1, firstOption - 3); i--) {
    if (/^(判断题|单选题|多选题|单项选择题|多项选择题)$/.test(lines[i])) {
      titleEnd = i;
      break;
    }
  }
  for (let start = Math.max(0, titleEnd - 16); start < titleEnd; start++) {
    const firstLine = lines[start].replace(/^\d+\s*[.、)）]\s*(?!\d)/, '');
    const key = normalizeStem([firstLine, ...lines.slice(start + 1, titleEnd)].join(' '));
    if (!byStem.has(key)) continue;
    if (expectedStem && expectedStem !== key) return [];
    expectedStem = key;
    candidates = byStem.get(key);
  }
  if (!candidates) return [];

  const optionTexts = new Set(candidates.flatMap(question => question.options.map(option => normalizeText(option.text))));
  const options = [];
  for (const [position, line] of indexes.entries()) {
    const [, key, firstText] = labels[line];
    const end = indexes[position + 1] ?? Math.min(lines.length, line + 7);
    let text = firstText;
    const matches = new Set();
    for (let i = line; i < end; i++) {
      if (i > line) text += ' ' + lines[i];
      const normalized = normalizeText(text);
      if ((position === indexes.length - 1 || i === end - 1) && optionTexts.has(normalized)) {
        matches.add(normalized);
      }
    }
    if (matches.size !== 1) return [];
    options.push({ key, text: [...matches][0] });
  }
  return resolveAnswer({ readable: true, stem: expectedStem, options, answer: [] }, candidates);
}

module.exports = { resolveAnswer, resolveOcrAnswer };
