"use strict";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_CANVAS_PIXELS = 12_000_000;
const MAX_CANVAS_EDGE = 16_384;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ACCESS_ERROR = "请在手机上打开电脑启动时显示的完整访问链接，再试一次。";

const byId = (id) => document.getElementById(id);
const photoInput = byId("photo");
const choosePhoto = byId("choose-photo");
const photoStatus = byId("photo-status");
const result = byId("result");
const answers = byId("answers");
const bankDialog = byId("bank-dialog");
const bankInput = byId("bank-file");
const chooseBank = byId("choose-bank");
const bankStatus = byId("bank-status");
const bankSummary = byId("bank-summary");
const settingsDialog = byId("settings-dialog");
const settingsForm = byId("settings-form");
const settingsStatus = byId("settings-status");
const settingsNote = byId("settings-note");
const baseUrlInput = byId("base-url");
const modelInput = byId("model");
const keyInput = byId("api-key");
const keyHint = byId("key-hint");
const testSettings = byId("test-settings");
const settingsControls = settingsForm.querySelectorAll("input, button");
const accessToken = loadAccessToken();

let settingsRequest;
let settingsBusy = false;

function loadAccessToken() {
  const fragment = new URLSearchParams(location.hash.slice(1));
  const launchToken = fragment.get("access");

  if (fragment.has("access")) {
    fragment.delete("access");
    const remaining = fragment.toString();
    history.replaceState(history.state, "", location.pathname + location.search + (remaining ? "#" + remaining : ""));
  }

  try {
    if (launchToken) sessionStorage.setItem("quiz-access", launchToken);
    return launchToken || sessionStorage.getItem("quiz-access");
  } catch {
    return launchToken;
  }
}

function setStatus(element, message = "", isError = false) {
  element.toggleAttribute("data-error", isError);
  element.textContent = message;
}

async function request(path, options, fallback) {
  const headers = new Headers(options.headers);
  if (accessToken) headers.set("X-Quiz-Access", accessToken);

  let response;
  try {
    response = await fetch(path, { ...options, headers, cache: "no-store" });
  } catch {
    throw new Error("无法连接答题服务。请确认电脑上的服务仍在运行，手机与电脑连接到同一网络，再试一次。");
  }

  const data = await response.json().catch(() => null);
  if (response.ok && !data?.error) return data;

  const serverError = typeof data?.error === "string" ? data.error.trim() : "";
  const denied = response.status === 401 || response.status === 403;
  const settingsRead = path === "/api/settings" && !options.method;
  const pairingError = /未配对|访问码|访问令牌|完整手机地址|访问链接|access token|pairing|quiz.access/i.test(serverError);
  if (denied && (settingsRead || pairingError)) {
    throw new Error(ACCESS_ERROR);
  }
  if (response.status === 413) {
    if (path === "/api/recognize") throw new Error("图片过大，请裁剪到题目区域后重试。");
    if (path === "/api/bank") throw new Error("Word 文件过大，请缩小文件后重试。");
  }
  throw new Error(serverError || fallback);
}

function updateBank({ bankName, questionCount }) {
  bankSummary.hidden = !bankName;
  bankSummary.textContent = bankName ? `当前题库：${bankName} · ${questionCount} 题` : "";
}

function readSettings() {
  if (!settingsRequest) {
    settingsRequest = request("/api/settings", {}, "无法读取设置，请确认服务已启动后重试。")
      .then((data) => {
        if (typeof data?.canConfigure !== "boolean") {
          throw new Error("无法读取设置，请确认服务已启动后重试。");
        }
        updateBank(data);
        return data;
      })
      .finally(() => { settingsRequest = null; });
  }
  return settingsRequest;
}

async function prepareImage(file) {
  if (file.size === 0) throw new Error("图片文件为空，请重新选择。");
  if (IMAGE_TYPES.has(file.type) && file.size <= MAX_IMAGE_BYTES) return file;

  const source = URL.createObjectURL(file);
  const image = new Image();
  const canvas = document.createElement("canvas");

  try {
    image.src = source;
    await image.decode();
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    const context = canvas.getContext("2d", { alpha: false });
    if (!width || !height || !context) throw new Error();

    // Cap area and the longest edge so tall screenshots retain as much width as possible.
    let scale = Math.min(1, Math.sqrt(MAX_CANVAS_PIXELS / (width * height)), MAX_CANVAS_EDGE / Math.max(width, height));

    for (let attempt = 0; attempt < 4; attempt += 1) {
      canvas.width = Math.max(1, Math.floor(width * scale));
      canvas.height = Math.max(1, Math.floor(height * scale));
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingQuality = "high";
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      for (const quality of [0.94, 0.86, 0.78]) {
        const jpeg = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
        if (jpeg?.type === "image/jpeg" && jpeg.size > 0 && jpeg.size <= MAX_IMAGE_BYTES) return jpeg;
      }
      scale *= 0.8;
    }
  } catch {
    throw new Error("无法处理这张图片，请改用 JPG、PNG 或 WebP 格式，或裁剪后重试。");
  } finally {
    URL.revokeObjectURL(source);
    canvas.width = 0;
    canvas.height = 0;
  }

  throw new Error("图片压缩后仍无法上传，请裁剪至题目区域后重试（上限 8 MB）。");
}

