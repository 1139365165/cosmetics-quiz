'use strict';

const mammoth = require('mammoth');

const QUESTION_NUMBER = /^(?:第\s*[0-9０-９]+\s*题\s*[:：、]?|[（(]\s*[0-9０-９]+\s*[）)]|[0-9０-９]+\s*(?:[、)）]|[.．](?![0-9０-９])))\s*/;
const QUESTION_TYPE = /^[【［[（(]?\s*(判断题|是非题|单项选择题|单选题|多项选择题|多选题|判断|单选|多选)(?=$|[\s】］\]）):：（(0-9０-９])\s*[】］\]）)]?\s*[:：]?\s*/;
const ANSWER_LABEL = /[【［[]\s*(?:参考答案|正确答案|答案)\s*[】］\]]\s*[:：]?\s*|(?:参考答案|正确答案|答案)\s*[:：]\s*/;
const EXPLANATION_LABEL = /[【［[]\s*(?:(?:答案|试题)?解析|解释)\s*[】］\]]\s*[:：]?\s*|(?:(?:答案|试题)?解析|解释)\s*[:：]\s*/;
const OPTION_LABEL = /(?:^|(?<=[\s？?。！!：:）)】\]]))(?:[（(]([A-Za-zＡ-Ｚａ-ｚ])[）)]|([A-Za-zＡ-Ｚａ-ｚ])[^\S\r\n]*[.．、:：)）])|^([A-Za-zＡ-Ｚａ-ｚ])[^\S\r\n]+(?=[\u3400-\u9fff0-9０-９])/gm;

const JUDGE_ANSWERS = new Map([
  ...['正确', '对', '是', '√', '✓', '✔', 'TRUE', 'T'].map(value => [value, '正确']),
  ...['错误', '错', '否', '×', '✗', '✘', 'FALSE', 'F', 'X'].map(value => [value, '错误']),
]);

function paragraphText(node) {
  if (node.type === 'text') return node.value;
  if (node.type === 'tab') return '\t';
  if (node.type === 'break') return '\n';
  return (node.children || []).map(paragraphText).join('');
}

function cellText(cell) {
  return cell.children.map(paragraphText).join('\n').trim();
}

function questionType(label) {
  if (/^(判断|是非)/.test(label)) return 'judge';
  if (label.startsWith('多')) return 'multi';
  return 'single';
}

function cleanAnswer(value) {
  return value.normalize('NFKC').toUpperCase().replace(/^[\s([【]+|[\s)\]】。.;；]+$/g, '');
}

function splitOptions(text) {
  const labels = [...text.matchAll(OPTION_LABEL)];
  const options = labels.map((label, index) => ({
    key: (label[1] || label[2] || label[3]).normalize('NFKC').toUpperCase(),
    text: text.slice(label.index + label[0].length, labels[index + 1]?.index).trim(),
  }));
  return { stem: text.slice(0, labels[0]?.index).trim(), options };
}

function paragraphQuestion(lines, type) {
  const text = lines.join('\n');
  const answerLabel = text.match(ANSWER_LABEL);
  if (!answerLabel) return null;

  const question = splitOptions(text.slice(0, answerLabel.index));
  const afterAnswer = text.slice(answerLabel.index + answerLabel[0].length);
  const explanationLabel = afterAnswer.match(EXPLANATION_LABEL);
  return {
    ...question,
    type,
    answer: afterAnswer.slice(0, explanationLabel?.index).trim(),
    explanation: explanationLabel ? afterAnswer.slice(explanationLabel.index + explanationLabel[0].length).trim() : '',
  };
}

function makeQuestion(draft, id) {
  if (!draft?.stem || !draft.answer) return null;

  let { type, options } = draft;
  const keys = new Set(options.map(option => option.key));
  if (keys.size !== options.length || options.some(option => !option.text)) return null;

  let answer = cleanAnswer(draft.answer);
  const judgeOptions = new Map(options.map(option => [option.key, JUDGE_ANSWERS.get(cleanAnswer(option.text))]));
  const judgeValues = new Set(judgeOptions.values());
  const isJudgePair = options.length === 2 && judgeValues.has('正确') && judgeValues.has('错误');
  if (type === 'judge' || (!type && (isJudgePair || (!options.length && JUDGE_ANSWERS.has(answer))))) {
    answer = (isJudgePair && judgeOptions.get(answer)) || JUDGE_ANSWERS.get(answer);
    if (!answer || (options.length && !isJudgePair)) return null;
    type = 'judge';
    options = ['正确', '错误'].map(value => ({ key: value, text: value }));
  } else {
    const letters = answer.replace(/[\s,、;/+]+/g, '');
    if (options.length < 2 || !/^[A-Z]+$/.test(letters) || [...letters].some(letter => !keys.has(letter))) return null;
    answer = [...new Set(letters)].sort().join('');
    if (type === 'single' && answer.length !== 1) return null;
    type = type || (answer.length === 1 ? 'single' : 'multi');
  }

  const question = { id, type, stem: draft.stem, options, answer };
  if (draft.explanation) question.explanation = draft.explanation;
  if (draft.difficulty) question.difficulty = draft.difficulty;
  return question;
}

