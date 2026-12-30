@echo off
chcp 65001 >nul
title 化妆品检查培训 - 在线答题网站
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo 未检测到 Node.js，请先安装 Node.js 后重试。
  pause
  exit /b 1
)
node -e "const fs=require('fs'),src=fs.readFileSync(process.argv[1],'utf8');new Function('scriptFile','require',src.slice(src.lastIndexOf('//__NODE_START__')))(process.argv[1],require);" "%~f0"
pause
exit /b

//__NODE_START__
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { exec } = require('child_process');

const PORT = 18765;
const scriptDir = path.dirname(path.resolve(scriptFile));
const fallbackDir = path.join(scriptDir, 'gpt-test', 'outputs');
const defaultHtml = '化妆品检查培训在线答题.html';
const rootDir = fs.existsSync(path.join(scriptDir, defaultHtml)) ? scriptDir : (fs.existsSync(path.join(fallbackDir, defaultHtml)) ? fallbackDir : scriptDir);

function findDefaultFile() {
  const preferred = path.join(rootDir, defaultHtml);
  if (fs.existsSync(preferred)) return preferred;
  const firstHtml = fs.readdirSync(rootDir).find(name => name.toLowerCase().endsWith('.html'));
  return firstHtml ? path.join(rootDir, firstHtml) : null;
}

function printAddresses() {
  console.log('');
  console.log('========================================');
  console.log('  化妆品检查培训 · 在线答题网站');
  console.log('========================================');
  console.log(`  本机访问：   http://127.0.0.1:${PORT}/`);
  const nets = os.networkInterfaces();
  for (const [iface, list] of Object.entries(nets)) {
    for (const info of list || []) {
      if (info.family === 'IPv4' && !info.internal && !info.address.startsWith('169.254.')) {
        console.log(`  局域网访问： http://${info.address}:${PORT}/  (${iface})`);
      }
    }
  }
  console.log('========================================');
  console.log('');
}

function openBrowser() {
  if (!process.env.QUIZ_NO_OPEN) {
    exec(`start "" "http://127.0.0.1:${PORT}/"`);
  }
}

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let targetPath = urlPath === '/' ? findDefaultFile() : path.join(rootDir, urlPath);
  if (targetPath && path.resolve(targetPath).startsWith(rootDir) && fs.existsSync(targetPath) && fs.statSync(targetPath).isFile()) {
    const ext = path.extname(targetPath).toLowerCase();
    const mimeMap = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.svg': 'image/svg+xml'
    };
    res.writeHead(200, { 'Content-Type': mimeMap[ext] || 'application/octet-stream' });
    fs.createReadStream(targetPath).pipe(res);
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('未找到文件');
  }
});

server.on('error', err => {
  if (err.code === 'EADDRINUSE') {
    console.log('提示：答题网站已在运行中，正在为你打开浏览器...');
    printAddresses();
    openBrowser();
  } else {
    console.error('启动失败：', err.message);
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('答题网站启动成功！正在自动打开浏览器...');
  printAddresses();
  console.log('保持此窗口开启即可持续访问；关闭窗口或按 Ctrl+C 可停止网站。');
  openBrowser();
});
