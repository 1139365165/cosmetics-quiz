const fs = require('fs');
const path = require('path');

const questions = JSON.parse(fs.readFileSync('work/questions.json', 'utf8'));
fs.mkdirSync('outputs', { recursive: true });

const normalizedQuestions = questions.map(item => {
  const opts = item.options.map(opt => opt.text);
  let answer = [];
  if (item.type === 'judge') {
    answer = [item.answer === '正确' ? 0 : 1];
  } else {
    answer = item.answer
      .split('')
      .map(key => item.options.findIndex(opt => opt.key === key))
      .filter(idx => idx >= 0);
  }
  return {
    id: item.id,
    type: item.type,
    stem: item.stem,
    opts,
    answer,
    explain: item.explanation,
    difficulty: item.difficulty
  };
});

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>化妆品检查培训 · 在线答题</title>
<style>
  :root {
    --bg: #f6f7f9;
    --card: #ffffff;
    --card-subtle: #f9fafb;
    --text: #0f172a;
    --text-secondary: #334155;
    --muted: #64748b;
    --border: rgba(15, 23, 42, 0.09);
    --border-strong: rgba(15, 23, 42, 0.16);
    --primary: #0f766e;
    --primary-hover: #115e59;
    --primary-soft: #f0fdfa;
    --primary-border: #99f6e4;
    --success: #059669;
    --success-soft: #ecfdf5;
    --success-border: #a7f3d0;
    --danger: #e11d48;
    --danger-soft: #fff1f2;
    --danger-border: #fecdd3;
    --warning: #b45309;
    --warning-soft: #fffbeb;
    --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.04);
    --shadow: 0 8px 28px -6px rgba(15, 23, 42, 0.07), 0 2px 6px -1px rgba(15, 23, 42, 0.03);
    --radius: 16px;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
    background: var(--bg);
    background-image:
      radial-gradient(at 12% 0%, rgba(15, 118, 110, 0.07) 0px, transparent 48%),
      radial-gradient(at 88% 8%, rgba(14, 165, 233, 0.06) 0px, transparent 45%);
    background-attachment: fixed;
    color: var(--text);
    line-height: 1.6;
    min-height: 100vh;
    -webkit-font-smoothing: antialiased;
  }
  header {
    position: sticky;
    top: 0;
    z-index: 30;
    background: rgba(255, 255, 255, 0.88);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border-bottom: 1px solid var(--border);
  }
  .hrow {
    max-width: 1140px;
    margin: 0 auto;
    padding: 12px 24px 10px;
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .brand-logo {
    width: 28px;
    height: 28px;
    border-radius: 8px;
    background: linear-gradient(135deg, #0f766e, #14b8a6);
    color: #fff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 3px 10px rgba(15, 118, 110, 0.25);
    flex-shrink: 0;
  }
  header h1 {
    font-size: 16px;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: var(--text);
  }
  .mode-tabs {
    display: flex;
    gap: 4px;
    background: var(--card-subtle);
    padding: 4px;
    border-radius: 10px;
    border: 1px solid var(--border);
  }
  .mode-tabs button {
    border: 1px solid transparent;
    background: transparent;
    color: var(--muted);
    padding: 5px 13px;
    border-radius: 7px;
    font-size: 13.5px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
  }
  .mode-tabs button:hover { color: var(--text); }
  .mode-tabs button.on {
    background: #fff;
    color: var(--primary);
    border-color: var(--border);
    box-shadow: var(--shadow-sm);
  }
  .tab-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    margin-left: 4px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    line-height: 1;
    background: var(--danger-soft);
    color: var(--danger);
    border: 1px solid var(--danger-border);
    vertical-align: middle;
  }
  .tab-badge.zero { display: none; }
  .spacer { flex: 1; }
  #timer {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: #fff;
    border: 1px solid var(--border-strong);
    color: var(--text);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    padding: 5px 13px;
    border-radius: 999px;
    font-size: 14px;
    box-shadow: var(--shadow-sm);
  }
  #timer.warn {
    background: var(--danger-soft);
    border-color: var(--danger-border);
    color: var(--danger);
  }
  .hbtn {
    border: 1px solid var(--border-strong);
    background: #fff;
    color: var(--text-secondary);
    padding: 6px 14px;
    border-radius: 9px;
    font-size: 13.5px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
  }
  .hbtn:hover { background: #f8fafc; border-color: rgba(15, 23, 42, 0.25); color: var(--text); }
  .hbtn.danger {
    background: var(--danger);
    border-color: var(--danger);
    color: #fff;
  }
  .hbtn.danger:hover { background: #be123c; border-color: #be123c; }
  .progress {
    max-width: 1140px;
    margin: 0 auto;
    padding: 0 24px 10px;
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 12.5px;
    color: var(--muted);
    font-weight: 600;
  }
  .progress .bar {
    flex: 1;
    height: 6px;
    background: #e2e8f0;
    border-radius: 999px;
    overflow: hidden;
  }
  .progress .bar i {
    display: block;
    height: 100%;
    width: 0%;
    background: linear-gradient(90deg, var(--primary), #14b8a6);
    border-radius: 999px;
    transition: width 0.25s ease;
  }
  .btn {
    border: 1px solid var(--border-strong);
    background: #fff;
    color: var(--text-secondary);
    padding: 8px 16px;
    border-radius: 10px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.16s ease;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
  }
  .btn:hover:not(:disabled) { background: #f8fafc; border-color: rgba(15, 23, 42, 0.25); color: var(--text); }
  .btn.primary {
    background: var(--primary);
    border-color: var(--primary);
    color: #fff;
    box-shadow: 0 2px 8px rgba(15, 118, 110, 0.22);
  }
  .btn.primary:hover:not(:disabled) {
    background: var(--primary-hover);
    border-color: var(--primary-hover);
    color: #fff;
    transform: translateY(-1px);
  }
  .btn.big { padding: 11px 32px; font-size: 15px; border-radius: 11px; }

  .wrap {
    max-width: 1140px;
    margin: 22px auto 56px;
    padding: 0 24px;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 290px;
    gap: 20px;
    align-items: start;
  }
  .wrap.setup-mode {
    grid-template-columns: minmax(0, 1fr);
    max-width: 760px;
  }
  .toolbar {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 11px 16px;
    margin-bottom: 16px;
    font-size: 13px;
    color: var(--muted);
    box-shadow: var(--shadow-sm);
  }
  .wrong-bar {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 14px 16px;
    margin-bottom: 16px;
    box-shadow: var(--shadow-sm);
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .wrong-bar-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }
  .wrong-summary {
    font-size: 13.5px;
    color: var(--text-secondary);
    font-weight: 600;
  }
  .wrong-summary span { color: var(--muted); font-weight: 500; font-size: 12.5px; margin-left: 6px; }
  .wrong-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .wrong-controls {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    padding-top: 10px;
    border-top: 1px solid var(--border);
  }
  .pill-group {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
  .pill-label {
    font-size: 12px;
    color: var(--muted);
    margin-right: 2px;
  }
  .pill-btn {
    border: 1px solid var(--border);
    background: var(--card-subtle);
    color: var(--text-secondary);
    padding: 4px 11px;
    border-radius: 999px;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.14s ease;
  }
  .pill-btn:hover { border-color: var(--primary-border); color: var(--primary); }
  .pill-btn.on {
    background: var(--primary-soft);
    border-color: var(--primary);
    color: var(--primary);
  }
  .btn.sm { padding: 5px 12px; font-size: 12.5px; border-radius: 8px; }
  .btn.danger-outline {
    color: var(--danger);
    border-color: var(--danger-border);
    background: #fff;
  }
  .btn.danger-outline:hover:not(:disabled) {
    background: var(--danger-soft);
    border-color: var(--danger);
    color: var(--danger);
  }
  .btn.success {
    background: var(--success);
    border-color: var(--success);
    color: #fff;
  }
  .btn.success:hover:not(:disabled) {
    background: #047857;
    border-color: #047857;
    color: #fff;
  }
  .empty-box {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 42px 28px;
    text-align: center;
    box-shadow: var(--shadow);
  }
  .empty-icon {
    width: 52px;
    height: 52px;
    margin: 0 auto 14px;
    border-radius: 14px;
    background: var(--primary-soft);
    color: var(--primary);
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .empty-box h2 { font-size: 20px; margin-bottom: 8px; }
  .empty-box p { color: var(--muted); font-size: 14px; margin-bottom: 22px; }
  .empty-box .btns { display: flex; justify-content: center; gap: 10px; flex-wrap: wrap; }
  .wrong-count-tag {
    font-size: 12px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--danger-soft);
    color: var(--danger);
    border: 1px solid var(--danger-border);
  }
  .qhead-right {
    margin-left: auto;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .qhead-right .qmark { margin-left: 0; }
  .explain-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 6px;
  }
  .wb-tip {
    font-size: 12px;
    font-weight: 600;
    color: var(--danger);
    background: var(--danger-soft);
    border: 1px solid var(--danger-border);
    padding: 2px 8px;
    border-radius: 999px;
  }
  .modal-mask {
    position: fixed;
    inset: 0;
    z-index: 100;
    background: rgba(15, 23, 42, 0.42);
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    display: none;
    align-items: center;
    justify-content: center;
    padding: 16px;
  }
  .modal-mask.show { display: flex; }
  .modal-box {
    width: 100%;
    max-width: 400px;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 22px 24px 20px;
    box-shadow: 0 20px 50px -12px rgba(15, 23, 42, 0.25);
    animation: modalIn 0.16s ease-out;
  }
  @keyframes modalIn {
    from { opacity: 0; transform: translateY(8px) scale(0.98); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
  .modal-title {
    font-size: 17px;
    font-weight: 700;
    color: var(--text);
    margin-bottom: 8px;
  }
  .modal-msg {
    font-size: 14px;
    color: var(--text-secondary);
    line-height: 1.65;
    margin-bottom: 20px;
  }
  .modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
  }
  .btn.danger {
    background: var(--danger);
    border-color: var(--danger);
    color: #fff;
  }
  .btn.danger:hover:not(:disabled) {
    background: #be123c;
    border-color: #be123c;
    color: #fff;
  }
  .setup {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 36px 28px;
    text-align: center;
    box-shadow: var(--shadow);
  }
  .setup h2 { font-size: 22px; margin-bottom: 8px; }
  .setup p { color: var(--muted); font-size: 14px; margin-bottom: 24px; }
  .setup-opts {
    display: flex;
    justify-content: center;
    gap: 14px;
    margin-bottom: 24px;
    flex-wrap: wrap;
  }
  .setup-opts button {
    min-width: 150px;
    padding: 16px 22px;
    border-radius: 14px;
    border: 1.5px solid var(--border-strong);
    background: #fff;
    color: var(--text);
    font-size: 18px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.15s;
  }
  .setup-opts button span {
    display: block;
    font-size: 13px;
    font-weight: 500;
    color: var(--muted);
    margin-top: 4px;
  }
  .setup-opts button.on {
    border-color: var(--primary);
    background: var(--primary-soft);
    color: var(--primary);
    box-shadow: 0 0 0 2px rgba(15, 118, 110, 0.12);
  }
  .setup-opts button.on span { color: var(--primary); }

  .result {
    display: none;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 26px;
    margin-bottom: 18px;
    text-align: center;
    box-shadow: var(--shadow);
  }
  .result.show { display: block; }
  .result .score {
    font-size: 42px;
    font-weight: 800;
    color: var(--primary);
    line-height: 1.2;
    margin: 6px 0;
  }
  .result .detail { font-size: 14px; color: var(--text-secondary); margin-bottom: 16px; }
  .result .btns { display: flex; justify-content: center; gap: 10px; flex-wrap: wrap; }

  .card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 22px 24px;
    margin-bottom: 14px;
    box-shadow: var(--shadow);
    scroll-margin-top: 96px;
  }
  .card.hidden { display: none; }
  .qhead {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 12px;
    flex-wrap: wrap;
  }
  .qnum { font-weight: 700; font-size: 14px; color: var(--text); }
  .qtype {
    font-size: 12px;
    font-weight: 600;
    padding: 2px 9px;
    border-radius: 999px;
    background: var(--primary-soft);
    color: var(--primary);
    border: 1px solid var(--primary-border);
  }
  .qtype.multi {
    background: var(--warning-soft);
    color: var(--warning);
    border-color: #fde68a;
  }
  .qscore { font-size: 12.5px; color: var(--muted); }
  .qmark {
    margin-left: auto;
    font-size: 13px;
    font-weight: 700;
  }
  .qmark.right { color: var(--success); }
  .qmark.wrong { color: var(--danger); }
  .qstem {
    font-size: 16.5px;
    font-weight: 600;
    color: var(--text);
    margin-bottom: 14px;
    line-height: 1.65;
  }
  .opts {
    display: flex;
    flex-direction: column;
    gap: 9px;
  }
  .opt {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 11px 14px;
    border: 1.5px solid var(--border);
    border-radius: 12px;
    background: #fff;
    cursor: pointer;
    transition: all 0.15s ease;
    font-size: 14.5px;
    color: var(--text);
  }
  .opt:hover:not(.locked) {
    border-color: var(--primary-border);
    background: #f7fdfc;
  }
  .opt.sel {
    border-color: var(--primary);
    background: var(--primary-soft);
  }
  .opt.correct {
    border-color: var(--success);
    background: var(--success-soft);
  }
  .opt.correct-missed {
    border-color: var(--danger);
    border-style: dashed;
    background: var(--danger-soft);
  }
  .opt.wrongsel {
    border-color: var(--danger);
    background: var(--danger-soft);
  }
  .opt.locked { cursor: default; }
  .ol {
    flex-shrink: 0;
    width: 26px;
    height: 26px;
    border-radius: 7px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 13px;
    background: #f1f5f9;
    color: #334155;
  }
  .opt.sel .ol { background: var(--primary); color: #fff; }
  .opt.correct .ol { background: var(--success); color: #fff; }
  .opt.wrongsel .ol, .opt.correct-missed .ol { background: var(--danger); color: #fff; }
  .picked {
    margin-left: auto;
    font-size: 12px;
    font-weight: 600;
    color: var(--muted);
    white-space: nowrap;
  }
  .explain {
    margin-top: 14px;
    padding: 13px 15px;
    border-radius: 12px;
    border: 1px solid var(--border);
    background: var(--card-subtle);
    font-size: 13.5px;
    line-height: 1.65;
  }
  .explain .ans { font-weight: 700; color: var(--success); }
  .explain .ex { color: var(--text-secondary); margin-top: 4px; }
  .explain .hz { color: var(--muted); font-size: 12.5px; margin-top: 2px; }

  .side {
    position: sticky;
    top: 92px;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 18px;
    box-shadow: var(--shadow);
  }
  .side h3 { font-size: 15px; font-weight: 700; margin-bottom: 12px; }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 10px;
    font-size: 12px;
    font-weight: 600;
  }
  .legend-item {
    padding: 2px 8px;
    border: 1px solid var(--border);
    border-radius: 999px;
    color: var(--muted);
    background: var(--card-subtle);
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 7px;
    max-height: 420px;
    overflow-y: auto;
    padding: 3px 7px 3px 3px;
  }
  .cell {
    height: 34px;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: #fff;
    color: var(--text);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 2px;
    padding: 0;
    min-width: 0;
    transition: all 0.12s;
    user-select: none;
  }
  .cell:hover { border-color: var(--primary); }
  .cell.cur {
    box-shadow: inset 0 0 0 2px var(--primary);
    border-color: var(--primary);
  }
  .cell.done, .legend-item.done {
    background: var(--primary-soft);
    border-color: var(--primary-border);
    color: var(--primary);
  }
  .cell.right, .legend-item.right {
    background: var(--success-soft);
    border-color: var(--success-border);
    color: var(--success);
  }
  .cell.wrong, .legend-item.wrong {
    background: var(--danger-soft);
    border-color: var(--danger-border);
    color: var(--danger);
  }
  .cell.pending, .legend-item.pending {
    background: var(--warning-soft);
    border-color: #fde68a;
    color: var(--warning);
  }
  .cell-mark { font-size: 12px; line-height: 1; }

  @media (max-width: 900px) {
    .wrap { grid-template-columns: 1fr; padding: 0 14px; }
    .side { position: static; }
    .hrow { padding: 10px 14px; }
    .progress { padding: 0 14px 10px; }
  }
</style>
</head>
<body>
<header>
  <div class="hrow">
    <div class="brand">
      <span class="brand-logo" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
      </span>
      <h1>化妆品检查培训 · 在线答题</h1>
    </div>
    <div class="mode-tabs">
      <button id="tabPractice" class="on">练习模式</button>
      <button id="tabExam">考试模式</button>
      <button id="tabWrong">错题集<span class="tab-badge zero" id="wrongBadge">0</span></button>
    </div>
    <div class="spacer"></div>
    <div id="timer" style="display:none">90:00</div>
    <button class="hbtn danger" id="btnSubmit" style="display:none">交卷</button>
    <button class="hbtn" id="btnRestart">重新出题</button>
  </div>
  <div class="progress">
    <span id="progText">已答 0/100</span>
    <div class="bar"><i id="progBar"></i></div>
  </div>
</header>

<div class="wrap" id="pageWrap">
  <div class="main" id="main">
    <div class="toolbar" id="defaultToolbar">
      判断20题 · 单选50题 · 多选30题 · 每题1分，共100分 ｜ 每次进入/重新出题都会打乱题目与选项顺序
    </div>
    <div class="wrong-bar" id="wrongBar" style="display:none"></div>
    <div class="empty-box" id="wrongEmpty" style="display:none">
      <div class="empty-icon" aria-hidden="true">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
      </div>
      <h2>错题集目前是空的</h2>
      <p>在「练习模式」答错，或「考试模式」交卷时选错的题目，都会自动收录到这里（未作答的题不收录）。</p>
      <div class="btns">
        <button class="btn primary" id="btnGoPractice">去练习模式</button>
        <button class="btn" id="btnGoExam">去考试模式</button>
      </div>
    </div>
    <div class="setup" id="examSetup" style="display:none">
      <h2>考试设置</h2>
      <p>从 100 道题中随机抽取，题目与选项顺序打乱，点击「开始考试」后开始计时。</p>
      <div class="setup-opts">
        <button data-qc="50">50 题<span>45 分钟</span></button>
        <button data-qc="100" class="on">100 题<span>90 分钟</span></button>
      </div>
      <button class="btn primary big" id="btnStartExam">开始考试</button>
    </div>
    <div class="result" id="result"></div>
    <div id="qlist"></div>
  </div>
  <aside class="side">
    <h3>答题卡</h3>
    <div class="legend" id="legend"></div>
    <div class="grid" id="cardGrid"></div>
  </aside>
</div>

<div class="modal-mask" id="appModal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
  <div class="modal-box">
    <div class="modal-title" id="modalTitle">提示</div>
    <div class="modal-msg" id="modalMsg"></div>
    <div class="modal-actions">
      <button class="btn" id="modalCancel">取消</button>
      <button class="btn primary" id="modalConfirm">确定</button>
    </div>
  </div>
</div>

<script>
const QUESTIONS = ${JSON.stringify(normalizedQuestions)};
const LS_KEY = 'cosmetics_quiz_v2';
const EXAM_MIN = 90;
function examMinutes(qcount) { return qcount === 50 ? 45 : 90; }

function shuffle(arr) {
  const copy = arr.slice();
  for (let idx = copy.length - 1; idx > 0; idx--) {
    const randIdx = Math.floor(Math.random() * (idx + 1));
    [copy[idx], copy[randIdx]] = [copy[randIdx], copy[idx]];
  }
  return copy;
}

function newRound(mode) {
  const qorder = shuffle(QUESTIONS.map((_, idx) => idx));
  const oorders = {};
  QUESTIONS.forEach((item, idx) => {
    oorders[idx] = shuffle(item.opts.map((_, optIdx) => optIdx));
  });
  return {
    mode,
    roundId: Date.now(),
    qorder,
    oorders,
    answers: {},
    confirmed: {},
    submitted: false,
    started: mode !== 'exam',
    qcount: 100,
    examStart: null,
    examEnd: null,
    usedMs: null,
    addedWrongCount: 0
  };
}

function newWrongSession() {
  return {
    mode: 'wrong',
    oorders: {},
    answers: {},
    confirmed: {},
    submitted: false,
    filterType: 'all',
    sortBy: 'recent',
    order: []
  };
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(LS_KEY));
    if (saved && saved.practice && saved.exam && saved.activeMode) {
      if (!saved.wrongBook || typeof saved.wrongBook !== 'object') saved.wrongBook = {};
      if (!saved.wrongSession || typeof saved.wrongSession !== 'object') saved.wrongSession = newWrongSession();
      if (!['practice', 'exam', 'wrong'].includes(saved.activeMode)) saved.activeMode = 'practice';
      return saved;
    }
  } catch (err) {}
  return {
    practice: newRound('practice'),
    exam: newRound('exam'),
    wrongBook: {},
    wrongSession: newWrongSession(),
    activeMode: 'practice'
  };
}

let quizState = loadState();
let showWrongOnly = false;
let modalResolver = null;

function showModal(options) {
  const opts = options || {};
  const mask = document.getElementById('appModal');
  const titleEl = document.getElementById('modalTitle');
  const msgEl = document.getElementById('modalMsg');
  const cancelBtn = document.getElementById('modalCancel');
  const confirmBtn = document.getElementById('modalConfirm');

  titleEl.textContent = opts.title || '提示';
  msgEl.textContent = opts.message || '';
  cancelBtn.textContent = opts.cancelText || '取消';
  cancelBtn.style.display = opts.showCancel === false ? 'none' : '';
  confirmBtn.textContent = opts.confirmText || '确定';
  confirmBtn.className = 'btn ' + (opts.danger ? 'danger' : 'primary');
  mask.classList.add('show');
  confirmBtn.focus();

  return new Promise(resolve => {
    if (modalResolver) modalResolver(false);
    modalResolver = resolve;
  });
}

function closeModal(result) {
  const mask = document.getElementById('appModal');
  mask.classList.remove('show');
  if (modalResolver) {
    const resolve = modalResolver;
    modalResolver = null;
    resolve(result);
  }
}

document.getElementById('modalCancel').onclick = () => closeModal(false);
document.getElementById('modalConfirm').onclick = () => closeModal(true);
document.getElementById('appModal').addEventListener('click', evt => {
  if (evt.target.id === 'appModal' && document.getElementById('modalCancel').style.display !== 'none') {
    closeModal(false);
  }
});
document.addEventListener('keydown', evt => {
  if (evt.key === 'Escape' && document.getElementById('appModal').classList.contains('show')) {
    closeModal(false);
  }
});

function save() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(quizState)); } catch (err) {}
}

function isExamMode() { return quizState.activeMode === 'exam'; }
function isWrongMode() { return quizState.activeMode === 'wrong'; }

function wrongBookIds() {
  return Object.keys(quizState.wrongBook)
    .map(key => +key)
    .filter(qid => Number.isInteger(qid) && qid >= 0 && qid < QUESTIONS.length);
}

function ensureWrongOorder(qid) {
  const session = quizState.wrongSession;
  if (!session.oorders) session.oorders = {};
  if (!session.oorders[qid] || session.oorders[qid].length !== QUESTIONS[qid].opts.length) {
    session.oorders[qid] = shuffle(QUESTIONS[qid].opts.map((_, optIdx) => optIdx));
  }
}

function syncWrongOrder(forceResort) {
  const session = quizState.wrongSession;
  if (!session.oorders) session.oorders = {};
  if (!session.answers) session.answers = {};
  if (!session.confirmed) session.confirmed = {};
  if (!session.filterType) session.filterType = 'all';
  if (!session.sortBy) session.sortBy = 'recent';
  if (!Array.isArray(session.order)) session.order = [];

  const ids = wrongBookIds();
  const idSet = new Set(ids);
  ids.forEach(qid => ensureWrongOorder(qid));

  if (forceResort || session.order.length === 0) {
    if (session.sortBy === 'random') {
      session.order = shuffle(ids);
    } else if (session.sortBy === 'count') {
      session.order = ids.slice().sort((first, second) => {
        const countDiff = (quizState.wrongBook[second].count || 1) - (quizState.wrongBook[first].count || 1);
        if (countDiff !== 0) return countDiff;
        return (quizState.wrongBook[second].lastWrongAt || 0) - (quizState.wrongBook[first].lastWrongAt || 0);
      });
    } else {
      session.order = ids.slice().sort((first, second) => {
        const timeDiff = (quizState.wrongBook[second].lastWrongAt || 0) - (quizState.wrongBook[first].lastWrongAt || 0);
        if (timeDiff !== 0) return timeDiff;
        return first - second;
      });
    }
    return;
  }

  const existing = session.order.filter(qid => idSet.has(qid));
  const existingSet = new Set(existing);
  const newlyAdded = ids.filter(qid => !existingSet.has(qid));
  newlyAdded.sort((first, second) => (quizState.wrongBook[second].lastWrongAt || 0) - (quizState.wrongBook[first].lastWrongAt || 0));
  session.order = [...newlyAdded, ...existing];
}

function recordWrong(qid) {
  const now = Date.now();
  const entry = quizState.wrongBook[qid];
  if (entry) {
    entry.count = (entry.count || 1) + 1;
    entry.lastWrongAt = now;
  } else {
    quizState.wrongBook[qid] = { count: 1, addedAt: now, lastWrongAt: now };
  }
  if (!isWrongMode()) {
    delete quizState.wrongSession.answers[qid];
    delete quizState.wrongSession.confirmed[qid];
    quizState.wrongSession.oorders[qid] = shuffle(QUESTIONS[qid].opts.map((_, optIdx) => optIdx));
    syncWrongOrder(false);
  } else {
    ensureWrongOorder(qid);
  }
}

function removeFromWrongBook(qid) {
  delete quizState.wrongBook[qid];
  const session = quizState.wrongSession;
  delete session.answers[qid];
  delete session.confirmed[qid];
  delete session.oorders[qid];
  session.order = (session.order || []).filter(item => item !== qid);
  save();
  render();
}

function resetWrongSession() {
  const session = quizState.wrongSession;
  session.answers = {};
  session.confirmed = {};
  session.oorders = {};
  session.sortBy = 'random';
  wrongBookIds().forEach(qid => ensureWrongOorder(qid));
  syncWrongOrder(true);
  save();
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function clearWrongBook() {
  const total = wrongBookIds().length;
  if (!total) return;
  const ok = await showModal({
    title: '清空错题集',
    message: \`确定要清空错题集中的全部 \${total} 道题吗？清空后无法恢复。\`,
    confirmText: '确认清空',
    cancelText: '取消',
    danger: true
  });
  if (!ok) return;
  quizState.wrongBook = {};
  quizState.wrongSession = newWrongSession();
  save();
  render();
  window.scrollTo({ top: 0 });
}

function currentRound() {
  if (isWrongMode()) {
    syncWrongOrder(false);
    return quizState.wrongSession;
  }
  const round = quizState[quizState.activeMode];
  if (!round.confirmed) round.confirmed = {};
  if (round.mode === 'exam' && round.started === undefined) {
    round.started = true;
    round.qcount = 100;
    round.examStart = round.examEnd ? round.examEnd - EXAM_MIN * 60 * 1000 : null;
  }
  return round;
}

function visibleQids() {
  const round = currentRound();
  if (isWrongMode()) {
    const filterType = round.filterType || 'all';
    return (round.order || []).filter(qid => {
      if (!quizState.wrongBook[qid]) return false;
      return filterType === 'all' || QUESTIONS[qid].type === filterType;
    });
  }
  return round.mode === 'exam' ? round.qorder.slice(0, round.qcount || 100) : round.qorder;
}

function selOrig(qid, selShuffled) {
  const order = currentRound().oorders[qid];
  return selShuffled.map(pos => order[pos]).sort((first, second) => first - second);
}

function isGradedInPractice(qid) {
  const round = currentRound();
  const question = QUESTIONS[qid];
  const selected = round.answers[qid] || [];
  if (question.type === 'multi') return !!round.confirmed[qid];
  return selected.length > 0;
}

function isCorrect(qid) {
  const question = QUESTIONS[qid];
  const round = currentRound();
  const selected = round.answers[qid];
  if (!selected || !selected.length) return null;
  const actual = selOrig(qid, selected);
  const expected = [...question.answer].sort((first, second) => first - second);
  return JSON.stringify(actual) === JSON.stringify(expected);
}

function answeredCount() {
  const visibleList = visibleQids();
  const round = currentRound();
  if (!isExamMode()) {
    return visibleList.filter(qid => isGradedInPractice(qid)).length;
  }
  const visibleSet = new Set(visibleList);
  return Object.keys(round.answers).filter(key => visibleSet.has(+key) && round.answers[key].length).length;
}

function scoreOf() {
  let score = 0;
  const perType = { judge: [0, 0], single: [0, 0], multi: [0, 0] };
  visibleQids().forEach(qid => {
    const question = QUESTIONS[qid];
    perType[question.type][1]++;
    if (isCorrect(qid)) {
      score++;
      perType[question.type][0]++;
    }
  });
  return { score, perType };
}

function fmtUsed(ms) {
  const totalSec = Math.floor(ms / 1000);
  const totalMin = Math.floor(totalSec / 60);
  const remSec = totalSec % 60;
  const hours = Math.floor(totalMin / 60);
  if (hours > 0) return hours + '小时' + (totalMin % 60) + '分' + remSec + '秒';
  if (totalMin > 0) return totalMin + '分' + remSec + '秒';
  return remSec + '秒';
}

function render() {
  const round = currentRound();
  const exam = isExamMode();
  const wrongMode = isWrongMode();
  const totalWrong = wrongBookIds().length;

  document.getElementById('tabPractice').classList.toggle('on', quizState.activeMode === 'practice');
  document.getElementById('tabExam').classList.toggle('on', exam);
  document.getElementById('tabWrong').classList.toggle('on', wrongMode);

  const badgeEl = document.getElementById('wrongBadge');
  badgeEl.textContent = totalWrong;
  badgeEl.classList.toggle('zero', totalWrong === 0);

  const showSetup = exam && !round.started;
  const showWrongEmpty = wrongMode && totalWrong === 0;
  const filteredWrongCount = wrongMode ? visibleQids().length : 0;
  const hideSide = showSetup || showWrongEmpty || (wrongMode && filteredWrongCount === 0);

  document.getElementById('btnSubmit').style.display = (exam && round.started && !round.submitted) ? '' : 'none';
  document.getElementById('btnRestart').style.display = wrongMode ? 'none' : '';
  const timerEl = document.getElementById('timer');
  timerEl.style.display = (exam && round.started && !round.submitted) ? '' : 'none';
  document.getElementById('defaultToolbar').style.display = wrongMode ? 'none' : '';
  document.getElementById('wrongBar').style.display = (wrongMode && totalWrong > 0) ? '' : 'none';
  document.getElementById('wrongEmpty').style.display = showWrongEmpty ? '' : 'none';
  document.getElementById('examSetup').style.display = showSetup ? '' : 'none';
  document.getElementById('qlist').style.display = (showSetup || showWrongEmpty) ? 'none' : '';
  document.querySelector('.side').style.display = hideSide ? 'none' : '';
  document.getElementById('pageWrap').classList.toggle('setup-mode', showSetup || showWrongEmpty);
  document.querySelectorAll('#examSetup [data-qc]').forEach(btn => {
    btn.classList.toggle('on', +btn.dataset.qc === (round.qcount || 100));
  });

  renderWrongBar();
  renderQuestions();
  renderCard();
  renderProgress();
  renderResult();
}

function renderWrongBar() {
  const bar = document.getElementById('wrongBar');
  if (!isWrongMode()) {
    bar.innerHTML = '';
    return;
  }
  const ids = wrongBookIds();
  if (!ids.length) {
    bar.innerHTML = '';
    return;
  }
  const session = quizState.wrongSession;
  const counts = { all: ids.length, judge: 0, single: 0, multi: 0 };
  ids.forEach(qid => { counts[QUESTIONS[qid].type]++; });
  const filterType = session.filterType || 'all';
  const sortBy = session.sortBy || 'recent';

  bar.innerHTML = \`
    <div class="wrong-bar-top">
      <div class="wrong-summary">错题集共 \${ids.length} 题<span>重练答对后不会自动删除，确认掌握后可手动移出</span></div>
      <div class="wrong-actions">
        <button class="btn sm primary" id="btnWrongReset">重新乱序重练</button>
        <button class="btn sm danger-outline" id="btnWrongClear">清空错题集</button>
      </div>
    </div>
    <div class="wrong-controls">
      <div class="pill-group">
        <span class="pill-label">题型：</span>
        <button class="pill-btn\${filterType === 'all' ? ' on' : ''}" data-wfilter="all">全部 (\${counts.all})</button>
        <button class="pill-btn\${filterType === 'judge' ? ' on' : ''}" data-wfilter="judge">判断 (\${counts.judge})</button>
        <button class="pill-btn\${filterType === 'single' ? ' on' : ''}" data-wfilter="single">单选 (\${counts.single})</button>
        <button class="pill-btn\${filterType === 'multi' ? ' on' : ''}" data-wfilter="multi">多选 (\${counts.multi})</button>
      </div>
      <div class="pill-group">
        <span class="pill-label">排序：</span>
        <button class="pill-btn\${sortBy === 'recent' ? ' on' : ''}" data-wsort="recent">最近做错</button>
        <button class="pill-btn\${sortBy === 'count' ? ' on' : ''}" data-wsort="count">错得最多</button>
        <button class="pill-btn\${sortBy === 'random' ? ' on' : ''}" data-wsort="random">随机顺序</button>
      </div>
    </div>\`;

  document.getElementById('btnWrongReset').onclick = () => resetWrongSession();
  document.getElementById('btnWrongClear').onclick = () => clearWrongBook();
  bar.querySelectorAll('[data-wfilter]').forEach(btn => {
    btn.onclick = () => {
      quizState.wrongSession.filterType = btn.dataset.wfilter;
      save();
      render();
    };
  });
  bar.querySelectorAll('[data-wsort]').forEach(btn => {
    btn.onclick = () => {
      quizState.wrongSession.sortBy = btn.dataset.wsort;
      syncWrongOrder(true);
      save();
      render();
    };
  });
}

function renderQuestions() {
  const round = currentRound();
  const exam = isExamMode();
  const wrongMode = isWrongMode();
  const list = document.getElementById('qlist');
  list.innerHTML = '';

  const qids = visibleQids();
  if (wrongMode && wrongBookIds().length > 0 && qids.length === 0) {
    list.innerHTML = \`<div class="empty-box" style="padding:30px 24px">
      <h2 style="font-size:17px">当前题型筛选下暂无错题</h2>
      <p style="margin-bottom:16px">切换回「全部」可查看错题集中的其他题目。</p>
      <div class="btns"><button class="btn primary" id="btnShowAllWrong">查看全部错题</button></div>
    </div>\`;
    document.getElementById('btnShowAllWrong').onclick = () => {
      quizState.wrongSession.filterType = 'all';
      save();
      render();
    };
    return;
  }

  qids.forEach((qid, displayIdx) => {
    const question = QUESTIONS[qid];
    const showCard = !showWrongOnly || (round.submitted && isCorrect(qid) !== true);
    const cardDiv = document.createElement('div');
    cardDiv.className = 'card' + (showCard ? '' : ' hidden');
    cardDiv.id = 'q' + displayIdx;

    const selected = round.answers[qid] || [];
    const gradedResult = isCorrect(qid);
    const isMultiPractice = !exam && question.type === 'multi';
    const showFeedback = round.submitted || (!exam && isGradedInPractice(qid));
    const wrongEntry = quizState.wrongBook[qid];

    let headHtml = \`<div class="qhead"><span class="qnum">第 \${displayIdx + 1} 题</span>
      <span class="qtype\${question.type === 'multi' ? ' multi' : ''}">\${question.type === 'judge' ? '判断题' : question.type === 'single' ? '单选题' : '多选题'}</span>
      <span class="qscore">1分\${question.type === 'multi' ? ' · 少选/错选均不得分' : ''}</span>\`;
    if (wrongMode && wrongEntry) {
      headHtml += \`<span class="wrong-count-tag">已错 \${wrongEntry.count || 1} 次</span>\`;
    }
    let rightHtml = '';
    if (showFeedback && gradedResult !== null) {
      rightHtml += \`<span class="qmark \${gradedResult ? 'right' : 'wrong'}">\${gradedResult ? '✔ 答对' : '✘ 答错'}</span>\`;
    } else if (round.submitted && gradedResult === null) {
      rightHtml += '<span class="qmark wrong">✘ 未答</span>';
    }
    if (wrongMode) {
      const mastered = showFeedback && gradedResult === true;
      rightHtml += \`<button class="btn sm \${mastered ? 'success' : ''}" data-remove-wrong="\${qid}">\${mastered ? '✓ 已掌握，移出' : '移出错题集'}</button>\`;
    }
    if (rightHtml) headHtml += \`<div class="qhead-right">\${rightHtml}</div>\`;
    headHtml += '</div>';

    let optsHtml = '';
    question.opts.forEach((_, optPos) => {
      const origIdx = round.oorders[qid][optPos];
      const label = 'ABCDEF'[optPos];
      const isPicked = selected.includes(optPos);
      let cls = 'opt';
      let locked = round.submitted;
      let badge = '';
      if (showFeedback) {
        locked = true;
        const isRightOption = question.answer.includes(origIdx);
        if (isRightOption && isPicked) {
          cls += ' correct';
          badge = '<span class="picked" style="color:var(--success)">✓ 已选</span>';
        } else if (isRightOption) {
          if (question.type === 'multi') {
            cls += ' correct-missed';
            badge = '<span class="picked" style="color:var(--danger)">漏选（正确答案）</span>';
          } else {
            cls += ' correct';
            badge = '<span class="picked" style="color:var(--success)">正确答案</span>';
          }
        } else if (isPicked) {
          cls += ' wrongsel';
          badge = '<span class="picked" style="color:var(--danger)">✓ 已选</span>';
        }
      } else if (isPicked) {
        cls += ' sel';
      }
      if (locked) cls += ' locked';
      optsHtml += \`<div class="\${cls}" data-q="\${qid}" data-p="\${optPos}"><span class="ol">\${label}</span><span>\${question.opts[origIdx]}</span>\${badge}</div>\`;
    });

    cardDiv.innerHTML = headHtml + \`<div class="qstem">\${question.stem}</div><div class="opts">\${optsHtml}</div>\`;

    if (isMultiPractice && !showFeedback && selected.length > 0) {
      const confirmWrap = document.createElement('div');
      confirmWrap.style.marginTop = '12px';
      confirmWrap.innerHTML = \`<button class="btn primary" data-confirm="\${qid}">确认答案（已选 \${selected.length} 项）</button>
        <span style="font-size:12.5px;color:var(--muted);margin-left:8px">选完再点确认，多选少选/错选均不得分</span>\`;
      cardDiv.appendChild(confirmWrap);
    }

    if (showFeedback) {
      const ansLabels = [...question.answer]
        .map(origAns => round.oorders[qid].indexOf(origAns))
        .sort((first, second) => first - second)
        .map(pos => 'ABCDEF'[pos])
        .join('、');
      const selLabels = [...selected]
        .sort((first, second) => first - second)
        .map(pos => 'ABCDEF'[pos])
        .join('、') || '未作答';
      const explainDiv = document.createElement('div');
      explainDiv.className = 'explain';
      const showAddedTip = !wrongMode && gradedResult === false && !!quizState.wrongBook[qid];
      explainDiv.innerHTML = \`<div class="ans">正确答案：\${ansLabels}</div>
        <div class="hz">你的选择：\${selLabels}</div>
        <div class="ex">解析：\${question.explain}</div>
        <div class="explain-foot">
          <span class="hz" style="margin-top:0">难度：\${question.difficulty} · 原题号 #\${question.id}</span>
          \${showAddedTip ? '<span class="wb-tip">已自动收录进错题集</span>' : ''}
        </div>\`;
      cardDiv.appendChild(explainDiv);
    }

    list.appendChild(cardDiv);
  });

  list.querySelectorAll('.opt').forEach(optEl => {
    optEl.addEventListener('click', () => handleOptionClick(optEl));
  });
  list.querySelectorAll('[data-confirm]').forEach(confirmBtn => {
    confirmBtn.addEventListener('click', () => {
      const qid = +confirmBtn.dataset.confirm;
      currentRound().confirmed[qid] = true;
      if (isCorrect(qid) === false) {
        recordWrong(qid);
      }
      save();
      render();
      const displayIdx = visibleQids().indexOf(qid);
      const card = document.getElementById('q' + displayIdx);
      if (card) card.scrollIntoView({ block: 'nearest' });
    });
  });
  list.querySelectorAll('[data-remove-wrong]').forEach(removeBtn => {
    removeBtn.addEventListener('click', () => {
      removeFromWrongBook(+removeBtn.dataset.removeWrong);
    });
  });
}

function handleOptionClick(optEl) {
  const round = currentRound();
  const qid = +optEl.dataset.q;
  const pos = +optEl.dataset.p;
  if (round.submitted) return;
  if (!isExamMode() && isGradedInPractice(qid)) return;

  const question = QUESTIONS[qid];
  let selected = round.answers[qid] || [];
  if (question.type === 'multi') {
    selected = selected.includes(pos) ? selected.filter(item => item !== pos) : [...selected, pos];
  } else {
    selected = [pos];
  }
  if (selected.length) round.answers[qid] = selected;
  else delete round.answers[qid];
  if (!isExamMode() && question.type !== 'multi' && isCorrect(qid) === false) {
    recordWrong(qid);
  }
  save();
  render();
  const displayIdx = visibleQids().indexOf(qid);
  const card = document.getElementById('q' + displayIdx);
  if (card) card.scrollIntoView({ block: 'nearest' });
}

const CARD_STATUSES = {
  right: { label: '答对', mark: '✓' },
  wrong: { label: '答错', mark: '×' },
  pending: { label: '待确认', mark: '…' },
  done: { label: '已答' },
  unanswered: { label: '未答' }
};

function answerCardStatus(qid, round, exam) {
  if (!round.answers[qid]?.length) return 'unanswered';
  if (exam && !round.submitted) return 'done';
  if (!exam && !isGradedInPractice(qid)) return 'pending';
  return isCorrect(qid) ? 'right' : 'wrong';
}

function renderCard() {
  const round = currentRound();
  const exam = isExamMode();
  const grid = document.getElementById('cardGrid');
  const counts = { right: 0, wrong: 0, pending: 0, done: 0, unanswered: 0 };
  grid.innerHTML = '';

  visibleQids().forEach((qid, displayIdx) => {
    const status = answerCardStatus(qid, round, exam);
    const { label, mark } = CARD_STATUSES[status];
    const number = displayIdx + 1;
    counts[status]++;

    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'cell ' + status;
    cell.textContent = number;
    cell.setAttribute('aria-label', '第 ' + number + ' 题，' + label);
    if (mark) {
      const icon = document.createElement('span');
      icon.className = 'cell-mark';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = mark;
      cell.appendChild(icon);
    }
    cell.addEventListener('click', () => {
      const card = document.getElementById('q' + displayIdx);
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        document.querySelectorAll('.cell').forEach(node => node.classList.remove('cur'));
        cell.classList.add('cur');
      }
    });
    grid.appendChild(cell);
  });

  const summaryStatuses = exam && !round.submitted ? ['done'] : ['right', 'wrong'];
  if (counts.pending) summaryStatuses.push('pending');
  summaryStatuses.push('unanswered');

  const legend = document.getElementById('legend');
  legend.replaceChildren();
  for (const status of summaryStatuses) {
    const item = document.createElement('span');
    item.className = 'legend-item ' + status;
    item.textContent = CARD_STATUSES[status].label + ' ' + counts[status];
    legend.appendChild(item);
  }
}

function renderProgress() {
  const round = currentRound();
  const total = visibleQids().length;
  const done = answeredCount();
  if (isExamMode() && !round.started) {
    document.getElementById('progText').textContent = '选择题量，点击「开始考试」开始计时';
    document.getElementById('progBar').style.width = '0%';
    return;
  }
  if (isWrongMode()) {
    const totalWrong = wrongBookIds().length;
    if (!totalWrong) {
      document.getElementById('progText').textContent = '错题集暂无题目';
      document.getElementById('progBar').style.width = '0%';
      return;
    }
    const rightCount = visibleQids().filter(qid => isGradedInPractice(qid) && isCorrect(qid) === true).length;
    document.getElementById('progText').textContent = \`本轮已重练 \${done}/\${total}（答对 \${rightCount}）\`;
    document.getElementById('progBar').style.width = (total ? (done / total) * 100 : 0) + '%';
    return;
  }
  document.getElementById('progText').textContent = \`已答 \${done}/\${total}\`;
  document.getElementById('progBar').style.width = (total ? (done / total) * 100 : 0) + '%';
}

function renderResult() {
  const round = currentRound();
  const box = document.getElementById('result');
  if (!(isExamMode() && round.submitted)) {
    box.className = 'result';
    box.innerHTML = '';
    return;
  }
  const { score, perType } = scoreOf();
  const total = visibleQids().length;
  const wrongCount = visibleQids().filter(qid => isCorrect(qid) !== true).length;
  const usedText = round.usedMs != null ? \`用时 \${fmtUsed(round.usedMs)} ｜ \` : '';
  const addedNote = round.addedWrongCount > 0 ? \` ｜ 本次选错 \${round.addedWrongCount} 题已自动加入错题集\` : '';
  const totalWrongBook = wrongBookIds().length;
  box.className = 'result show';
  box.innerHTML = \`<div style="font-size:14px;color:var(--muted)">考试成绩</div>
    <div class="score">\${score} <span style="font-size:18px;color:var(--muted)">/ \${total}</span></div>
    <div class="detail">\${usedText}判断 \${perType.judge[0]}/\${perType.judge[1]} · 单选 \${perType.single[0]}/\${perType.single[1]} · 多选 \${perType.multi[0]}/\${perType.multi[1]} ｜ 错题/未答 \${wrongCount} 题\${addedNote}</div>
    <div class="btns">
      <button class="btn" id="btnWrong">\${showWrongOnly ? '查看全部' : '只看错题'}</button>
      \${totalWrongBook > 0 ? \`<button class="btn" id="btnResultWrongBook">进入错题集重练（\${totalWrongBook}）</button>\` : ''}
      <button class="btn primary" id="btnAgain">再考一次（重新出题）</button>
    </div>\`;
  document.getElementById('btnWrong').onclick = () => { showWrongOnly = !showWrongOnly; render(); };
  const goWrongBtn = document.getElementById('btnResultWrongBook');
  if (goWrongBtn) {
    goWrongBtn.onclick = () => {
      quizState.activeMode = 'wrong';
      syncWrongOrder(quizState.wrongSession.sortBy !== 'random');
      save();
      render();
      window.scrollTo({ top: 0 });
    };
  }
  document.getElementById('btnAgain').onclick = () => restart(true);
}

async function submitExam(isAuto) {
  const round = currentRound();
  if (round.submitted) return;
  const total = visibleQids().length;
  const done = answeredCount();
  if (!isAuto && done < total) {
    const ok = await showModal({
      title: '确认交卷',
      message: \`还有 \${total - done} 题未作答，确定现在交卷吗？\`,
      confirmText: '确认交卷',
      cancelText: '继续答题',
      danger: true
    });
    if (!ok) return;
  }
  let addedCount = 0;
  visibleQids().forEach(qid => {
    if (isCorrect(qid) === false) {
      recordWrong(qid);
      addedCount++;
    }
  });
  round.addedWrongCount = addedCount;
  round.usedMs = round.examStart ? Date.now() - round.examStart : 0;
  round.submitted = true;
  showWrongOnly = false;
  save();
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (isAuto) {
    showModal({
      title: '考试结束',
      message: '考试时间到，已自动交卷。',
      confirmText: '查看成绩',
      showCancel: false
    });
  }
}

async function restart(isSilent) {
  if (!isSilent) {
    const ok = await showModal({
      title: '重新出题',
      message: '将重新打乱题目与选项顺序并清空本轮作答，继续吗？',
      confirmText: '确定重新出题',
      cancelText: '取消'
    });
    if (!ok) return;
  }
  const mode = quizState.activeMode;
  quizState[mode] = newRound(mode);
  showWrongOnly = false;
  save();
  render();
  window.scrollTo({ top: 0 });
}

document.getElementById('tabPractice').onclick = () => { quizState.activeMode = 'practice'; save(); render(); };
document.getElementById('tabExam').onclick = () => { quizState.activeMode = 'exam'; save(); render(); };
document.getElementById('tabWrong').onclick = () => {
  quizState.activeMode = 'wrong';
  syncWrongOrder(quizState.wrongSession.sortBy !== 'random');
  save();
  render();
};
document.getElementById('btnGoPractice').onclick = () => { quizState.activeMode = 'practice'; save(); render(); };
document.getElementById('btnGoExam').onclick = () => { quizState.activeMode = 'exam'; save(); render(); };
document.getElementById('btnRestart').onclick = () => restart(false);
document.getElementById('btnSubmit').onclick = () => submitExam(false);
document.querySelectorAll('#examSetup [data-qc]').forEach(btn => {
  btn.addEventListener('click', () => {
    const round = currentRound();
    round.qcount = +btn.dataset.qc;
    save();
    document.querySelectorAll('#examSetup [data-qc]').forEach(node => node.classList.toggle('on', node === btn));
  });
});
document.getElementById('btnStartExam').onclick = () => {
  const round = currentRound();
  round.started = true;
  round.examStart = Date.now();
  round.examEnd = Date.now() + examMinutes(round.qcount || 100) * 60 * 1000;
  save();
  render();
  tick();
};

function tick() {
  const examRound = quizState.exam;
  if (quizState.activeMode === 'exam' && examRound.started && !examRound.submitted && examRound.examEnd) {
    const leftMs = Math.max(0, examRound.examEnd - Date.now());
    const minutes = Math.floor(leftMs / 60000);
    const seconds = Math.floor((leftMs % 60000) / 1000);
    const timerEl = document.getElementById('timer');
    timerEl.textContent = \`\${minutes}:\${String(seconds).padStart(2, '0')}\`;
    timerEl.classList.toggle('warn', leftMs < 5 * 60 * 1000);
    if (leftMs <= 0) submitExam(true);
  }
}

setInterval(tick, 1000);
render();
tick();
</script>
</body>
</html>`;

const outPath = path.join('outputs', '化妆品检查培训在线答题.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log('Generated:', path.resolve(outPath), 'Size:', (html.length / 1024).toFixed(1), 'KB');