function tableColumn(text) {
  const label = text.normalize('NFKC').toUpperCase().replace(/[\s:]+/g, '');
  if (/^(?:题干|题目|题目内容|试题|问题)$/.test(label)) return 'stem';
  if (/^(?:参考答案|正确答案|答案)$/.test(label)) return 'answer';
  if (/^(?:答案解析|试题解析|解析|解释)$/.test(label)) return 'explanation';
  if (label === '难度') return 'difficulty';
  if (label === '题型') return 'type';
  if (label === '选项') return 'options';
  const option = label.match(/^(?:选项)?([A-Z])(?:选项|[.、)])?$/);
  return option?.[1];
}

function tableQuestion(cells, columns) {
  const draft = { stem: '', answer: '', options: [] };
  columns.forEach((column, index) => {
    const value = cells[index];
    if (!column || !value) return;
    if (column === 'type') {
      const label = value.match(QUESTION_TYPE);
      if (label) draft.type = questionType(label[1]);
    } else if (column === 'options') {
      draft.options.push(...splitOptions(value).options);
    } else if (/^[A-Z]$/.test(column)) {
      const { stem, options } = splitOptions(value);
      const text = !stem && options.length === 1 && options[0].key === column ? options[0].text : value;
      draft.options.push({ key: column, text });
    } else {
      draft[column] = value;
    }
  });
  draft.stem = draft.stem.replace(QUESTION_NUMBER, '');
  if (!draft.options.length) Object.assign(draft, splitOptions(draft.stem));

  const answerLabel = draft.answer.match(ANSWER_LABEL);
  if (answerLabel?.index === 0) draft.answer = draft.answer.slice(answerLabel[0].length);
  const explanationLabel = draft.explanation?.match(EXPLANATION_LABEL);
  if (explanationLabel?.index === 0) draft.explanation = draft.explanation.slice(explanationLabel[0].length);
  return draft;
}

function readQuestions(document) {
  const questions = [];
  let skipped = 0;
  let lines = [];
  let sectionType;
  let currentType;

  function add(draft) {
    const question = makeQuestion(draft, questions.length + 1);
    if (question) questions.push(question);
    else skipped += 1;
  }

  function finish() {
    if (lines.length) add(paragraphQuestion(lines, currentType));
    lines = [];
  }

  function readLine(line, isNumbered) {
    const text = line.trim();
    if (!text) return;

    const unnumbered = text.replace(QUESTION_NUMBER, '');
    const headingText = unnumbered.replace(/^[一二三四五六七八九十]+[、.．]\s*/, '');
    const heading = headingText.match(QUESTION_TYPE);
    const remainder = heading && headingText.slice(heading[0].length).trim();
    if (heading && (!remainder || /^[（(]?\s*(?:共|每题|本题型)/.test(remainder))) {
      finish();
      sectionType = questionType(heading[1]);
      return;
    }

    const numberAfterType = remainder?.match(QUESTION_NUMBER);
    if (isNumbered || unnumbered !== text || numberAfterType) {
      finish();
      currentType = heading ? questionType(heading[1]) : sectionType;
      lines.push(numberAfterType ? remainder.slice(numberAfterType[0].length) : (remainder || unnumbered));
    } else if (lines.length) {
      lines.push(text);
    }
  }

  for (const block of document.children) {
    if (block.type === 'paragraph') {
      const numbered = block.numbering?.isOrdered && block.numbering.level === '0';
      paragraphText(block).split('\n').forEach((line, index) => readLine(line, numbered && index === 0));
    } else if (block.type === 'table') {
      finish();
      let columns;
      for (const row of block.children) {
        const cells = row.children.map(cellText);
        const labels = cells.map(tableColumn);
        if (labels.includes('stem') && labels.includes('answer')) {
          finish();
          columns = labels;
        } else if (columns && cells.some(Boolean)) {
          const draft = tableQuestion(cells, columns);
          draft.type ||= sectionType;
          add(draft);
        } else if (!columns) {
          cells.join('\n').split('\n').forEach(line => readLine(line, false));
        }
      }
      finish();
    }
  }
  finish();
  return { questions, skipped };
}

async function readWordBank(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('请上传非空的 Word（.docx）文件。');
  }

  let document;
  try {
    await mammoth.convertToHtml({ buffer }, {
      externalFileAccess: false,
      includeEmbeddedStyleMap: false,
      includeDefaultStyleMap: false,
      transformDocument(value) {
        // Use the parsed text structure without rendering links or loading images.
        document = value;
        return { ...value, children: [] };
      },
    });
  } catch {
    throw new Error('无法读取 Word 文件，请确认文件是有效的 .docx 文档。');
  }

  const result = readQuestions(document);
  if (!result.questions.length) {
    throw new Error('未找到可导入的题目。请检查题号、题干、选项和“答案：”是否完整。');
  }
  return result;
}

module.exports = { readWordBank };
