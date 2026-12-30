const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const { recognize, testVision } = require('./ai');
const { resolveAnswer, resolveOcrAnswer } = require('./matcher');
const { warmOcr, extractText } = require('./ocr');
const { readWordBank } = require('./word');
const { HttpError } = require('./http-error');

const root = path.join(__dirname, '..');
const privateDir = path.join(root, '.local');
const builtin = require('../work/questions.json');
const port = Number(process.env.PORT || 18766);
const publicUrl = new URL('https://gy.cvzs.cc.cd');
const initialSettings = { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: '' };
const sharedAddresses = Object.values(os.networkInterfaces()).flat().filter(info =>
  info.family === 'IPv4' && !info.internal && !info.address.startsWith('169.254.')
).map(info => info.address);
const localNames = new Set(['localhost', '127.0.0.1']);
const originsByHost = new Map([...localNames, ...sharedAddresses].map(address => {
  const host = address + ':' + port;
  return [host, 'http://' + host];
}));
originsByHost.set(publicUrl.host, publicUrl.origin);
const proxyHeaders = ['forwarded', 'x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto', 'cf-connecting-ip'];
const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']]
]);

function readPrivate(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(privateDir, name), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return fallback;
    throw new Error('无法读取本地配置文件 ' + name, { cause: error });
  }
}

function writePrivate(name, value) {
  fs.mkdirSync(privateDir, { recursive: true, mode: 0o700 });
  const destination = path.join(privateDir, name);
  const temporary = destination + '.tmp';
  fs.writeFileSync(temporary, JSON.stringify(value), { mode: 0o600 });
  fs.renameSync(temporary, destination);
}

let settings = readPrivate('settings.json', initialSettings);
let bank = readPrivate('bank.json', null);

function settingsForClient(canConfigure) {
  if (!canConfigure) return { canConfigure };
  return {
    baseUrl: settings.baseUrl,
    model: settings.model,
    hasKey: Boolean(settings.apiKey),
    canConfigure,
    bankName: bank?.name ?? '内置化妆品题库',
    questionCount: (bank?.questions ?? builtin).length
  };
}

function validateSettings(value) {
  const baseUrl = typeof value?.baseUrl === 'string' ? value.baseUrl.trim() : '';
  const model = typeof value?.model === 'string' ? value.model.trim() : '';
  const apiKey = typeof value?.apiKey === 'string' ? value.apiKey.trim() : settings.apiKey;
  let url;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new HttpError(400, '请输入完整的 API Base URL，例如 https://api.openai.com/v1。');
  }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new HttpError(400, 'API Base URL 需要是 HTTP 或 HTTPS 地址。');
  }
  if (url.protocol === 'http:' && !localNames.has(url.hostname) && url.hostname !== '[::1]') {
    throw new HttpError(400, '远程 AI 接口请使用 HTTPS，本机模型可以使用 HTTP。');
  }
  if (!model || model.length > 200) throw new HttpError(400, '请填写视觉模型名称。');
  if (apiKey.length > 4096 || /[^\x21-\x7e]/.test(apiKey)) throw new HttpError(400, 'API Key 格式有误。');
  const normalizedUrl = url.href.replace(/\/+$/, '').replace(/\/chat\/completions$/, '');
  if (normalizedUrl !== settings.baseUrl && settings.apiKey && typeof value?.apiKey !== 'string') {
    throw new HttpError(400, '更换接口地址时请重新输入该服务的 API Key。');
  }
  return { baseUrl: normalizedUrl, model, apiKey };
}

async function readBody(req, limit) {
  if (Number(req.headers['content-length']) > limit) throw new HttpError(413, '上传文件过大。');
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > limit) {
      req.resume();
      throw new HttpError(413, '上传文件过大。');
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function readJson(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new HttpError(415, '请求格式有误。');
  }
  const body = await readBody(req, 8192);
  try {
    return JSON.parse(body);
  } catch {
    throw new HttpError(400, '设置格式有误。');
  }
}

function verifyImage(bytes, type) {
  switch (type) {
    case 'image/jpeg': return bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
    case 'image/png': return bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
    case 'image/webp': return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
    default: return false;
  }
}

function sendJson(res, code, value) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}