function showAnswers(items) {
  if (!Array.isArray(items) || !items.length || items.some((item) =>
    typeof item?.key !== "string" || !item.key.trim() || typeof item.text !== "string")) {
    throw new Error("未识别到答案，请裁剪到题目和选项区域，或换一张清晰的图片重试。");
  }

  const rows = items.map(({ key, text }) => {
    const row = document.createElement("li");
    const letter = document.createElement("span");
    const answerText = document.createElement("span");
    row.className = "answer";
    letter.className = "answer-key";
    letter.textContent = key;
    answerText.className = "answer-text";
    answerText.textContent = text;
    row.append(letter, answerText);
    return row;
  });
  answers.replaceChildren(...rows);
  result.hidden = false;
}

choosePhoto.addEventListener("click", () => photoInput.click());
photoInput.addEventListener("change", async () => {
  const file = photoInput.files[0];
  photoInput.value = "";
  if (!file || choosePhoto.disabled) return;

  choosePhoto.disabled = true;
  result.hidden = true;
  answers.replaceChildren();
  setStatus(photoStatus, "正在处理图片…");

  try {
    const image = await prepareImage(file);
    setStatus(photoStatus, "正在识别…");
    const data = await request("/api/recognize", {
      method: "POST",
      headers: { "Content-Type": image.type },
      body: image,
    }, "识别失败，请确认 AI 设置或换一张图片后重试。");
    showAnswers(data?.answer);
    setStatus(photoStatus);
  } catch (error) {
    setStatus(photoStatus, error.message, true);
  } finally {
    choosePhoto.disabled = false;
  }
});

byId("open-bank").addEventListener("click", () => bankDialog.showModal());
chooseBank.addEventListener("click", () => bankInput.click());
bankInput.addEventListener("change", async () => {
  const file = bankInput.files[0];
  bankInput.value = "";
  if (!file || chooseBank.disabled) return;
  if (!/\.docx$/i.test(file.name) || file.size === 0) {
    setStatus(bankStatus, "请选择有效的 .docx 文件。", true);
    return;
  }

  chooseBank.disabled = true;
  setStatus(bankStatus, "正在导入题库…");

  try {
    const data = await request("/api/bank", {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream", "X-Filename": encodeURIComponent(file.name) },
      body: file,
    }, "导入失败，请检查 Word 文件后重试。");
    if (!data || typeof data.questionCount !== "number") {
      throw new Error("无法确认导入结果，请检查题库后重试。");
    }
    updateBank(data);
    setStatus(bankStatus, data.skipped > 0 ? `导入成功，跳过 ${data.skipped} 项。` : "导入成功。");
  } catch (error) {
    setStatus(bankStatus, error.message, true);
  } finally {
    chooseBank.disabled = false;
  }
});

function showKeyHint(hasKey) {
  keyHint.textContent = hasKey ? "已保存密钥，留空可继续使用。" : "请输入 AI 服务的 API 密钥。";
}

byId("open-settings").addEventListener("click", async () => {
  settingsDialog.showModal();
  if (settingsBusy) return;

  settingsForm.hidden = true;
  settingsNote.hidden = true;
  setStatus(settingsStatus, "正在读取设置…");
  try {
    const settings = await readSettings();
    if (!settingsDialog.open) return;
    if (settings.canConfigure) {
      baseUrlInput.value = settings.baseUrl ?? "";
      modelInput.value = settings.model ?? "";
      showKeyHint(settings.hasKey);
      settingsForm.hidden = false;
    } else {
      settingsNote.textContent = "请在启动答题服务的电脑上打开电脑访问地址，然后进入「AI 设置」。";
      settingsNote.hidden = false;
    }
    setStatus(settingsStatus);
  } catch (error) {
    setStatus(settingsStatus, error.message, true);
  }
});

settingsDialog.addEventListener("close", () => { keyInput.value = ""; });

async function submitSettings(method) {
  if (settingsBusy || settingsForm.hidden || !settingsForm.reportValidity()) return;

  const payload = { baseUrl: baseUrlInput.value.trim(), model: modelInput.value.trim() };
  if (!/^https?:\/\//i.test(payload.baseUrl) || !payload.model) {
    setStatus(settingsStatus, "请输入以 http:// 或 https:// 开头的 API 地址和模型名称。", true);
    return;
  }

  const apiKey = keyInput.value.trim();
  if (apiKey) payload.apiKey = apiKey;

  const testing = method === "POST";
  settingsBusy = true;
  settingsControls.forEach((control) => { control.disabled = true; });
  setStatus(settingsStatus, testing ? "正在测试连接…" : "正在保存设置…");

  try {
    const data = await request(testing ? "/api/test" : "/api/settings", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }, testing ? "测试失败，请检查 API 地址、模型和密钥。" : "无法保存设置，请重试。");
    if (!testing) {
      keyInput.value = "";
      if (typeof data?.baseUrl === "string") baseUrlInput.value = data.baseUrl;
      if (typeof data?.model === "string") modelInput.value = data.model;
      if (typeof data?.hasKey === "boolean" || apiKey) showKeyHint(data?.hasKey ?? true);
    }
    setStatus(settingsStatus, testing ? "连接成功。" : "设置已保存。");
  } catch (error) {
    setStatus(settingsStatus, error.message, true);
  } finally {
    settingsBusy = false;
    settingsControls.forEach((control) => { control.disabled = false; });
  }
}

testSettings.addEventListener("click", () => submitSettings("POST"));
settingsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  submitSettings("PUT");
});

readSettings().catch((error) => {
  if (!choosePhoto.disabled && result.hidden && !photoStatus.textContent) {
    setStatus(photoStatus, error.message, true);
  }
});