async function handleApi(req, res, pathname, isLocal) {
  const controller = new AbortController();
  res.on('close', () => controller.abort());

  switch (req.method + ' ' + pathname) {
    case 'GET /api/settings':
      return settingsForClient(isLocal);
    case 'PUT /api/settings': {
      if (!isLocal) throw new HttpError(403, '请在启动服务的电脑上配置 AI。');
      const nextSettings = validateSettings(await readJson(req));
      writePrivate('settings.json', nextSettings);
      settings = nextSettings;
      return settingsForClient(isLocal);
    }
    case 'POST /api/test': {
      if (!isLocal) throw new HttpError(403, '请在启动服务的电脑上测试 AI。');
      await testVision(validateSettings(await readJson(req)), controller.signal);
      return { ok: true };
    }
    case 'POST /api/recognize': {
      const type = req.headers['content-type'];
      const bytes = await readBody(req, 8 * 1024 * 1024);
      if (!verifyImage(bytes, type)) throw new HttpError(415, '请选择 JPG、PNG 或 WebP 图片。');
      const activeQuestions = bank ? [...bank.questions, ...builtin] : builtin;
      const text = await extractText(bytes, controller.signal).catch(() => '');
      const localAnswer = resolveOcrAnswer(text, activeQuestions);
      if (localAnswer.length) return { answer: localAnswer };
      if (controller.signal.aborted) return;
      if (!settings.apiKey || !settings.model) {
        throw new HttpError(422, '本地题库未匹配，请上传清晰完整的截图，或在电脑端设置 AI 补答。');
      }
      const result = await recognize(settings, bytes, type, controller.signal);
      const answer = resolveAnswer(result, activeQuestions);
      if (!answer.length) throw new HttpError(422, '暂无法确认答案，请上传清晰且包含完整选项的截图。');
      return { answer };
    }
    case 'POST /api/bank': {
      if (!isLocal) throw new HttpError(403, '请在启动服务的电脑上导入 Word 题库。');
      let filename;
      try {
        filename = decodeURIComponent(req.headers['x-filename'] || '').split(/[\\/]/).pop();
      } catch {
        throw new HttpError(400, '题库文件名格式有误。');
      }
      if (!/\.docx$/i.test(filename)) throw new HttpError(415, '请选择 Word（.docx）题库。');
      const bytes = await readBody(req, 5 * 1024 * 1024);
      let imported;
      try {
        imported = await readWordBank(bytes);
      } catch (error) {
        throw new HttpError(422, error.message);
      }
      if (!imported.questions.length) throw new HttpError(422, '题库里没有找到带答案的题目。');
      const nextBank = { name: filename, questions: imported.questions };
      writePrivate('bank.json', nextBank);
      bank = nextBank;
      return { bankName: bank.name, questionCount: bank.questions.length, skipped: imported.skipped };
    }
    default:
      throw new HttpError(404, '接口不存在。');
  }
}

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' blob: data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
  try {
    const host = req.headers.host?.toLowerCase();
    const origin = originsByHost.get(host);
    if (!origin || (req.headers.origin !== undefined && req.headers.origin !== origin)) {
      throw new HttpError(403, '请使用启动窗口提供的访问地址。');
    }
    const pathname = req.url.split('?')[0];
    if (pathname.startsWith('/api/')) {
      const isLocal = req.socket.remoteAddress === '127.0.0.1' &&
        localNames.has(host.split(':')[0]) && !proxyHeaders.some(name => name in req.headers);
      const result = await handleApi(req, res, pathname, isLocal);
      if (!res.destroyed) sendJson(res, 200, result);
      return;
    }
    const file = files.get(pathname);
    if (!file || req.method !== 'GET') throw new HttpError(404, '页面不存在。');
    const content = await fs.promises.readFile(path.join(root, 'public', file[0]));
    res.writeHead(200, { 'Content-Type': file[1], 'Cache-Control': 'no-cache' });
    res.end(content);
  } catch (error) {
    if (res.destroyed) return;
    if (error instanceof HttpError) sendJson(res, error.status, { error: error.message });
    else {
      console.error(error.message);
      sendJson(res, 500, { error: '本地服务出错，请查看电脑上的启动窗口。' });
    }
  }
});

server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? '端口 ' + port + ' 已在使用，请检查是否已经启动。' : error.message);
  process.exitCode = 1;
});

server.listen(port, '0.0.0.0', () => {
  warmOcr().catch(() => console.error('本地图片识别启动失败，已配置的 AI 仍可使用。'));
  const localUrl = 'http://127.0.0.1:' + port + '/';
  console.log('电脑访问  ' + localUrl);
  for (const address of sharedAddresses) {
    console.log('手机访问  http://' + address + ':' + port + '/');
  }
  console.log('公网访问  ' + publicUrl.href);
  if (!sharedAddresses.length) console.log('电脑连接 Wi-Fi 后重启服务，即可查看手机访问地址。');
  if (process.argv.includes('--open') && process.platform === 'win32') {
    const browser = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', localUrl], { stdio: 'ignore', windowsHide: true });
    browser.on('error', () => {});
  }
});
