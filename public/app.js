const tr = (k, v) => (window.t ? window.t(k, v) : k);

const loginView = document.getElementById('login-view');
const loginForm = document.getElementById('login-form');
const passwordInput = document.getElementById('password-input');
const loginError = document.getElementById('login-error');

const appView = document.getElementById('app-view');
const sessionTabs = document.getElementById('session-tabs');
const sessionDots = document.getElementById('session-dots');
const newSessionBtn = document.getElementById('new-session-btn');
const emptyNewBtn = document.getElementById('empty-new-btn');
const emptyState = document.getElementById('empty-state');
const connBadge = document.getElementById('conn-badge');
const reconnectBtn = document.getElementById('reconnect-btn');
const toggleBarBtn = document.getElementById('toggle-bar-btn');
const toggleShortcutsBtn = document.getElementById('toggle-shortcuts-btn');
const topbarMenuBtn = document.getElementById('topbar-menu-btn');
const topbarMenu = document.getElementById('topbar-menu');
const tabListBtn = document.getElementById('tab-list-btn');
const tabListCount = document.getElementById('tab-list-count');
const tabListDropdown = document.getElementById('tab-list-dropdown');
const logoutBtn = document.getElementById('logout-btn');
const helperBar = document.getElementById('helper-bar');
const terminalWrap = document.querySelector('.terminal-wrap');
const terminalContainer = document.getElementById('terminal-container');
const termScrollbar = document.getElementById('term-scrollbar');
const termScrollbarThumb = document.getElementById('term-scrollbar-thumb');
const imePreview = document.getElementById('ime-preview');
const sessionToastStack = document.getElementById('session-toast-stack');
const sessionToasts = new Map();

const imeForm = document.getElementById('ime-form');
const imeInput = document.getElementById('ime-input');

const modal = document.getElementById('new-session-dialog');
const sessionModalTitle = document.getElementById('session-modal-title');
const modalNewBtn = document.getElementById('modal-new-btn');
const modalHistoryBtn = document.getElementById('modal-history-btn');
const sessionHistoryView = document.getElementById('session-history-view');
const sessionHistoryList = document.getElementById('session-history-list');
const sessionHistoryFooter = document.getElementById('session-history-footer');
const clearHistoryBtn = document.getElementById('clear-history-btn');
const historyError = document.getElementById('history-error');
const newSessionForm = document.getElementById('new-session-form');
const closeModalBtn = document.getElementById('close-modal-btn');
const cancelModalBtn = document.getElementById('cancel-modal-btn');
const sessionTitleInput = document.getElementById('session-title-input');
const cwdInput = document.getElementById('cwd-input');
const cwdGoBtn = document.getElementById('cwd-go-btn');
const dirList = document.getElementById('dir-list');
const modalError = document.getElementById('modal-error');

let sessions = [];
let sessionHistory = [];
let isStartingSession = false;
let activeSessionId = null;
const sessionViews = new Map();
let resizeDebounceTimer = null;
let isComposing = false;
let lastCommittedText = '';
let lastCommittedAt = 0;

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
const COMP_JUNG = {
  'ㅗㅏ': 'ㅘ', 'ㅗㅐ': 'ㅙ', 'ㅗㅣ': 'ㅚ',
  'ㅜㅓ': 'ㅝ', 'ㅜㅔ': 'ㅞ', 'ㅜㅣ': 'ㅟ',
  'ㅡㅣ': 'ㅢ',
};
const SPLIT_JUNG = {
  'ㅘ': ['ㅗ', 'ㅏ'], 'ㅙ': ['ㅗ', 'ㅐ'], 'ㅚ': ['ㅗ', 'ㅣ'],
  'ㅝ': ['ㅜ', 'ㅓ'], 'ㅞ': ['ㅜ', 'ㅔ'], 'ㅟ': ['ㅜ', 'ㅣ'],
  'ㅢ': ['ㅡ', 'ㅣ'],
};
const COMP_JONG = {
  'ㄱㅅ': 'ㄳ', 'ㄴㅈ': 'ㄵ', 'ㄴㅎ': 'ㄶ',
  'ㄹㄱ': 'ㄺ', 'ㄹㅁ': 'ㄻ', 'ㄹㅂ': 'ㄼ', 'ㄹㅅ': 'ㄽ', 'ㄹㅌ': 'ㄾ', 'ㄹㅍ': 'ㄿ', 'ㄹㅎ': 'ㅀ',
  'ㅂㅅ': 'ㅄ',
};
const SPLIT_JONG = {
  'ㄳ': ['ㄱ', 'ㅅ'], 'ㄵ': ['ㄴ', 'ㅈ'], 'ㄶ': ['ㄴ', 'ㅎ'],
  'ㄺ': ['ㄹ', 'ㄱ'], 'ㄻ': ['ㄹ', 'ㅁ'], 'ㄼ': ['ㄹ', 'ㅂ'], 'ㄽ': ['ㄹ', 'ㅅ'],
  'ㄾ': ['ㄹ', 'ㅌ'], 'ㄿ': ['ㄹ', 'ㅍ'], 'ㅀ': ['ㄹ', 'ㅎ'], 'ㅄ': ['ㅂ', 'ㅅ'],
};

class HangulCombiner {
  constructor() {
    this.cho = '';
    this.jung = '';
    this.jong = '';
  }

  current() {
    if (!this.cho) return this.jung;
    if (!this.jung) return this.cho;
    const ci = CHO.indexOf(this.cho);
    const ji = JUNG.indexOf(this.jung);
    const ki = JONG.indexOf(this.jong);
    if (ci < 0 || ji < 0 || ki < 0) return this.cho + this.jung + this.jong;
    return String.fromCharCode(0xac00 + ci * 21 * 28 + ji * 28 + ki);
  }

  flush() {
    const out = this.current();
    this.cho = '';
    this.jung = '';
    this.jong = '';
    return out;
  }

  feedChar(ch) {
    if (ch === '\x7f' && (this.cho || this.jung)) {
      if (this.jong) {
        this.jong = SPLIT_JONG[this.jong] ? SPLIT_JONG[this.jong][0] : '';
      } else if (this.jung) {
        this.jung = SPLIT_JUNG[this.jung] ? SPLIT_JUNG[this.jung][0] : '';
      } else {
        this.cho = '';
      }
      return '';
    }

    const isCons = CHO.includes(ch) || JONG.includes(ch);
    const isVowel = JUNG.includes(ch);

    if (!isCons && !isVowel) {
      return this.flush() + ch;
    }

    let out = '';
    if (isCons) {
      if (!this.cho) {
        if (this.jung) out += this.flush();
        this.cho = ch;
      } else if (!this.jung) {
        out += this.flush();
        this.cho = ch;
      } else if (!this.jong) {
        if (JONG.includes(ch)) {
          this.jong = ch;
        } else {
          out += this.flush();
          this.cho = ch;
        }
      } else {
        const comp = COMP_JONG[this.jong + ch];
        if (comp) {
          this.jong = comp;
        } else {
          out += this.flush();
          this.cho = ch;
        }
      }
      return out;
    }

    // Vowel
    if (!this.cho) {
      if (this.jung) {
        const comp = COMP_JUNG[this.jung + ch];
        if (comp) {
          this.jung = comp;
        } else {
          out += this.flush();
          this.jung = ch;
        }
      } else {
        this.jung = ch;
      }
    } else if (!this.jung) {
      this.jung = ch;
    } else if (!this.jong) {
      const comp = COMP_JUNG[this.jung + ch];
      if (comp) {
        this.jung = comp;
      } else {
        out += this.flush();
        this.jung = ch;
      }
    } else {
      const split = SPLIT_JONG[this.jong];
      if (split) {
        this.jong = split[0];
        out += this.flush();
        this.cho = split[1];
        this.jung = ch;
      } else {
        const nextCho = this.jong;
        this.jong = '';
        out += this.flush();
        this.cho = nextCho;
        this.jung = ch;
      }
    }
    return out;
  }

  feed(str) {
    let out = '';
    for (const ch of str) {
      out += this.feedChar(ch);
    }
    return out;
  }
}

function updateImePreview(text) {
  if (!imePreview) return;
  if (text) {
    imePreview.textContent = text;
    imePreview.classList.remove('hidden');
  } else {
    imePreview.classList.add('hidden');
    imePreview.textContent = '';
  }
}

const ctrlBtn = document.getElementById('ctrl-btn');
const altBtn = document.getElementById('alt-btn');
const stickyMods = { ctrl: false, alt: false };

function syncStickyModUi() {
  if (ctrlBtn) {
    ctrlBtn.classList.toggle('active', stickyMods.ctrl);
    ctrlBtn.setAttribute('aria-pressed', stickyMods.ctrl ? 'true' : 'false');
  }
  if (altBtn) {
    altBtn.classList.toggle('active', stickyMods.alt);
    altBtn.setAttribute('aria-pressed', stickyMods.alt ? 'true' : 'false');
  }
}

function clearStickyMods() {
  if (!stickyMods.ctrl && !stickyMods.alt) return;
  stickyMods.ctrl = false;
  stickyMods.alt = false;
  syncStickyModUi();
}

function applyStickyModifiers(data) {
  if (!stickyMods.ctrl && !stickyMods.alt) return data;
  const useCtrl = stickyMods.ctrl;
  const useAlt = stickyMods.alt;
  clearStickyMods();

  const arrowMatch = /^\x1b\[([ABCD])$/.exec(data);
  if (arrowMatch) {
    const modCode = 1 + (useAlt ? 2 : 0) + (useCtrl ? 4 : 0);
    return `\x1b[1;${modCode}${arrowMatch[1]}`;
  }

  let out = data;
  if (useCtrl && data.length > 0) {
    const ch = data[0];
    const code = ch.charCodeAt(0);
    let ctrlChar = null;
    if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122)) {
      ctrlChar = String.fromCharCode(code & 0x1f);
    } else if (ch === ' ' || ch === '@') {
      ctrlChar = '\x00';
    } else if (ch === '[') {
      ctrlChar = '\x1b';
    } else if (ch === '\\') {
      ctrlChar = '\x1c';
    } else if (ch === ']') {
      ctrlChar = '\x1d';
    } else if (ch === '^' || ch === '6') {
      ctrlChar = '\x1e';
    } else if (ch === '_' || ch === '-') {
      ctrlChar = '\x1f';
    } else if (ch === '?') {
      ctrlChar = '\x7f';
    }
    if (ctrlChar !== null) {
      out = ctrlChar + data.slice(1);
    }
  }

  if (useAlt && !out.startsWith('\x1b')) {
    out = '\x1b' + out;
  }
  return out;
}

function handleTerminalInput(ctx, data) {
  if (!ctx || !data) return;
  const normalized = data.normalize('NFC');
  const isBracketedPaste = normalized.startsWith('\x1b[200~');
  if (!isBracketedPaste && (stickyMods.ctrl || stickyMods.alt)) {
    flushHangul(ctx);
    const modified = applyStickyModifiers(normalized);
    if (modified) {
      sendWs({ type: 'input', data: modified }, ctx);
    }
    return;
  }
  const isBulkInput =
    isBracketedPaste ||
    normalized.includes('\r') ||
    normalized.includes('\n') ||
    normalized.length > 2;
  if (isBulkInput) {
    flushHangul(ctx);
    sendWs({ type: 'input', data: normalized }, ctx);
    updateImePreview(ctx.hangul.current());
    return;
  }
  const out = ctx.hangul.feed(normalized);
  if (out) {
    sendWs({ type: 'input', data: out }, ctx);
  }
  updateImePreview(ctx.hangul.current());
}

function flushHangul(ctx) {
  if (!ctx) return;
  const out = ctx.hangul.flush();
  if (out) {
    sendWs({ type: 'input', data: out }, ctx);
  }
  updateImePreview('');
}

const UNQUOTED_FILE_PATH_REGEX =
  /(?:file:\/\/\/[^\s)"'`<>]+|[a-zA-Z]:\\[^\s)"'`<>]+|(?<![:/\p{L}\p{N}._-])\/[\p{L}\p{N}._-]+(?:\/(?:\\ |[^\s)"'`<>])+)+|~\/(?:\\ |[^\s)"'`<>])+|(?<![:/\p{L}\p{N}._-])(?:\.\.?\/)?\.?[\p{L}\p{N}_-](?:\\ |[\p{L}\p{N}._-])*(?:\/(?:\\ |[\p{L}\p{N}._-])+)+(?::\d+(?::\d+)?)?|(?<![:/\p{L}\p{N}._-])(?:\.?[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)*\.[a-zA-Z][a-zA-Z0-9]{0,15}|\.[a-zA-Z][a-zA-Z0-9._-]{1,30})(?::\d+(?::\d+)?)?(?![\p{L}\p{N}/-]|\.(?=[\p{L}\p{N}_-])))/gu;

function isValidQuotedFilePath(inner) {
  if (!inner || inner.length < 2 || inner.length > 260) return false;
  if (inner.trim() !== inner) return false;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//i.test(inner) && !/^file:\/\/\//i.test(inner)) {
    return false;
  }
  if (/^(?:file:\/\/\/|[a-zA-Z]:[\\/]|~\/|\.\.?\/|\/[^\s/])/i.test(inner)) {
    return !/[<>|]/.test(inner);
  }
  if (/[/\\]/.test(inner)) {
    if (inner.startsWith('//') || /^[/\\]|[/\\]$/.test(inner)) return false;
    if (/\s[/\\]\s/.test(inner) || /[?!<>|]/.test(inner)) return false;
    const parts = inner.split(/[/\\]/);
    return parts.length >= 2 && parts.every((seg) => seg.trim().length > 0);
  }
  if (/\. /.test(inner)) return false;
  return /^[^\\/:*?"<>|]+?\.[a-zA-Z][a-zA-Z0-9]{0,15}(?::\d+(?::\d+)?)?$/.test(inner);
}

function findFilePathsInText(text) {
  const blocked = [];
  const urlRe = /https?:\/\/[^\s)"'`<>]+/gi;
  let m;
  while ((m = urlRe.exec(text)) !== null) {
    blocked.push([m.index, m.index + m[0].length]);
  }

  const results = [];
  const quotedRe = /(['"`])([^'"`\r\n]{2,260})\1/g;
  while ((m = quotedRe.exec(text)) !== null) {
    const inner = m[2];
    if (!isValidQuotedFilePath(inner)) continue;
    const outerStart = m.index;
    const outerEnd = m.index + m[0].length;
    blocked.push([outerStart, outerEnd]);
    results.push({
      start: outerStart + 1,
      end: outerStart + 1 + inner.length,
      raw: inner,
    });
  }

  const overlapsBlocked = (start, end) =>
    blocked.some(([bStart, bEnd]) => start < bEnd && end > bStart);

  const unquotedRe = new RegExp(UNQUOTED_FILE_PATH_REGEX.source, 'gu');
  while ((m = unquotedRe.exec(text)) !== null) {
    const raw = m[0].replace(/[.,;:]+$/, '');
    if (!raw) continue;
    const start = m.index;
    const end = start + raw.length;
    if (overlapsBlocked(start, end)) continue;
    results.push({ start, end, raw });
  }

  results.sort((a, b) => a.start - b.start);
  return results;
}

function isHardPathContinuation(prevLine, nextLine) {
  if (!prevLine || !nextLine) return false;
  if (nextLine.isWrapped) return true;
  const prevTrimmed = prevLine.translateToString(true);
  const nextRaw = nextLine.translateToString(true);
  const nextTrimmed = nextRaw.replace(/^[\s│]+/, '');
  if (!prevTrimmed || !nextTrimmed) return false;
  if (!/(?:file:\/\/\/|[a-zA-Z]:\\|(?<![:/\p{L}\p{N}._-])\/[\p{L}\p{N}._-]+\/|~\/|[\p{L}\p{N}_-]+\/)[\p{L}\p{N}._/@:-]*$/u.test(prevTrimmed)) {
    return false;
  }
  return /^[\p{L}\p{N}._/@:-]+/u.test(nextTrimmed);
}

function extractWrappedBlock(buf, bufferLineNumber) {
  let startRow = bufferLineNumber - 1;
  let backSteps = 0;
  while (
    startRow > 0 &&
    backSteps < 10 &&
    isHardPathContinuation(buf.getLine(startRow - 1), buf.getLine(startRow))
  ) {
    startRow -= 1;
    backSteps += 1;
  }
  let endRow = bufferLineNumber - 1;
  let fwdSteps = 0;
  while (
    fwdSteps < 10 &&
    isHardPathContinuation(buf.getLine(endRow), buf.getLine(endRow + 1))
  ) {
    endRow += 1;
    fwdSteps += 1;
  }

  let text = '';
  const charCoords = [];
  for (let r = startRow; r <= endRow; r++) {
    const line = buf.getLine(r);
    if (!line) continue;
    const isHardCont = r > startRow && !line.isWrapped;
    let leadingDone = !isHardCont;
    let rowEndCol = line.length - 1;
    if (r < endRow) {
      while (rowEndCol >= 0 && (line.getCell(rowEndCol)?.getChars() || ' ') === ' ') {
        rowEndCol -= 1;
      }
    }
    const maxCol = r < endRow ? rowEndCol : line.length - 1;
    for (let c = 0; c <= maxCol; c++) {
      const cell = line.getCell(c);
      if (!cell) break;
      const width = cell.getWidth();
      if (width === 0) continue;
      const ch = cell.getChars() || ' ';
      if (!leadingDone) {
        if (ch === ' ' || ch === '│') continue;
        leadingDone = true;
      }
      for (let k = 0; k < ch.length; k++) {
        charCoords.push({ x: c + 1, endX: c + width, y: r + 1 });
      }
      text += ch;
    }
  }
  return { text, charCoords };
}

const dropOverlay = document.getElementById('drop-overlay');
const fileViewerOverlay = document.getElementById('file-viewer-overlay');
const fileViewerBackBtn = document.getElementById('file-viewer-back-btn');
const fileViewerTitle = document.getElementById('file-viewer-title');
const fileViewerDownloadBtn = document.getElementById('file-viewer-download-btn');
const fileViewerBody = document.getElementById('file-viewer-body');
const fileViewerZoomOverlay = document.getElementById('file-viewer-zoom-overlay');
const fvFitSelect = document.getElementById('fv-fit-select');
const fvWrapBtn = document.getElementById('fv-wrap-btn');
const fvZoomGroup = document.getElementById('fv-zoom-group');
const fvOpenTabBtn = document.getElementById('fv-open-tab-btn');
const fvZoomOutBtn = document.getElementById('fv-zoom-out-btn');
const fvZoomResetBtn = document.getElementById('fv-zoom-reset-btn');
const fvZoomInBtn = document.getElementById('fv-zoom-in-btn');
const fileViewerImg = document.getElementById('file-viewer-img');
const fileViewerVideo = document.getElementById('file-viewer-video');
const fileViewerAudio = document.getElementById('file-viewer-audio');
const fileViewerPre = document.getElementById('file-viewer-pre');
const fileViewerFrameWrap = document.getElementById('file-viewer-frame-wrap');
const fileViewerFrameSizer = document.getElementById('file-viewer-frame-sizer');
const fileViewerFrame = document.getElementById('file-viewer-frame');
const fileViewerFallback = document.getElementById('file-viewer-fallback');
const fileViewerFallbackMsg = document.getElementById('file-viewer-fallback-msg');
const fileViewerFallbackDl = document.getElementById('file-viewer-fallback-dl');

let modalHistoryPushed = false;
let currentViewerFileUrl = '';
let currentViewerFileName = '';
let currentViewerObjectUrl = '';
let viewerLoadSeq = 0;
let cachedShareFile = null;
let viewerTextMode = false;
let fileViewerOpener = null;
let viewerKind = '';
let viewerImgMode = 'fit';
let viewerImgScale = 1;
let viewerImgNatural = { w: 0, h: 0 };
let viewerTextScale = 1;
let viewerTextWrap = true;
let viewerFrameScale = 1;

function revokeViewerObjectUrl() {
  if (currentViewerObjectUrl) {
    try {
      URL.revokeObjectURL(currentViewerObjectUrl);
    } catch {}
    currentViewerObjectUrl = '';
  }
}

function guessAudioMime(filePath) {
  const m = String(filePath || '').toLowerCase().match(/\.([a-z0-9]+)$/);
  const ext = m ? m[1] : '';
  const map = {
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    m4a: 'audio/mp4',
    ogg: 'audio/ogg',
    aac: 'audio/aac',
    flac: 'audio/flac',
  };
  return map[ext] || 'audio/mpeg';
}
function pushModalHistory() {
  if (modalHistoryPushed) return;
  try {
    history.pushState({ viewerModal: true }, '');
    modalHistoryPushed = true;
  } catch {}
}

function configureViewerZoomBar(kind) {
  viewerKind = kind || '';
  const showZoom = kind === 'image' || kind === 'text' || kind === 'frame';
  fileViewerZoomOverlay?.classList.toggle('hidden', !showZoom);
  fileViewerBody?.classList.toggle('has-zoom-overlay', showZoom);
  fvZoomGroup?.classList.toggle('hidden', !showZoom);
  fvFitSelect?.classList.toggle('hidden', kind !== 'image');
  fvWrapBtn?.classList.toggle('hidden', kind !== 'text');
  if (fvOpenTabBtn) {
    const showOpenTab =
      Boolean(currentViewerFileUrl) &&
      (kind === 'image' || kind === 'frame' || kind === 'text' || kind === 'video');
    fvOpenTabBtn.classList.toggle('hidden', !showOpenTab);
    const label = tr('viewer.openTab');
    fvOpenTabBtn.title = label;
    fvOpenTabBtn.setAttribute('aria-label', label);
  }
  fileViewerBody?.classList.toggle('img-scrollable', kind === 'image');
}

function getViewerBodyInnerSize() {
  if (!fileViewerBody) return { w: 0, h: 0 };
  const cs = getComputedStyle(fileViewerBody);
  const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
  const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
  return {
    w: Math.max(100, fileViewerBody.clientWidth - padX),
    h: Math.max(100, fileViewerBody.clientHeight - padY),
  };
}

function applyViewerImageLayout(keepAnchor = false) {
  if (viewerKind !== 'image' || !fileViewerImg || !fileViewerBody) return;
  const { w: nw, h: nh } = viewerImgNatural;
  if (!nw || !nh) return;
  const { w: cw, h: ch } = getViewerBodyInnerSize();
  const fitScale = Math.min(1, cw / nw, ch / nh);
  const widthScale = cw / nw;

  let prevRatioX = 0.5;
  let prevRatioY = 0.5;
  if (keepAnchor && fileViewerBody.scrollWidth > 0 && fileViewerBody.scrollHeight > 0) {
    prevRatioX = (fileViewerBody.scrollLeft + fileViewerBody.clientWidth / 2) / fileViewerBody.scrollWidth;
    prevRatioY = (fileViewerBody.scrollTop + fileViewerBody.clientHeight / 2) / fileViewerBody.scrollHeight;
  }

  if (viewerImgMode === 'fit') {
    viewerImgScale = fitScale;
  } else if (viewerImgMode === 'width') {
    viewerImgScale = widthScale;
  }
  viewerImgScale = Math.max(0.1, Math.min(5, viewerImgScale));

  const targetW = Math.max(1, Math.round(nw * viewerImgScale));
  const targetH = Math.max(1, Math.round(nh * viewerImgScale));
  fileViewerImg.style.width = `${targetW}px`;
  fileViewerImg.style.height = `${targetH}px`;
  fileViewerImg.style.maxWidth = 'none';
  fileViewerImg.style.maxHeight = 'none';
  fileViewerImg.classList.toggle('is-zoomed', viewerImgMode === 'custom' && viewerImgScale > fitScale * 1.05);

  if (fvFitSelect) fvFitSelect.value = viewerImgMode;
  if (fvZoomResetBtn) fvZoomResetBtn.textContent = `${Math.round(viewerImgScale * 100)}%`;

  if (keepAnchor) {
    requestAnimationFrame(() => {
      if (!fileViewerBody) return;
      fileViewerBody.scrollLeft = Math.max(0, prevRatioX * fileViewerBody.scrollWidth - fileViewerBody.clientWidth / 2);
      fileViewerBody.scrollTop = Math.max(0, prevRatioY * fileViewerBody.scrollHeight - fileViewerBody.clientHeight / 2);
    });
  }
}

function applyViewerTextLayout() {
  if (!fileViewerPre) return;
  viewerTextScale = Math.max(0.6, Math.min(2.5, viewerTextScale));
  fileViewerPre.style.fontSize = `${(13 * viewerTextScale).toFixed(1)}px`;
  fileViewerPre.classList.toggle('nowrap', !viewerTextWrap);
  fvWrapBtn?.classList.toggle('active', viewerTextWrap);
  if (fvZoomResetBtn) fvZoomResetBtn.textContent = `${Math.round(viewerTextScale * 100)}%`;
}

function applyViewerFrameLayout() {
  if (!fileViewerFrame || !fileViewerFrameSizer) return;
  viewerFrameScale = Math.max(0.5, Math.min(3, viewerFrameScale));
  const pct = (viewerFrameScale * 100).toFixed(0);
  fileViewerFrameSizer.style.width = `${pct}%`;
  fileViewerFrameSizer.style.height = `${pct}%`;
  if (viewerFrameScale === 1) {
    fileViewerFrame.style.transform = '';
    fileViewerFrame.style.transformOrigin = '';
    fileViewerFrame.style.width = '100%';
    fileViewerFrame.style.height = '100%';
  } else {
    const inv = (100 / viewerFrameScale).toFixed(4);
    fileViewerFrame.style.width = `${inv}%`;
    fileViewerFrame.style.height = `${inv}%`;
    fileViewerFrame.style.transformOrigin = '0 0';
    fileViewerFrame.style.transform = `scale(${viewerFrameScale})`;
  }
  if (fvZoomResetBtn) fvZoomResetBtn.textContent = `${pct}%`;
}

function stepViewerZoom(dir) {
  const factor = dir > 0 ? 1.25 : 0.8;
  if (viewerKind === 'image') {
    viewerImgMode = 'custom';
    viewerImgScale = Math.max(0.1, Math.min(5, viewerImgScale * factor));
    applyViewerImageLayout(true);
  } else if (viewerKind === 'text') {
    viewerTextScale = Math.max(0.6, Math.min(2.5, viewerTextScale + dir * 0.15));
    applyViewerTextLayout();
  } else if (viewerKind === 'frame') {
    viewerFrameScale = Math.max(0.5, Math.min(3, viewerFrameScale + dir * 0.2));
    applyViewerFrameLayout();
  }
}

function resetViewerZoom() {
  if (viewerKind === 'image') {
    if (viewerImgMode !== 'custom' || Math.abs(viewerImgScale - 1) > 0.05) {
      viewerImgMode = 'custom';
      viewerImgScale = 1;
    } else {
      viewerImgMode = 'fit';
    }
    applyViewerImageLayout(true);
  } else if (viewerKind === 'text') {
    viewerTextScale = 1;
    applyViewerTextLayout();
  } else if (viewerKind === 'frame') {
    viewerFrameScale = 1;
    applyViewerFrameLayout();
  }
}

function refreshViewerLayout() {
  if (!fileViewerOverlay || fileViewerOverlay.classList.contains('hidden')) return;
  if (viewerKind === 'image') applyViewerImageLayout(false);
}

function hideAllFileViewerBodies() {
  configureViewerZoomBar('');
  viewerImgMode = 'fit';
  viewerImgScale = 1;
  viewerImgNatural = { w: 0, h: 0 };
  viewerTextScale = 1;
  viewerFrameScale = 1;
  fileViewerImg?.classList.add('hidden');
  fileViewerVideo?.classList.add('hidden');
  fileViewerAudio?.classList.add('hidden');
  fileViewerPre?.classList.add('hidden');
  fileViewerFrameWrap?.classList.add('hidden');
  fileViewerFallback?.classList.add('hidden');
}

function closeFileViewer(fromPopState = false) {
  viewerLoadSeq += 1;
  fileViewerOverlay?.classList.add('hidden');
  viewerTextMode = false;
  currentViewerFileUrl = '';
  currentViewerFileName = '';
  cachedShareFile = null;
  revokeViewerObjectUrl();
  if (fileViewerDownloadBtn) {
    fileViewerDownloadBtn.disabled = false;
    fileViewerDownloadBtn.textContent = tr('viewer.save');
  }
  if (fileViewerFallbackDl) {
    fileViewerFallbackDl.disabled = false;
    fileViewerFallbackDl.textContent = tr('viewer.fileSave');
  }
  if (fileViewerImg) fileViewerImg.src = '';
  if (fileViewerFrame) fileViewerFrame.src = 'about:blank';
  if (fileViewerPre) fileViewerPre.textContent = '';
  if (fileViewerVideo) {
    fileViewerVideo.onerror = null;
    fileViewerVideo.pause();
    fileViewerVideo.removeAttribute('src');
    fileViewerVideo.load();
  }
  if (fileViewerAudio) {
    fileViewerAudio.pause();
    fileViewerAudio.removeAttribute('src');
    fileViewerAudio.load();
  }
  hideAllFileViewerBodies();
  if (!fromPopState && modalHistoryPushed) {
    modalHistoryPushed = false;
    try { history.back(); } catch {}
  }
  if (fileViewerOpener && fileViewerOpener.isConnected && typeof fileViewerOpener.focus === 'function') {
    try {
      fileViewerOpener.focus({ preventScroll: true });
    } catch {
      fileViewerOpener.focus();
    }
  }
  fileViewerOpener = null;
}

fileViewerBackBtn?.addEventListener('click', () => closeFileViewer(false));
fileViewerOverlay?.addEventListener('click', (e) => {
  if (e.target === fileViewerOverlay) closeFileViewer(false);
});
fvFitSelect?.addEventListener('change', () => {
  const val = fvFitSelect.value;
  if (val === 'fit' || val === 'width') {
    viewerImgMode = val;
    applyViewerImageLayout(false);
    if (fileViewerBody) {
      fileViewerBody.scrollTop = 0;
      fileViewerBody.scrollLeft = 0;
    }
  } else if (val === 'custom') {
    viewerImgMode = 'custom';
    viewerImgScale = 1;
    applyViewerImageLayout(true);
  }
});
fvWrapBtn?.addEventListener('click', () => {
  viewerTextWrap = !viewerTextWrap;
  applyViewerTextLayout();
});
fvOpenTabBtn?.addEventListener('click', () => {
  if (!currentViewerFileUrl) return;
  const viewerUrl = `/api/viewer?url=${encodeURIComponent(currentViewerFileUrl)}&name=${encodeURIComponent(currentViewerFileName || '')}&kind=${encodeURIComponent(viewerKind || 'frame')}`;
  window.open(viewerUrl, '_blank');
});
fvZoomOutBtn?.addEventListener('click', () => stepViewerZoom(-1));
fvZoomInBtn?.addEventListener('click', () => stepViewerZoom(1));
fvZoomResetBtn?.addEventListener('click', resetViewerZoom);

if (fileViewerImg) {
  fileViewerImg.onload = () => {
    viewerImgNatural = {
      w: fileViewerImg.naturalWidth || 0,
      h: fileViewerImg.naturalHeight || 0,
    };
    const { h: ch } = getViewerBodyInnerSize();
    const isTall = viewerImgNatural.w > 0 && viewerImgNatural.h / viewerImgNatural.w > 1.8 && viewerImgNatural.h > ch;
    viewerImgMode = isTall ? 'width' : 'fit';
    applyViewerImageLayout(false);
    if (fileViewerBody) {
      fileViewerBody.scrollTop = 0;
      fileViewerBody.scrollLeft = 0;
    }
  };
  fileViewerImg.addEventListener('dblclick', () => {
    if (viewerKind !== 'image') return;
    if (viewerImgMode === 'fit') {
      const { h: ch } = getViewerBodyInnerSize();
      const isTall = viewerImgNatural.w > 0 && viewerImgNatural.h / viewerImgNatural.w > 1.5 && viewerImgNatural.h > ch;
      if (isTall) {
        viewerImgMode = 'width';
      } else {
        viewerImgMode = 'custom';
        viewerImgScale = Math.min(5, Math.max(1, viewerImgScale * 2));
      }
    } else {
      viewerImgMode = 'fit';
    }
    applyViewerImageLayout(true);
  });
}

if (fileViewerBody) {
  fileViewerBody.addEventListener('wheel', (e) => {
    if (viewerKind !== 'image' || !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    stepViewerZoom(e.deltaY < 0 ? 1 : -1);
  }, { passive: false });

  let pinchStartDist = 0;
  let pinchStartScale = 1;
  const getTouchDist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

  fileViewerBody.addEventListener('touchstart', (e) => {
    if (viewerKind === 'image' && e.touches.length === 2) {
      pinchStartDist = getTouchDist(e.touches);
      pinchStartScale = viewerImgScale;
    }
  }, { passive: true });

  fileViewerBody.addEventListener('touchmove', (e) => {
    if (viewerKind === 'image' && e.touches.length === 2 && pinchStartDist > 0) {
      e.preventDefault();
      const dist = getTouchDist(e.touches);
      viewerImgMode = 'custom';
      viewerImgScale = Math.max(0.1, Math.min(5, pinchStartScale * (dist / pinchStartDist)));
      applyViewerImageLayout(true);
    }
  }, { passive: false });

  fileViewerBody.addEventListener('touchend', (e) => {
    if (e.touches.length < 2) pinchStartDist = 0;
  }, { passive: true });
}

window.addEventListener('resize', refreshViewerLayout);

async function shareOrDownloadFile(file) {
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({ files: [file], title: file.name });
    return;
  }
  const objUrl = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objUrl), 30000);
}

async function saveCurrentViewerFile(triggerBtn) {
  if (viewerTextMode && fileViewerPre) {
    const text = fileViewerPre.textContent || '';
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      if (triggerBtn) {
        triggerBtn.textContent = tr('viewer.copied');
        setTimeout(() => {
          if (viewerTextMode && triggerBtn) triggerBtn.textContent = tr('viewer.copyAll');
        }, 1200);
      }
    } catch {}
    return;
  }
  if (!currentViewerFileUrl || !triggerBtn) return;
  const defaultLabel = triggerBtn === fileViewerFallbackDl ? tr('viewer.fileSave') : tr('viewer.save');
  let needsRetryTap = false;
  try {
    if (cachedShareFile) {
      await shareOrDownloadFile(cachedShareFile);
      return;
    }
    triggerBtn.disabled = true;
    triggerBtn.textContent = tr('viewer.preparing');
    const res = await fetch(`${currentViewerFileUrl}&download=1`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const file = new File([blob], currentViewerFileName || 'download', {
      type: blob.type || 'application/octet-stream',
    });
    cachedShareFile = file;
    await shareOrDownloadFile(file);
  } catch (err) {
    if (err?.name === 'AbortError') return;
    if (err?.name === 'NotAllowedError' && cachedShareFile) {
      needsRetryTap = true;
      triggerBtn.textContent = tr('viewer.tapAgain');
      return;
    }
    alert(tr('viewer.saveFailed', { msg: err?.message || 'Error' }));
  } finally {
    triggerBtn.disabled = false;
    if (!needsRetryTap) {
      triggerBtn.textContent = defaultLabel;
    }
  }
}

fileViewerDownloadBtn?.addEventListener('click', () => saveCurrentViewerFile(fileViewerDownloadBtn));
fileViewerFallbackDl?.addEventListener('click', () => saveCurrentViewerFile(fileViewerFallbackDl));

window.addEventListener('popstate', () => {
  if (fileViewerOverlay && !fileViewerOverlay.classList.contains('hidden')) {
    modalHistoryPushed = false;
    closeFileViewer(true);
  }
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && fileViewerOverlay && !fileViewerOverlay.classList.contains('hidden')) {
    e.preventDefault();
    closeFileViewer(false);
  }
});

const BINARY_FILE_EXTS =
  /\.(zip|tar|gz|tgz|bz2|xz|7z|rar|dmg|pkg|iso|exe|dll|so|dylib|bin|wasm|class|jar|war|pyc|o|a|sqlite|sqlite3|db|docx|xlsx|pptx|key|pages|numbers|ttf|otf|woff|woff2|eot)$/i;
const TEXT_PREVIEW_MAX_BYTES = 512 * 1024;

function looksLikeBinary(bytes) {
  const limit = Math.min(bytes.length, 8192);
  for (let i = 0; i < limit; i++) {
    if (bytes[i] === 0) return true;
  }
  return false;
}

async function openLocalFile(rawPath, sessionId) {
  let cleaned = (rawPath || '').trim();
  if (
    cleaned.length >= 2 &&
    ((cleaned.startsWith('"') && cleaned.endsWith('"')) ||
      (cleaned.startsWith("'") && cleaned.endsWith("'")) ||
      (cleaned.startsWith('`') && cleaned.endsWith('`')))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  const wasFileUrl = /^file:\/\//i.test(cleaned);
  if (wasFileUrl) {
    if (/^file:\/\/\/[a-zA-Z]:[\\/]/i.test(cleaned)) {
      cleaned = cleaned.slice(8);
    } else {
      cleaned = cleaned.slice(7);
    }
    try {
      cleaned = decodeURIComponent(cleaned);
    } catch {}
  } else if (!/^[a-zA-Z]:\\/.test(cleaned)) {
    cleaned = cleaned.replace(/\\ /g, ' ');
  }
  cleaned = cleaned.replace(/#L\d+(?:-L?\d+)?$/i, '').replace(/:\d+(?::\d+)?$/, '');
  if (!cleaned || !fileViewerOverlay) return;
  viewerTextMode = false;
  const fileUrl = `/api/file?path=${encodeURIComponent(cleaned)}&sessionId=${encodeURIComponent(sessionId || '')}&_t=${Date.now()}`;
  const fileName = cleaned.split(/[\\/]/).pop() || tr('viewer.file');

  viewerLoadSeq += 1;
  const loadSeq = viewerLoadSeq;
  currentViewerFileUrl = fileUrl;
  currentViewerFileName = fileName;
  cachedShareFile = null;
  revokeViewerObjectUrl();
  if (fileViewerTitle) fileViewerTitle.textContent = fileName;
  if (fileViewerDownloadBtn) {
    fileViewerDownloadBtn.disabled = false;
    fileViewerDownloadBtn.textContent = tr('viewer.save');
  }
  if (fileViewerFallbackDl) {
    fileViewerFallbackDl.disabled = false;
    fileViewerFallbackDl.textContent = tr('viewer.fileSave');
  }

  hideAllFileViewerBodies();
  fileViewerOpener = document.activeElement;
  fileViewerOverlay.classList.remove('hidden');
  pushModalHistory();
  fileViewerBackBtn?.focus();

  if (/\.(png|jpe?g|gif|webp|svg|ico|bmp|avif)$/i.test(cleaned) && fileViewerImg) {
    configureViewerZoomBar('image');
    fileViewerImg.style.width = '';
    fileViewerImg.style.height = '';
    fileViewerImg.style.maxWidth = '100%';
    fileViewerImg.style.maxHeight = '100%';
    fileViewerImg.src = fileUrl;
    fileViewerImg.classList.remove('hidden');
    return;
  }

  if (/\.(mp4|mov|webm|m4v|mkv|avi)$/i.test(cleaned) && fileViewerVideo) {
    configureViewerZoomBar('video');
    let retriedBlob = false;
    fileViewerVideo.onerror = async () => {
      if (retriedBlob || loadSeq !== viewerLoadSeq) return;
      retriedBlob = true;
      try {
        const res = await fetch(fileUrl);
        if (loadSeq !== viewerLoadSeq) return;
        const sizeHeader = Number(res.headers.get('Content-Length') || 0);
        if (!res.ok || (sizeHeader > 60 * 1024 * 1024)) {
          hideAllFileViewerBodies();
          if (fileViewerFallbackMsg) {
            fileViewerFallbackMsg.textContent = tr('viewer.unsupported', { name: fileName });
          }
          fileViewerFallback?.classList.remove('hidden');
          return;
        }
        const blob = await res.blob();
        if (loadSeq !== viewerLoadSeq) return;
        revokeViewerObjectUrl();
        currentViewerObjectUrl = URL.createObjectURL(blob);
        fileViewerVideo.src = currentViewerObjectUrl;
        fileViewerVideo.load();
      } catch {}
    };
    fileViewerVideo.src = fileUrl;
    fileViewerVideo.classList.remove('hidden');
    fileViewerVideo.load();
    return;
  }

  if (/\.(mp3|wav|m4a|ogg|aac|flac)$/i.test(cleaned) && fileViewerAudio) {
    if (fileViewerPre) {
      fileViewerPre.textContent = tr('viewer.loading');
      fileViewerPre.classList.remove('hidden');
    }
    try {
      const res = await fetch(fileUrl);
      if (loadSeq !== viewerLoadSeq) return;
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        if (fileViewerPre) {
          fileViewerPre.textContent = tr('viewer.loadFailed', { status: res.status, msg: err.error || 'Error' });
          fileViewerPre.classList.remove('hidden');
        }
        return;
      }
      const rawBlob = await res.blob();
      if (loadSeq !== viewerLoadSeq) return;
      const mimeType = rawBlob.type && rawBlob.type !== 'application/octet-stream'
        ? rawBlob.type
        : guessAudioMime(cleaned);
      const audioBlob = rawBlob.type === mimeType ? rawBlob : new Blob([rawBlob], { type: mimeType });
      cachedShareFile = new File([audioBlob], fileName, { type: mimeType });
      revokeViewerObjectUrl();
      currentViewerObjectUrl = URL.createObjectURL(audioBlob);
      fileViewerPre?.classList.add('hidden');
      fileViewerAudio.src = currentViewerObjectUrl;
      fileViewerAudio.classList.remove('hidden');
      fileViewerAudio.load();
    } catch (err) {
      if (loadSeq !== viewerLoadSeq) return;
      if (fileViewerPre) {
        fileViewerPre.textContent = tr('viewer.loadFailed', { status: '-', msg: err?.message || 'Network error' });
        fileViewerPre.classList.remove('hidden');
      }
    }
    return;
  }

  if (/\.(pdf|html|htm)$/i.test(cleaned) && fileViewerFrame && fileViewerFrameWrap) {
    configureViewerZoomBar('frame');
    applyViewerFrameLayout();
    fileViewerFrame.src = fileUrl;
    fileViewerFrameWrap.classList.remove('hidden');
    return;
  }

  if (!BINARY_FILE_EXTS.test(cleaned) && fileViewerPre) {
    configureViewerZoomBar('text');
    applyViewerTextLayout();
    fileViewerPre.textContent = tr('viewer.loading');
    fileViewerPre.classList.remove('hidden');
    try {
      const res = await fetch(fileUrl, {
        headers: { Range: `bytes=0-${TEXT_PREVIEW_MAX_BYTES - 1}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        fileViewerPre.textContent = tr('viewer.loadFailed', {
          status: res.status,
          msg: err.error || 'Failed to load file',
        });
        return;
      }
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (looksLikeBinary(bytes)) {
        fileViewerPre.classList.add('hidden');
        if (fileViewerFallbackMsg) {
          fileViewerFallbackMsg.textContent = tr('viewer.unsupported', { name: fileName });
        }
        fileViewerFallback?.classList.remove('hidden');
        return;
      }
      let text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
      if (res.status === 206) {
        const rangeMatch = (res.headers.get('Content-Range') || '').match(/\/(\d+)$/);
        const total = rangeMatch ? Number(rangeMatch[1]) : 0;
        if (total > bytes.length) {
          text += `\n\n... (truncated: showing first 512 KB of ${(total / (1024 * 1024)).toFixed(2)} MB)`;
        }
      }
      fileViewerPre.textContent = text;
    } catch (err) {
      fileViewerPre.textContent = tr('viewer.loadFailed', {
        status: 'ERR',
        msg: err.message || 'Failed to load file',
      });
    }
    return;
  }

  if (fileViewerFallbackMsg) {
    fileViewerFallbackMsg.textContent = tr('viewer.unsupported', { name: fileName });
  }
  fileViewerFallback?.classList.remove('hidden');
}

const SYSTEM_MONO_STACK = 'ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace';

let availableFonts = [];
const loadedFontFaces = new Set();
let fontStatusTimer = null;
let isDownloadingFont = false;

function isValidFontPreset(val) {
  return typeof val === 'string' && (val === 'system' || val.startsWith('dl:'));
}

function isValidFallbackFont(val) {
  return typeof val === 'string' && (val === 'none' || val.startsWith('dl:'));
}

function getDefaultTermPrefs() {
  return {
    theme: 'github-dark',
    fontPreset: 'system',
    fallbackFont: 'none',
    fontSize: window.innerWidth <= 640 ? 11 : 14,
    lineHeight: 1.1,
  };
}

function loadTermPrefs() {
  const def = getDefaultTermPrefs();
  try {
    const raw = JSON.parse(localStorage.getItem('wt_term_prefs') || 'null');
    if (raw && typeof raw === 'object') {
      const themes = window.TERMINAL_THEMES || {};
      return {
        theme: raw.theme && themes[raw.theme] ? raw.theme : def.theme,
        fontPreset: isValidFontPreset(raw.fontPreset) ? raw.fontPreset : def.fontPreset,
        fallbackFont: isValidFallbackFont(raw.fallbackFont) ? raw.fallbackFont : def.fallbackFont,
        fontSize: Math.max(10, Math.min(22, Number(raw.fontSize) || def.fontSize)),
        lineHeight: Math.max(1.0, Math.min(1.5, Number(raw.lineHeight) || def.lineHeight)),
      };
    }
  } catch {}
  return def;
}

let termPrefs = loadTermPrefs();

function saveTermPrefs() {
  try {
    localStorage.setItem('wt_term_prefs', JSON.stringify(termPrefs));
  } catch {}
}

function getDownloadedFontFamily(prefVal) {
  if (typeof prefVal !== 'string' || !prefVal.startsWith('dl:')) return '';
  const id = prefVal.slice(3);
  const font = availableFonts.find((f) => f.id === id && f.downloaded);
  return font ? font.fontFamily : '';
}

function getFontFamily() {
  const primary = getDownloadedFontFamily(termPrefs.fontPreset);
  const fallback = getDownloadedFontFamily(termPrefs.fallbackFont);
  if (primary && fallback && primary !== fallback) {
    return `"${primary}", "${fallback}", ${SYSTEM_MONO_STACK}`;
  }
  if (primary) {
    return `"${primary}", ${SYSTEM_MONO_STACK}`;
  }
  if (fallback) {
    return `ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", "${fallback}", monospace`;
  }
  return SYSTEM_MONO_STACK;
}

async function ensureDownloadedFontLoaded(fontId) {
  if (!fontId || loadedFontFaces.has(fontId)) return true;
  const font = availableFonts.find((f) => f.id === fontId && f.downloaded);
  if (!font || typeof FontFace === 'undefined' || !document.fonts) return false;
  try {
    for (const file of font.files) {
      const face = new FontFace(
        font.fontFamily,
        `url("/api/fonts/${encodeURIComponent(font.id)}/${encodeURIComponent(file.filename)}")`,
        { weight: file.weight, style: 'normal' }
      );
      const loaded = await face.load();
      document.fonts.add(loaded);
    }
    loadedFontFaces.add(fontId);
    await document.fonts.ready;
    return true;
  } catch {
    return false;
  }
}

function getTerminalTheme() {
  const themes = window.TERMINAL_THEMES || {};
  return themes[termPrefs.theme] || themes['github-dark'] || {
    background: '#0d1117',
    foreground: '#f0f6fc',
    cursor: '#2f81f7',
  };
}

function syncUiTheme() {
  window.applyUiTheme?.(getTerminalTheme(), terminalWrap);
}

syncUiTheme();

async function applyTermPrefs() {
  if (typeof termPrefs.fontPreset === 'string' && termPrefs.fontPreset.startsWith('dl:')) {
    await ensureDownloadedFontLoaded(termPrefs.fontPreset.slice(3));
  }
  if (typeof termPrefs.fallbackFont === 'string' && termPrefs.fallbackFont.startsWith('dl:')) {
    await ensureDownloadedFontLoaded(termPrefs.fallbackFont.slice(3));
  }
  const family = getFontFamily();
  const theme = getTerminalTheme();
  syncUiTheme();
  if (document.fonts && document.fonts.load) {
    try {
      await Promise.race([
        document.fonts.load(`${termPrefs.fontSize}px ${family}`),
        new Promise((r) => setTimeout(r, 1500)),
      ]);
    } catch {}
  }
  for (const ctx of sessionViews.values()) {
    ctx.term.options.theme = theme;
    ctx.term.options.fontFamily = family;
    ctx.term.options.fontSize = termPrefs.fontSize;
    ctx.term.options.lineHeight = termPrefs.lineHeight;
    try {
      ctx.term.clearTextureAtlas?.();
    } catch {}
    fitAndResize(ctx);
  }
  requestAnimationFrame(() => fitAndResize());
}

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    for (const ctx of sessionViews.values()) {
      try {
        ctx.term.clearTextureAtlas?.();
      } catch {}
      fitAndResize(ctx);
    }
    requestAnimationFrame(() => fitAndResize());
  });
}

function getActiveCtx() {
  return activeSessionId ? sessionViews.get(activeSessionId) || null : null;
}

function sendWs(payload, ctx = getActiveCtx()) {
  if (!ctx) return false;
  if (ctx.ws && ctx.ws.readyState === WebSocket.OPEN) {
    try {
      if (
        payload &&
        payload.type === 'input' &&
        ctx.id === activeSessionId &&
        document.visibilityState !== 'hidden' &&
        ctx.serverCols > 0 &&
        ctx.serverRows > 0 &&
        (ctx.term.cols !== ctx.serverCols || ctx.term.rows !== ctx.serverRows)
      ) {
        ctx.lastSentCols = ctx.term.cols;
        ctx.lastSentRows = ctx.term.rows;
        ctx.serverCols = ctx.term.cols;
        ctx.serverRows = ctx.term.rows;
        ctx.ws.send(JSON.stringify({ type: 'resize', cols: ctx.term.cols, rows: ctx.term.rows }));
      }
      ctx.ws.send(JSON.stringify(payload));
      return true;
    } catch {}
  }
  if (payload && payload.type === 'input') {
    if (!Array.isArray(ctx.pendingInputs)) ctx.pendingInputs = [];
    if (ctx.pendingInputs.length >= 32) {
      ctx.pendingInputs.shift();
    }
    ctx.pendingInputs.push({ payload, at: Date.now() });
    if (!ctx.ws || ctx.ws.readyState === WebSocket.CLOSED || ctx.ws.readyState === WebSocket.CLOSING) {
      ctx.reconnectDelay = 1000;
      connectSessionWs(ctx);
    }
  }
  return false;
}

function setConnStatus(state, text) {
  connBadge.textContent = text;
  connBadge.className = 'conn-badge' + (state ? ` ${state}` : '');
  reconnectBtn.classList.toggle('hidden', state === 'ok' || !activeSessionId);
}

function updateCtxStatus(ctx, state, text) {
  ctx.connState = state;
  ctx.connText = text;
  if (ctx.id === activeSessionId) {
    setConnStatus(state, text);
  }
}

function focusTermSafe(ctx) {
  if (!ctx) return;
  const buf = ctx.term.buffer.active;
  const savedY = buf.viewportY;
  const wasAtBottom = savedY >= buf.baseY - 2;
  const vp = ctx.el?.querySelector('.xterm-viewport');
  const savedScrollTop = vp ? vp.scrollTop : null;
  try {
    if (ctx.term.textarea) {
      ctx.term.textarea.focus({ preventScroll: true });
    } else {
      ctx.term.focus();
    }
  } catch {
    ctx.term.focus();
  }
  if (terminalContainer && terminalContainer.scrollTop) terminalContainer.scrollTop = 0;
  if (ctx.el && ctx.el.scrollTop) ctx.el.scrollTop = 0;
  if (window.scrollY) window.scrollTo(0, 0);
  if (vp && savedScrollTop !== null && vp.scrollTop !== savedScrollTop) {
    vp.scrollTop = savedScrollTop;
  }
  if (wasAtBottom) {
    if (ctx.term.buffer.active.viewportY !== ctx.term.buffer.active.baseY) {
      ctx.term.scrollToBottom();
    }
  } else if (ctx.term.buffer.active.viewportY !== savedY) {
    ctx.term.scrollToLine(savedY);
  }
}

function fitAndResize(ctx = getActiveCtx(), forceResize = false) {
  if (!ctx || appView.classList.contains('hidden') || ctx.id !== activeSessionId) return;
  try {
    const proposed = ctx.fitAddon.proposeDimensions?.();
    const needsFit =
      !proposed ||
      (proposed.cols > 0 &&
        proposed.rows > 0 &&
        (proposed.cols !== ctx.term.cols || proposed.rows !== ctx.term.rows));

    if (needsFit) {
      const buf = ctx.term.buffer.active;
      const atBottom = buf.viewportY >= buf.baseY - 2;
      const distFromBottom = Math.max(0, buf.baseY - buf.viewportY);
      ctx.fitAddon.fit();
      if (atBottom) {
        ctx.term.scrollToBottom();
      } else {
        const nextBuf = ctx.term.buffer.active;
        ctx.term.scrollToLine(Math.max(0, nextBuf.baseY - distFromBottom));
      }
    }
    updateScrollbar(ctx);
    const serverMismatch =
      ctx.serverCols > 0 &&
      ctx.serverRows > 0 &&
      (ctx.term.cols !== ctx.serverCols || ctx.term.rows !== ctx.serverRows);
    if (
      document.visibilityState !== 'hidden' &&
      ctx.ws &&
      ctx.ws.readyState === WebSocket.OPEN &&
      (forceResize ||
        serverMismatch ||
        ctx.term.cols !== ctx.lastSentCols ||
        ctx.term.rows !== ctx.lastSentRows)
    ) {
      ctx.lastSentCols = ctx.term.cols;
      ctx.lastSentRows = ctx.term.rows;
      ctx.serverCols = ctx.term.cols;
      ctx.serverRows = ctx.term.rows;
      sendWs({ type: 'resize', cols: ctx.term.cols, rows: ctx.term.rows }, ctx);
    }
  } catch {}
}

function scheduleFitAndResize() {
  if (resizeDebounceTimer) clearTimeout(resizeDebounceTimer);
  resizeDebounceTimer = setTimeout(() => fitAndResize(), 150);
}

const resizeObserver = new ResizeObserver(() => {
  scheduleFitAndResize();
});
resizeObserver.observe(terminalContainer);

let lastViewportHeight = window.visualViewport?.height || window.innerHeight;
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', () => {
    const curHeight = window.visualViewport.height;
    const keyboardOpened = curHeight < lastViewportHeight - 80;
    lastViewportHeight = curHeight;
    const ctx = getActiveCtx();
    const buf = ctx?.term.buffer.active;
    const wasAtBottom = Boolean(buf && buf.viewportY >= buf.baseY - 2);
    scheduleFitAndResize();
    if (keyboardOpened && wasAtBottom && ctx) {
      const scrollActiveToBottom = () => {
        if (ctx === getActiveCtx()) ctx.term.scrollToBottom();
      };
      setTimeout(scrollActiveToBottom, 180);
      setTimeout(scrollActiveToBottom, 350);
    }
  });
}
window.addEventListener('resize', scheduleFitAndResize);

// Capture-phase IME interceptor on terminalContainer (runs before xterm's capture listeners)
const stopBubble = (e) => {
  e.stopPropagation();
  e.stopImmediatePropagation();
};

let compositionWatchdog = null;

function resetComposition() {
  isComposing = false;
  if (compositionWatchdog) {
    clearTimeout(compositionWatchdog);
    compositionWatchdog = null;
  }
  if (imePreview) {
    imePreview.classList.add('hidden');
    imePreview.textContent = '';
  }
}

function armCompositionWatchdog() {
  if (compositionWatchdog) clearTimeout(compositionWatchdog);
  compositionWatchdog = setTimeout(() => {
    resetComposition();
  }, 8000);
}

terminalContainer.addEventListener(
  'compositionstart',
  (e) => {
    const ctx = getActiveCtx();
    if (!ctx || e.target !== ctx.term.textarea) return;
    isComposing = true;
    armCompositionWatchdog();
    stopBubble(e);
  },
  true
);

terminalContainer.addEventListener(
  'compositionupdate',
  (e) => {
    const ctx = getActiveCtx();
    if (!ctx || e.target !== ctx.term.textarea) return;
    armCompositionWatchdog();
    stopBubble(e);
    if (imePreview) {
      const text = (e.data || '').normalize('NFC');
      if (text) {
        imePreview.textContent = text;
        imePreview.classList.remove('hidden');
      } else {
        imePreview.classList.add('hidden');
      }
    }
  },
  true
);

terminalContainer.addEventListener(
  'compositionend',
  (e) => {
    const ctx = getActiveCtx();
    if (!ctx || e.target !== ctx.term.textarea) return;
    resetComposition();
    stopBubble(e);
    const committed = (e.data || ctx.term.textarea.value || '').normalize('NFC');
    if (committed) {
      handleTerminalInput(ctx, committed);
      lastCommittedText = committed;
      lastCommittedAt = Date.now();
    }
    ctx.term.textarea.value = '';
  },
  true
);

terminalContainer.addEventListener(
  'compositioncancel',
  (e) => {
    const ctx = getActiveCtx();
    if (!ctx || e.target !== ctx.term.textarea) return;
    resetComposition();
  },
  true
);

const guardInput = (e) => {
  const ctx = getActiveCtx();
  if (!ctx || e.target !== ctx.term.textarea) return;
  if (e.inputType === 'insertFromPaste') {
    resetComposition();
    return;
  }
  if (isComposing && !e.isComposing && e.inputType !== 'insertCompositionText') {
    resetComposition();
  }
  if (isComposing || e.isComposing || e.inputType === 'insertCompositionText') {
    stopBubble(e);
    return;
  }
  if (
    e.inputType === 'insertFromComposition' ||
    (Date.now() - lastCommittedAt < 50 && e.data && e.data.normalize('NFC') === lastCommittedText)
  ) {
    stopBubble(e);
    ctx.term.textarea.value = '';
  }
};

terminalContainer.addEventListener('beforeinput', guardInput, true);
terminalContainer.addEventListener('input', guardInput, true);

const guardKey = (e) => {
  const ctx = getActiveCtx();
  if (!ctx || e.target !== ctx.term.textarea) return;
  if (e.metaKey || e.ctrlKey) {
    resetComposition();
    return;
  }
  if (isComposing && !e.isComposing && e.keyCode !== 229) {
    resetComposition();
  }
  if (isComposing || e.isComposing || e.keyCode === 229) {
    stopBubble(e);
    return;
  }
};

terminalContainer.addEventListener('keydown', guardKey, true);
terminalContainer.addEventListener('keypress', guardKey, true);
terminalContainer.addEventListener(
  'focusin',
  (e) => {
    const ctx = getActiveCtx();
    if (!ctx || e.target !== ctx.term.textarea) return;
    if (terminalContainer.scrollTop) terminalContainer.scrollTop = 0;
    if (ctx.el.scrollTop) ctx.el.scrollTop = 0;
    if (window.scrollY) window.scrollTo(0, 0);
    requestAnimationFrame(() => {
      if (ctx !== getActiveCtx() || typeof ctx.lastViewportY !== 'number') return;
      const buf = ctx.term.buffer.active;
      if (buf.viewportY !== ctx.lastViewportY) {
        if (ctx.lastAtBottom) {
          ctx.term.scrollToBottom();
        } else {
          ctx.term.scrollToLine(ctx.lastViewportY);
        }
        updateScrollbar(ctx);
      }
    });
  },
  true
);

terminalContainer.addEventListener(
  'focusout',
  (e) => {
    const ctx = getActiveCtx();
    if (ctx && e.target === ctx.term.textarea) {
      resetComposition();
      flushHangul(ctx);
    }
  },
  true
);

function clearWsHealthTimers(ctx) {
  if (!ctx) return;
  if (ctx.pingTimer) {
    clearInterval(ctx.pingTimer);
    ctx.pingTimer = null;
  }
  if (ctx.pongTimer) {
    clearTimeout(ctx.pongTimer);
    ctx.pongTimer = null;
  }
}

function forceReconnectWs(ctx) {
  if (!ctx || !sessionViews.has(ctx.id)) return;
  clearWsHealthTimers(ctx);
  if (ctx.ws) {
    ctx.ws.onopen = null;
    ctx.ws.onmessage = null;
    ctx.ws.onclose = null;
    try { ctx.ws.close(); } catch {}
    ctx.ws = null;
  }
  ctx.reconnectDelay = 1000;
  connectSessionWs(ctx);
}

function probeSessionWs(ctx, timeoutMs = 6000) {
  if (!ctx || !ctx.ws || ctx.ws.readyState !== WebSocket.OPEN) return;
  if (ctx.pongTimer) return;
  try {
    ctx.ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
  } catch {
    forceReconnectWs(ctx);
    return;
  }
  ctx.pongTimer = setTimeout(() => {
    ctx.pongTimer = null;
    forceReconnectWs(ctx);
  }, timeoutMs);
}

function connectSessionWs(ctx) {
  if (ctx.reconnectTimer) {
    clearTimeout(ctx.reconnectTimer);
    ctx.reconnectTimer = null;
  }
  if (ctx.idleTimer) {
    clearTimeout(ctx.idleTimer);
    ctx.idleTimer = null;
  }
  clearWsHealthTimers(ctx);
  ctx.isBusy = false;
  if (ctx.ws) {
    ctx.ws.onopen = null;
    ctx.ws.onmessage = null;
    ctx.ws.onclose = null;
    ctx.ws.close();
    ctx.ws = null;
  }

  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  updateCtxStatus(ctx, '', 'Connecting...');
  const sizeQuery =
    ctx.id === activeSessionId &&
    document.visibilityState !== 'hidden' &&
    ctx.term.cols >= 20 &&
    ctx.term.rows >= 10
      ? `&cols=${ctx.term.cols}&rows=${ctx.term.rows}`
      : '';
  const ws = new WebSocket(`${proto}//${location.host}/ws?sessionId=${encodeURIComponent(ctx.id)}&since=${ctx.lastSeq || 0}${sizeQuery}`);
  ctx.ws = ws;

  ws.onopen = () => {
    if (ctx.ws !== ws) return;
    ctx.reconnectDelay = 1000;
    ctx.lastSentCols = 0;
    ctx.lastSentRows = 0;
    updateCtxStatus(ctx, 'ok', 'Connected');
    fitAndResize(ctx);
    ctx.pingTimer = setInterval(() => probeSessionWs(ctx, 6000), 20000);
    if (Array.isArray(ctx.pendingInputs) && ctx.pendingInputs.length > 0) {
      const now = Date.now();
      const queued = ctx.pendingInputs.splice(0, ctx.pendingInputs.length);
      for (const item of queued) {
        if (now - item.at <= 5000 && ws.readyState === WebSocket.OPEN) {
          try {
            ws.send(JSON.stringify(item.payload));
          } catch {}
        }
      }
    }
  };

  const MAX_CLIENT_REPLAY_CHARS = 32 * 1024;
  function trimReplayData(data) {
    if (!data || data.length <= MAX_CLIENT_REPLAY_CHARS) return data || '';
    let tail = data.slice(data.length - MAX_CLIENT_REPLAY_CHARS);
    const nlIdx = tail.indexOf('\n');
    if (nlIdx >= 0 && nlIdx < 4096) {
      tail = tail.slice(nlIdx + 1);
    } else {
      const escIdx = tail.indexOf('\x1b[');
      if (escIdx > 0 && escIdx < 1024) {
        tail = tail.slice(escIdx);
      }
    }
    return '\x1b[0m' + tail;
  }

  ws.onmessage = (event) => {
    if (ctx.ws !== ws) return;
    if (ctx.pongTimer) {
      clearTimeout(ctx.pongTimer);
      ctx.pongTimer = null;
    }
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch {
      return;
    }
    if (msg.type === 'pong') return;
    if (msg.type === 'replay') {
      if (typeof msg.seq === 'number') ctx.lastSeq = msg.seq;
      ctx.term.reset();
      const replayData = trimReplayData(msg.data);
      const modeSuffix =
        typeof msg.bracketedPaste === 'boolean'
          ? msg.bracketedPaste
            ? '\x1b[?2004h'
            : '\x1b[?2004l'
          : '';
      ctx.term.write(replayData + modeSuffix, () => ctx.term.scrollToBottom());
    } else if (msg.type === 'output') {
      if (typeof msg.seq === 'number') ctx.lastSeq = msg.seq;
      if (msg.data) markSessionOutput(ctx);
      ctx.term.write(msg.data);
    } else if (msg.type === 'resized') {
      if (typeof msg.cols === 'number' && typeof msg.rows === 'number') {
        ctx.serverCols = msg.cols;
        ctx.serverRows = msg.rows;
      }
      return;
    } else if (msg.type === 'status') {
      if (typeof msg.cols === 'number' && typeof msg.rows === 'number') {
        ctx.serverCols = msg.cols;
        ctx.serverRows = msg.rows;
      }
      if (msg.status === 'exited') {
        sessions = sessions.filter((s) => s.id !== ctx.id);
        disposeSessionView(ctx.id);
        if (activeSessionId === ctx.id) {
          if (sessions.length > 0) {
            attachSession(sessions[0].id);
          } else {
            activeSessionId = null;
            emptyState.classList.remove('hidden');
            setConnStatus('', 'No Session');
            renderTabs();
          }
        } else {
          renderTabs();
        }
        return;
      }
      const target = sessions.find((s) => s.id === ctx.id);
      if (target) {
        target.status = msg.status;
        renderTabs();
      }
    }
  };

  ws.onclose = () => {
    if (ctx.ws !== ws) return;
    clearWsHealthTimers(ctx);
    if (!sessionViews.has(ctx.id)) return;
    updateCtxStatus(ctx, 'err', 'Disconnected');
    ctx.reconnectTimer = setTimeout(async () => {
      try {
        const data = await api('/api/sessions');
        const stillExists = (data.sessions || []).some((s) => s.id === ctx.id);
        if (!stillExists) {
          loadSessions();
          return;
        }
      } catch {}
      ctx.reconnectDelay = Math.min(ctx.reconnectDelay * 2, 10000);
      connectSessionWs(ctx);
    }, ctx.reconnectDelay);
  };
}

function createSessionView(id) {
  const el = document.createElement('div');
  el.className = 'session-pane pane-inactive';
  terminalContainer.appendChild(el);

  const term = new window.Terminal({
    allowProposedApi: true,
    rescaleOverlappingGlyphs: true,
    cursorBlink: true,
    fontSize: termPrefs.fontSize,
    lineHeight: termPrefs.lineHeight,
    fontFamily: getFontFamily(),
    linkHandler: {
      activate(_event, uri) {
        if (uri.startsWith('file://')) {
          openLocalFile(uri, id);
        } else if (uri.startsWith('http://') || uri.startsWith('https://')) {
          window.open(uri, '_blank', 'noopener,noreferrer');
        }
      },
    },
    theme: getTerminalTheme(),
    scrollback: 5000,
  });

  const fitAddon = new window.FitAddon.FitAddon();
  term.loadAddon(fitAddon);
  if (window.Unicode11Addon && window.Unicode11Addon.Unicode11Addon) {
    const unicode11Addon = new window.Unicode11Addon.Unicode11Addon();
    term.loadAddon(unicode11Addon);
    term.unicode.activeVersion = '11';
  }
  term.open(el);

  if (window.WebglAddon && window.WebglAddon.WebglAddon) {
    try {
      const webglAddon = new window.WebglAddon.WebglAddon();
      webglAddon.onContextLoss(() => {
        webglAddon.dispose();
      });
      term.loadAddon(webglAddon);
    } catch {}
  }

  if (window.ImageAddon && window.ImageAddon.ImageAddon) {
    try {
      const imageAddon = new window.ImageAddon.ImageAddon({
        sixelSupport: true,
        iipSupport: true,
        enableSizeReports: true,
      });
      term.loadAddon(imageAddon);
    } catch {}
  }

  if (term.textarea) {
    term.textarea.setAttribute('autocapitalize', 'off');
    term.textarea.setAttribute('autocorrect', 'off');
    term.textarea.setAttribute('autocomplete', 'off');
    term.textarea.setAttribute('spellcheck', 'false');
  }

  const ctx = {
    id,
    el,
    term,
    fitAddon,
    ws: null,
    reconnectTimer: null,
    reconnectDelay: 1000,
    pingTimer: null,
    pongTimer: null,
    pendingInputs: [],
    lastSentCols: 0,
    lastSentRows: 0,
    serverCols: 0,
    serverRows: 0,
    connState: '',
    connText: 'Connecting...',
    hangul: new HangulCombiner(),
    isBusy: false,
    hasUnread: false,
    hadBackgroundOutput: false,
    leftAt: 0,
    lastViewportY: null,
    lastAtBottom: true,
  };

  term.onData((data) => {
    if (isComposing) return;
    handleTerminalInput(ctx, data);
  });

  term.attachCustomKeyEventHandler((e) => {
    if (e.key === 'Enter' && e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
      if (e.type === 'keydown') {
        e.preventDefault();
        sendWs({ type: 'input', data: '\x1b\r' }, ctx);
      }
      return false;
    }
    if ((e.key === 'Escape' && !e.ctrlKey && !e.altKey && !e.metaKey) || (e.metaKey && e.key === '.')) {
      if (e.type === 'keydown') {
        e.preventDefault();
        flushHangul(ctx);
        sendWs({ type: 'input', data: '\x1b' }, ctx);
      }
      return false;
    }
    return true;
  });

  const syncScrollState = () => {
    const buf = ctx.term.buffer.active;
    ctx.lastViewportY = buf.viewportY;
    ctx.lastAtBottom = buf.viewportY >= buf.baseY - 2;
    if (ctx.id === activeSessionId) updateScrollbar(ctx);
  };

  term.onScroll(syncScrollState);
  term.onWriteParsed(syncScrollState);

  term.registerLinkProvider({
    provideLinks(bufferLineNumber, callback) {
      const buf = ctx.term.buffer.active;
      if (!buf.getLine(bufferLineNumber - 1)) return callback(undefined);
      const { text, charCoords } = extractWrappedBlock(buf, bufferLineNumber);
      const matches = findFilePathsInText(text);
      const links = [];
      for (const item of matches) {
        const startCoord = charCoords[item.start];
        const endCoord = charCoords[item.end - 1];
        if (!startCoord || !endCoord) continue;
        if (startCoord.y > bufferLineNumber || endCoord.y < bufferLineNumber) continue;
        links.push({
          range: {
            start: { x: startCoord.x, y: startCoord.y },
            end: { x: endCoord.endX + 1, y: endCoord.y },
          },
          text: item.raw,
          activate() {
            openLocalFile(item.raw, ctx.id);
          },
        });
      }
      callback(links.length > 0 ? links : undefined);
    },
  });

  sessionViews.set(id, ctx);
  return ctx;
}

function disposeSessionView(id) {
  dismissSessionToast(id);
  const ctx = sessionViews.get(id);
  if (!ctx) return;
  sessionViews.delete(id);
  if (ctx.reconnectTimer) {
    clearTimeout(ctx.reconnectTimer);
    ctx.reconnectTimer = null;
  }
  if (ctx.idleTimer) {
    clearTimeout(ctx.idleTimer);
    ctx.idleTimer = null;
  }
  clearWsHealthTimers(ctx);
  ctx.isBusy = false;
  if (ctx.ws) {
    ctx.ws.onopen = null;
    ctx.ws.onmessage = null;
    ctx.ws.onclose = null;
    ctx.ws.close();
    ctx.ws = null;
  }
  try {
    ctx.term.dispose();
  } catch {}
  ctx.el.remove();
}

function disposeAllSessionViews() {
  for (const id of Array.from(sessionViews.keys())) {
    disposeSessionView(id);
  }
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw Object.assign(new Error(data.error || '요청 실패'), { status: res.status });
  }
  return data;
}

function showLogin() {
  activeSessionId = null;
  disposeAllSessionViews();
  appView.classList.add('hidden');
  loginView.classList.remove('hidden');
  passwordInput.focus();
}

function showApp() {
  loginView.classList.add('hidden');
  appView.classList.remove('hidden');
  fetchAvailableFonts().then(() => applyTermPrefs());
  loadSessions();
}

async function checkAuth() {
  try {
    const data = await api('/api/auth/status');
    if (data.authenticated) {
      showApp();
    } else {
      showLogin();
    }
  } catch {
    showLogin();
  }
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.classList.add('hidden');
  try {
    await api('/api/login', {
      method: 'POST',
      body: JSON.stringify({ password: passwordInput.value }),
    });
    passwordInput.value = '';
    const next = new URLSearchParams(location.search).get('next');
    if (next && next.startsWith('/') && !next.startsWith('//')) {
      location.href = next;
      return;
    }
    showApp();
  } catch (err) {
    loginError.textContent = err.message;
    loginError.classList.remove('hidden');
  }
});

logoutBtn.addEventListener('click', async () => {
  await api('/api/logout', { method: 'POST' }).catch(() => {});
  showLogin();
});

async function loadSessions() {
  try {
    const data = await api('/api/sessions');
    sessions = data.sessions || [];
    const validIds = new Set(sessions.map((s) => s.id));
    for (const id of Array.from(sessionViews.keys())) {
      if (!validIds.has(id)) disposeSessionView(id);
    }
    renderTabs();
    if (sessions.length === 0) {
      activeSessionId = null;
      emptyState.classList.remove('hidden');
      setConnStatus('', 'No Session');
    } else {
      emptyState.classList.add('hidden');
      const exists = sessions.some((s) => s.id === activeSessionId);
      if (!exists) {
        attachSession(sessions[0].id);
      }
    }
  } catch (err) {
    if (err.status === 401) showLogin();
  }
}

function syncSessionDotUI(id, busy, unread) {
  const showUnread = !busy && Boolean(unread);
  sessionTabs?.querySelectorAll(`.tab-item[data-session-id="${id}"] .tab-dot`).forEach((el) => {
    el.classList.toggle('busy', Boolean(busy));
    el.classList.toggle('unread', showUnread);
  });
  sessionDots?.querySelectorAll(`.session-dot[data-session-id="${id}"]`).forEach((el) => {
    el.classList.toggle('busy', Boolean(busy));
    el.classList.toggle('unread', showUnread);
  });
  tabListDropdown?.querySelectorAll(`.tab-list-item[data-session-id="${id}"] .tab-dot`).forEach((el) => {
    el.classList.toggle('busy', Boolean(busy));
    el.classList.toggle('unread', showUnread);
  });
}

function updateSessionToastOffset() {
  if (!sessionToastStack) return;
  const helperH =
    helperBar && !helperBar.classList.contains('hidden')
      ? helperBar.offsetHeight || 52
      : 0;
  sessionToastStack.style.bottom = `${helperH + 96}px`;
}

function dismissSessionToast(id) {
  const entry = sessionToasts.get(id);
  if (!entry) return;
  sessionToasts.delete(id);
  if (entry.timer) clearTimeout(entry.timer);
  entry.el.classList.add('hiding');
  setTimeout(() => {
    entry.el.remove();
  }, 200);
}

function showSessionReadyToast(id) {
  if (!sessionToastStack || id === activeSessionId) return;
  const session = sessions.find((s) => s.id === id);
  if (!session) return;

  const existing = sessionToasts.get(id);
  if (existing) {
    if (existing.timer) clearTimeout(existing.timer);
    existing.el.remove();
    sessionToasts.delete(id);
  }

  while (sessionToasts.size >= 3) {
    const oldestKey = sessionToasts.keys().next().value;
    if (!oldestKey) break;
    dismissSessionToast(oldestKey);
  }

  const toast = document.createElement('button');
  toast.type = 'button';
  toast.className = 'session-toast';

  const dot = document.createElement('span');
  dot.className = 'session-toast-dot';

  const text = document.createElement('span');
  text.className = 'session-toast-text';
  text.textContent = tr('session.readyToast', { title: session.title });

  toast.append(dot, text);
  toast.addEventListener('click', () => {
    dismissSessionToast(id);
    attachSession(id);
  });

  updateSessionToastOffset();
  sessionToastStack.appendChild(toast);
  const timer = setTimeout(() => dismissSessionToast(id), 10000);
  sessionToasts.set(id, { el: toast, timer });
}

function markSessionOutput(ctx) {
  if (!ctx) return;
  if (ctx.id !== activeSessionId) {
    if (Date.now() - (ctx.leftAt || 0) <= 400 && !ctx.hadBackgroundOutput) {
      return;
    }
    ctx.hadBackgroundOutput = true;
    ctx.hasUnread = false;
  }
  if (!ctx.isBusy) {
    ctx.isBusy = true;
    syncSessionDotUI(ctx.id, true, false);
  }
  if (ctx.idleTimer) clearTimeout(ctx.idleTimer);
  ctx.idleTimer = setTimeout(() => {
    ctx.idleTimer = null;
    ctx.isBusy = false;
    if (ctx.id !== activeSessionId && ctx.hadBackgroundOutput) {
      ctx.hasUnread = true;
      showSessionReadyToast(ctx.id);
    }
    syncSessionDotUI(ctx.id, false, ctx.hasUnread);
  }, 2500);
}

let tabDrag = null;
let suppressTabClickUntil = 0;
let pendingRenderTabsAfterDrag = false;

sessionTabs?.addEventListener('contextmenu', (e) => {
  if (e.target.closest('.tab-item')) {
    e.preventDefault();
  }
});

function syncSessionOrderFromDom() {
  if (!sessionTabs) return;
  const domIds = Array.from(sessionTabs.querySelectorAll('.tab-item'))
    .map((el) => el.dataset.sessionId)
    .filter(Boolean);
  if (domIds.length === 0) return;
  const byId = new Map(sessions.map((s) => [s.id, s]));
  const next = [];
  for (const id of domIds) {
    if (byId.has(id)) {
      next.push(byId.get(id));
      byId.delete(id);
    }
  }
  for (const s of byId.values()) {
    next.push(s);
  }
  sessions = next;
  if (sessionDots) {
    const dotMap = new Map(
      Array.from(sessionDots.querySelectorAll('.session-dot')).map((el) => [el.dataset.sessionId, el])
    );
    for (const s of sessions) {
      const dotEl = dotMap.get(s.id);
      if (dotEl) sessionDots.appendChild(dotEl);
    }
  }
  renderTabListDropdown();
}

function updateTabDragPosition() {
  if (!tabDrag || !tabDrag.active || !sessionTabs) return;
  const { tab } = tabDrag;
  const tabsRect = sessionTabs.getBoundingClientRect();
  const pointerX = Math.max(tabsRect.left, Math.min(tabsRect.right, tabDrag.lastClientX));

  let swapped = true;
  while (swapped) {
    swapped = false;
    const prev = tab.previousElementSibling;
    if (prev && prev.classList.contains('tab-item')) {
      const prevRect = prev.getBoundingClientRect();
      if (pointerX < prevRect.left + prevRect.width / 2) {
        const oldLeft = tab.offsetLeft;
        sessionTabs.insertBefore(tab, prev);
        const newLeft = tab.offsetLeft;
        tabDrag.originClientX += newLeft - oldLeft;
        swapped = true;
        continue;
      }
    }
    const next = tab.nextElementSibling;
    if (next && next.classList.contains('tab-item')) {
      const nextRect = next.getBoundingClientRect();
      if (pointerX > nextRect.left + nextRect.width / 2) {
        const oldLeft = tab.offsetLeft;
        sessionTabs.insertBefore(tab, next.nextSibling);
        const newLeft = tab.offsetLeft;
        tabDrag.originClientX += newLeft - oldLeft;
        swapped = true;
      }
    }
  }

  syncSessionOrderFromDom();

  const rawDx = tabDrag.lastClientX - tabDrag.originClientX;
  const minDx = -tab.offsetLeft;
  const maxDx = Math.max(0, sessionTabs.scrollWidth - (tab.offsetLeft + tab.offsetWidth));
  const clampedDx = Math.max(minDx, Math.min(maxDx, rawDx));
  tab.style.transform = `translateX(${clampedDx}px)`;
}

function stepTabAutoScroll() {
  if (!tabDrag || !tabDrag.active || !sessionTabs) return;
  const rect = sessionTabs.getBoundingClientRect();
  const EDGE_ZONE = 36;
  const MAX_SPEED = 9;
  let speed = 0;
  if (tabDrag.lastClientX < rect.left + EDGE_ZONE) {
    const ratio = Math.min(1, (rect.left + EDGE_ZONE - tabDrag.lastClientX) / EDGE_ZONE);
    speed = -Math.ceil(ratio * MAX_SPEED);
  } else if (tabDrag.lastClientX > rect.right - EDGE_ZONE) {
    const ratio = Math.min(1, (tabDrag.lastClientX - (rect.right - EDGE_ZONE)) / EDGE_ZONE);
    speed = Math.ceil(ratio * MAX_SPEED);
  }

  if (speed !== 0) {
    const prevScroll = sessionTabs.scrollLeft;
    sessionTabs.scrollLeft += speed;
    const actualDelta = sessionTabs.scrollLeft - prevScroll;
    if (actualDelta !== 0) {
      tabDrag.originClientX -= actualDelta;
      updateTabDragPosition();
    }
  }
  tabDrag.rafId = requestAnimationFrame(stepTabAutoScroll);
}

function startTabPress(e, tab) {
  if (e.target.closest('.tab-close')) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (sessions.length < 2) return;
  if (tabDrag) endTabDrag(true);

  const delay = e.pointerType === 'mouse' ? 200 : 350;
  const state = {
    tab,
    pointerId: e.pointerId,
    startClientX: e.clientX,
    startClientY: e.clientY,
    lastClientX: e.clientX,
    originClientX: e.clientX,
    initialOrder: sessions.map((s) => s.id),
    active: false,
    timer: null,
    rafId: null,
    onMove: null,
    onTouchMove: null,
    onEnd: null,
  };
  tabDrag = state;

  state.onTouchMove = (te) => {
    if (state.active) {
      te.preventDefault();
    }
  };

  state.onMove = (me) => {
    if (me.pointerId !== state.pointerId) return;
    state.lastClientX = me.clientX;
    if (!state.active) {
      if (Math.hypot(me.clientX - state.startClientX, me.clientY - state.startClientY) > 8) {
        endTabDrag(true);
      }
      return;
    }
    me.preventDefault();
    updateTabDragPosition();
  };

  state.onEnd = (ue) => {
    if (ue.pointerId !== state.pointerId) return;
    endTabDrag(false);
  };

  state.timer = setTimeout(() => {
    state.timer = null;
    if (tabDrag !== state) return;
    state.active = true;
    state.originClientX = state.lastClientX;
    state.initialOrder = sessions.map((s) => s.id);
    sessionTabs?.classList.add('reordering');
    tab.classList.add('dragging');
    try {
      navigator.vibrate?.(15);
    } catch {}
    try {
      tab.setPointerCapture?.(state.pointerId);
    } catch {}
    state.rafId = requestAnimationFrame(stepTabAutoScroll);
  }, delay);

  window.addEventListener('pointermove', state.onMove);
  window.addEventListener('touchmove', state.onTouchMove, { passive: false });
  window.addEventListener('pointerup', state.onEnd);
  window.addEventListener('pointercancel', state.onEnd);
}

function endTabDrag(cancelled = false) {
  const state = tabDrag;
  if (!state) return;
  tabDrag = null;
  if (state.timer) clearTimeout(state.timer);
  if (state.rafId) cancelAnimationFrame(state.rafId);
  if (state.onMove) window.removeEventListener('pointermove', state.onMove);
  if (state.onTouchMove) window.removeEventListener('touchmove', state.onTouchMove);
  if (state.onEnd) {
    window.removeEventListener('pointerup', state.onEnd);
    window.removeEventListener('pointercancel', state.onEnd);
  }
  sessionTabs?.classList.remove('reordering');
  state.tab.classList.remove('dragging');
  state.tab.style.transform = '';
  try {
    if (state.tab.hasPointerCapture?.(state.pointerId)) {
      state.tab.releasePointerCapture(state.pointerId);
    }
  } catch {}

  if (state.active) {
    suppressTabClickUntil = Date.now() + 250;
    const nextOrder = sessions.map((s) => s.id);
    const changed =
      !cancelled &&
      (nextOrder.length !== state.initialOrder.length ||
        nextOrder.some((id, idx) => id !== state.initialOrder[idx]));
    if (changed) {
      api('/api/sessions/reorder', {
        method: 'PUT',
        body: JSON.stringify({ ids: nextOrder }),
      }).catch(() => loadSessions());
    }
  }

  if (pendingRenderTabsAfterDrag) {
    pendingRenderTabsAfterDrag = false;
    renderTabs();
  }
}

function closeTabListDropdown() {
  if (!tabListDropdown || tabListDropdown.classList.contains('hidden')) return;
  tabListDropdown.classList.add('hidden');
  tabListBtn?.classList.remove('active');
  tabListBtn?.setAttribute('aria-expanded', 'false');
}

let isReorderingSessions = false;

async function moveSessionTab(index, delta) {
  const target = index + delta;
  if (isReorderingSessions || target < 0 || target >= sessions.length) return;
  [sessions[index], sessions[target]] = [sessions[target], sessions[index]];
  renderTabs();
  isReorderingSessions = true;
  try {
    await api('/api/sessions/reorder', {
      method: 'PUT',
      body: JSON.stringify({ ids: sessions.map((s) => s.id) }),
    });
  } catch {
    loadSessions();
  } finally {
    isReorderingSessions = false;
  }
}

function renderTabListDropdown() {
  if (tabListCount) {
    tabListCount.textContent = String(sessions.length);
  }
  if (tabListBtn) {
    tabListBtn.classList.toggle('hidden', sessions.length === 0);
  }
  if (!tabListDropdown) return;
  if (sessions.length === 0) {
    closeTabListDropdown();
    tabListDropdown.innerHTML = '';
    return;
  }
  tabListDropdown.innerHTML = '';
  for (let idx = 0; idx < sessions.length; idx++) {
    const s = sessions[idx];
    const view = sessionViews.get(s.id);
    const busy = Boolean(view?.isBusy);
    const unread = !busy && Boolean(view?.hasUnread);

    const item = document.createElement('div');
    item.className = 'tab-list-item' + (s.id === activeSessionId ? ' active' : '');
    item.dataset.sessionId = s.id;
    item.setAttribute('role', 'menuitem');
    item.tabIndex = 0;

    const dot = document.createElement('span');
    dot.className = 'tab-dot' + (s.status === 'running' ? ' running' : '') + (busy ? ' busy' : unread ? ' unread' : '');

    const title = document.createElement('span');
    title.className = 'tab-list-item-title';
    title.textContent = s.title;

    const actions = document.createElement('div');
    actions.className = 'tab-list-item-actions';

    if (sessions.length > 1) {
      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'tab-list-item-move';
      upBtn.textContent = '↑';
      upBtn.title = 'Move up';
      upBtn.setAttribute('aria-label', `Move ${s.title} up`);
      upBtn.disabled = idx === 0;
      upBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        moveSessionTab(idx, -1);
      });

      const downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.className = 'tab-list-item-move';
      downBtn.textContent = '↓';
      downBtn.title = 'Move down';
      downBtn.setAttribute('aria-label', `Move ${s.title} down`);
      downBtn.disabled = idx === sessions.length - 1;
      downBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        moveSessionTab(idx, 1);
      });

      actions.append(upBtn, downBtn);
    }

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'tab-list-item-close';
    close.textContent = '×';
    close.setAttribute('aria-label', `Close ${s.title}`);
    close.addEventListener('click', async (e) => {
      e.stopPropagation();
      await api(`/api/sessions/${s.id}`, { method: 'DELETE' }).catch(() => {});
      disposeSessionView(s.id);
      if (activeSessionId === s.id) {
        activeSessionId = null;
      }
      loadSessions();
    });

    actions.appendChild(close);
    item.append(dot, title, actions);
    const activateFromList = () => {
      closeTabListDropdown();
      attachSession(s.id);
    };
    item.addEventListener('click', activateFromList);
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activateFromList();
      }
    });
    tabListDropdown.appendChild(item);
  }
}

function renderTabs() {
  if (tabDrag?.active) {
    pendingRenderTabsAfterDrag = true;
    return;
  }
  sessionTabs.innerHTML = '';
  if (sessionDots) {
    sessionDots.innerHTML = '';
    sessionDots.classList.toggle('hidden', sessions.length === 0);
    for (const s of sessions) {
      const view = sessionViews.get(s.id);
      const busy = Boolean(view?.isBusy);
      const unread = !busy && Boolean(view?.hasUnread);
      const d = document.createElement('span');
      d.className = 'session-dot' + (s.id === activeSessionId ? ' active' : '') + (busy ? ' busy' : unread ? ' unread' : '');
      d.dataset.sessionId = s.id;
      d.title = s.title;
      d.addEventListener('click', () => attachSession(s.id));
      sessionDots.appendChild(d);
    }
  }
  for (const s of sessions) {
    const view = sessionViews.get(s.id);
    const busy = Boolean(view?.isBusy);
    const unread = !busy && Boolean(view?.hasUnread);
    const tab = document.createElement('div');
    tab.className = 'tab-item' + (s.id === activeSessionId ? ' active' : '');
    tab.dataset.sessionId = s.id;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', String(s.id === activeSessionId));
    tab.tabIndex = s.id === activeSessionId ? 0 : -1;

    const dot = document.createElement('span');
    dot.className = 'tab-dot' + (s.status === 'running' ? ' running' : '') + (busy ? ' busy' : unread ? ' unread' : '');

    const label = document.createElement('span');
    label.textContent = s.title;

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'tab-close';
    close.textContent = '×';
    close.title = '세션 종료';
    close.setAttribute('aria-label', `Close ${s.title}`);
    close.addEventListener('click', async (e) => {
      e.stopPropagation();
      await api(`/api/sessions/${s.id}`, { method: 'DELETE' }).catch(() => {});
      disposeSessionView(s.id);
      if (activeSessionId === s.id) {
        activeSessionId = null;
      }
      loadSessions();
    });

    tab.append(dot, label, close);
    tab.addEventListener('pointerdown', (e) => startTabPress(e, tab));
    tab.addEventListener('click', () => {
      if (Date.now() < suppressTabClickUntil) return;
      attachSession(s.id);
    });
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        attachSession(s.id);
      }
    });
    sessionTabs.appendChild(tab);
  }
  renderTabListDropdown();
}

function updateScrollbar(ctx = getActiveCtx()) {
  if (!termScrollbar || !termScrollbarThumb) return;
  if (!ctx || appView.classList.contains('hidden')) {
    termScrollbar.classList.add('hidden');
    return;
  }
  termScrollbar.classList.remove('hidden');
  const buf = ctx.term.buffer.active;
  const baseY = buf.baseY || 0;
  const rows = ctx.term.rows || 24;
  const trackH = termScrollbar.clientHeight;
  if (trackH <= 0) return;

  if (baseY <= 0) {
    termScrollbarThumb.style.height = `${trackH}px`;
    termScrollbarThumb.style.top = '0px';
    return;
  }

  const totalLines = baseY + rows;
  const thumbH = Math.max(36, Math.round((rows / totalLines) * trackH));
  const maxTop = Math.max(0, trackH - thumbH);
  const ratio = Math.max(0, Math.min(1, buf.viewportY / baseY));
  termScrollbarThumb.style.height = `${thumbH}px`;
  termScrollbarThumb.style.top = `${Math.round(ratio * maxTop)}px`;
}

if (termScrollbar) {
  let draggingScrollbar = false;

  const scrubToClientY = (clientY) => {
    const ctx = getActiveCtx();
    if (!ctx) return;
    const rect = termScrollbar.getBoundingClientRect();
    const thumbH = termScrollbarThumb?.offsetHeight || 36;
    const usable = Math.max(1, rect.height - thumbH);
    const ratio = Math.max(0, Math.min(1, (clientY - rect.top - thumbH / 2) / usable));
    const baseY = ctx.term.buffer.active.baseY || 0;
    ctx.term.scrollToLine(Math.round(ratio * baseY));
    updateScrollbar(ctx);
  };

  termScrollbar.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    draggingScrollbar = true;
    termScrollbar.classList.add('dragging');
    termScrollbar.setPointerCapture(e.pointerId);
    scrubToClientY(e.clientY);
  });

  termScrollbar.addEventListener('pointermove', (e) => {
    if (!draggingScrollbar) return;
    scrubToClientY(e.clientY);
  });

  const endDrag = () => {
    if (!draggingScrollbar) return;
    draggingScrollbar = false;
    termScrollbar.classList.remove('dragging');
  };
  termScrollbar.addEventListener('pointerup', endDrag);
  termScrollbar.addEventListener('pointercancel', endDrag);
}

function attachSession(id) {
  clearStickyMods();
  resetComposition();
  const prevCtx = getActiveCtx();
  flushHangul(prevCtx);
  if (prevCtx && prevCtx.id !== id) {
    prevCtx.leftAt = Date.now();
    prevCtx.hadBackgroundOutput = false;
  }
  dismissSessionToast(id);
  activeSessionId = id;
  let ctx = sessionViews.get(id);
  if (!ctx) {
    ctx = createSessionView(id);
  }
  ctx.hasUnread = false;
  ctx.hadBackgroundOutput = false;
  ctx.leftAt = 0;
  for (const [vid, view] of sessionViews) {
    view.el.classList.toggle('pane-inactive', vid !== id);
  }
  renderTabs();
  emptyState.classList.add('hidden');
  setConnStatus(ctx.connState, ctx.connText);
  sessionTabs?.querySelector(`.tab-item[data-session-id="${id}"]`)?.scrollIntoView?.({
    inline: 'nearest',
    block: 'nearest',
  });
  fitAndResize(ctx);
  if (!ctx.ws) {
    connectSessionWs(ctx);
  }
  const isNarrowTouch = window.innerWidth <= 640 && window.matchMedia('(pointer: coarse)').matches;
  if (!isNarrowTouch) {
    focusTermSafe(ctx);
  }
}

reconnectBtn.addEventListener('click', () => {
  const ctx = getActiveCtx();
  if (!ctx) return;
  ctx.reconnectDelay = 1000;
  connectSessionWs(ctx);
});

const settingsDialog = document.getElementById('settings-dialog');
const settingsBtn = document.getElementById('settings-btn');
const closeSettingsBtn = document.getElementById('close-settings-btn');
const doneSettingsBtn = document.getElementById('done-settings-btn');
const resetSettingsBtn = document.getElementById('reset-settings-btn');
const themeSelect = document.getElementById('theme-select');
const fontFamilySelect = document.getElementById('font-family-select');
const deleteFontBtn = document.getElementById('delete-font-btn');
const fallbackFontSelect = document.getElementById('fallback-font-select');
const deleteFallbackFontBtn = document.getElementById('delete-fallback-font-btn');
const fontStatusMsg = document.getElementById('font-status-msg');
const fontSizeVal = document.getElementById('font-size-val');
const lineHeightVal = document.getElementById('line-height-val');
const defaultCwdInput = document.getElementById('default-cwd-input');
const browseDefaultCwdBtn = document.getElementById('browse-default-cwd-btn');
const saveDefaultCwdBtn = document.getElementById('save-default-cwd-btn');
const settingsDirList = document.getElementById('settings-dir-list');
const defaultCwdStatus = document.getElementById('default-cwd-status');
let defaultCwdStatusTimer = null;

function renderThemeSelect() {
  if (!themeSelect) return;
  const groups = window.TERMINAL_THEME_GROUPS || {};
  const labels = window.TERMINAL_THEME_LABELS || {};
  const groupNames = {
    dark: tr('settings.themeGroupDark'),
    light: tr('settings.themeGroupLight'),
    retro: tr('settings.themeGroupRetro'),
  };
  themeSelect.innerHTML = '';
  for (const [groupKey, ids] of Object.entries(groups)) {
    const optgroup = document.createElement('optgroup');
    optgroup.label = groupNames[groupKey] || groupKey;
    for (const id of ids) {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = labels[id] || id;
      optgroup.appendChild(opt);
    }
    themeSelect.appendChild(optgroup);
  }
  themeSelect.value = termPrefs.theme;
}

renderThemeSelect();

function setFontStatus(text, isError = false, autoHideMs = 0) {
  if (!fontStatusMsg) return;
  if (fontStatusTimer) {
    clearTimeout(fontStatusTimer);
    fontStatusTimer = null;
  }
  if (!text) {
    fontStatusMsg.textContent = '';
    fontStatusMsg.classList.add('hidden');
    fontStatusMsg.classList.remove('error');
    return;
  }
  fontStatusMsg.textContent = text;
  fontStatusMsg.classList.toggle('error', Boolean(isError));
  fontStatusMsg.classList.remove('hidden');
  if (autoHideMs > 0) {
    fontStatusTimer = setTimeout(() => {
      setFontStatus('');
    }, autoHideMs);
  }
}

function populateFontDropdown(selectEl, defaultVal, defaultLabel, currentPref, deleteBtnEl) {
  if (!selectEl) return;
  selectEl.innerHTML = '';

  const defOpt = document.createElement('option');
  defOpt.value = defaultVal;
  defOpt.textContent = defaultLabel;
  selectEl.appendChild(defOpt);

  if (availableFonts.length > 0) {
    const dlGroup = document.createElement('optgroup');
    dlGroup.label = tr('settings.fontGroupDownloadable');
    for (const font of availableFonts) {
      const opt = document.createElement('option');
      opt.value = `dl:${font.id}`;
      opt.textContent = font.downloaded
        ? font.label
        : `${font.label} (${tr('settings.fontDownloadNeeded')})`;
      dlGroup.appendChild(opt);
    }
    selectEl.appendChild(dlGroup);
  }

  const validValues = new Set([defaultVal, ...availableFonts.map((f) => `dl:${f.id}`)]);
  if (!isDownloadingFont) {
    selectEl.value = validValues.has(currentPref) ? currentPref : defaultVal;
  }

  if (deleteBtnEl) {
    const activeDlId =
      typeof currentPref === 'string' && currentPref.startsWith('dl:')
        ? currentPref.slice(3)
        : '';
    const isActiveDownloaded = Boolean(
      !isDownloadingFont &&
      activeDlId &&
      availableFonts.some((f) => f.id === activeDlId && f.downloaded)
    );
    deleteBtnEl.classList.toggle('hidden', !isActiveDownloaded);
  }
}

function renderFontSelect() {
  populateFontDropdown(
    fontFamilySelect,
    'system',
    tr('settings.fontSystem'),
    termPrefs.fontPreset,
    deleteFontBtn
  );
  populateFontDropdown(
    fallbackFontSelect,
    'none',
    tr('settings.fallbackNone'),
    termPrefs.fallbackFont,
    deleteFallbackFontBtn
  );
}

async function fetchAvailableFonts() {
  try {
    const data = await api('/api/fonts');
    availableFonts = Array.isArray(data.fonts) ? data.fonts : [];
    renderFontSelect();
  } catch {}
}

renderFontSelect();

function syncSettingsUI() {
  if (themeSelect) themeSelect.value = termPrefs.theme;
  renderFontSelect();
  if (fontSizeVal) fontSizeVal.textContent = `${termPrefs.fontSize}px`;
  if (lineHeightVal) lineHeightVal.textContent = termPrefs.lineHeight.toFixed(2);
}

function setDefaultCwdStatus(text, isError = false, autoClearMs = 0) {
  if (!defaultCwdStatus) return;
  if (defaultCwdStatusTimer) {
    clearTimeout(defaultCwdStatusTimer);
    defaultCwdStatusTimer = null;
  }
  if (!text) {
    defaultCwdStatus.textContent = '';
    defaultCwdStatus.classList.add('hidden');
    defaultCwdStatus.classList.remove('error');
    return;
  }
  defaultCwdStatus.textContent = text;
  defaultCwdStatus.classList.toggle('error', Boolean(isError));
  defaultCwdStatus.classList.remove('hidden');
  if (autoClearMs > 0) {
    defaultCwdStatusTimer = setTimeout(() => setDefaultCwdStatus(''), autoClearMs);
  }
}

async function fetchServerSettings() {
  if (!defaultCwdInput) return;
  try {
    const data = await api('/api/settings');
    defaultCwdInput.value = data.defaultCwd || '';
    defaultCwdInput.placeholder = data.effectiveDefaultCwd || tr('settings.defaultCwdPlaceholder');
  } catch {}
}

async function loadSettingsDirs(targetPath = '') {
  if (!settingsDirList) return;
  setDefaultCwdStatus('');
  try {
    const q = targetPath ? `?path=${encodeURIComponent(targetPath)}` : '';
    const data = await api(`/api/dirs${q}`);
    if (defaultCwdInput) defaultCwdInput.value = data.path;
    settingsDirList.innerHTML = '';

    if (data.parent) {
      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'dir-item';
      upBtn.textContent = tr('session.parentDir');
      upBtn.addEventListener('click', () => loadSettingsDirs(data.parent));
      settingsDirList.appendChild(upBtn);
    }

    for (const d of data.dirs) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'dir-item';
      item.textContent = `📁 ${d.name}`;
      item.addEventListener('click', () => loadSettingsDirs(d.path));
      settingsDirList.appendChild(item);
    }
  } catch (err) {
    setDefaultCwdStatus(err.message, true);
  }
}

async function saveDefaultCwd() {
  if (!defaultCwdInput) return;
  setDefaultCwdStatus('');
  try {
    const data = await api('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({ defaultCwd: defaultCwdInput.value.trim() }),
    });
    defaultCwdInput.value = data.defaultCwd || '';
    defaultCwdInput.placeholder = data.effectiveDefaultCwd || tr('settings.defaultCwdPlaceholder');
    settingsDirList?.classList.add('hidden');
    if (cwdInput) cwdInput.value = data.effectiveDefaultCwd || '';
    setDefaultCwdStatus(
      tr(data.defaultCwd ? 'settings.defaultCwdSaved' : 'settings.defaultCwdCleared'),
      false,
      2000
    );
  } catch (err) {
    setDefaultCwdStatus(err.message, true);
  }
}

settingsBtn?.addEventListener('click', () => {
  setFontStatus('');
  setDefaultCwdStatus('');
  settingsDirList?.classList.add('hidden');
  syncSettingsUI();
  fetchAvailableFonts();
  fetchServerSettings();
  settingsDialog?.showModal();
});
browseDefaultCwdBtn?.addEventListener('click', () => {
  if (!settingsDirList) return;
  const willShow = settingsDirList.classList.contains('hidden');
  settingsDirList.classList.toggle('hidden', !willShow);
  if (willShow) {
    loadSettingsDirs(defaultCwdInput?.value.trim() || '');
  }
});
saveDefaultCwdBtn?.addEventListener('click', saveDefaultCwd);
defaultCwdInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    saveDefaultCwd();
  }
});
closeSettingsBtn?.addEventListener('click', () => settingsDialog?.close());
doneSettingsBtn?.addEventListener('click', () => settingsDialog?.close());

themeSelect?.addEventListener('change', () => {
  termPrefs.theme = themeSelect.value;
  saveTermPrefs();
  applyTermPrefs();
});

async function handleFontSelectionChange(selectEl, prefKey) {
  if (!selectEl) return;
  const nextVal = selectEl.value;
  if (nextVal.startsWith('dl:')) {
    const id = nextVal.slice(3);
    const font = availableFonts.find((f) => f.id === id);
    if (font && !font.downloaded) {
      const prevPreset = termPrefs[prefKey];
      isDownloadingFont = true;
      if (fontFamilySelect) fontFamilySelect.disabled = true;
      if (fallbackFontSelect) fallbackFontSelect.disabled = true;
      deleteFontBtn?.classList.add('hidden');
      deleteFallbackFontBtn?.classList.add('hidden');
      setFontStatus(tr('settings.fontDownloadingName', { name: font.label }));
      try {
        await api(`/api/fonts/${encodeURIComponent(id)}/download`, { method: 'POST' });
        await fetchAvailableFonts();
        termPrefs[prefKey] = nextVal;
        saveTermPrefs();
        await applyTermPrefs();
        setFontStatus(tr('settings.fontApplied'), false, 1500);
      } catch (err) {
        selectEl.value = prevPreset;
        setFontStatus(tr('settings.fontDownloadFailed', { msg: err?.message || 'Error' }), true);
      } finally {
        isDownloadingFont = false;
        if (fontFamilySelect) fontFamilySelect.disabled = false;
        if (fallbackFontSelect) fallbackFontSelect.disabled = false;
        syncSettingsUI();
      }
      return;
    }
  }
  setFontStatus('');
  termPrefs[prefKey] = nextVal;
  saveTermPrefs();
  syncSettingsUI();
  applyTermPrefs();
}

async function handleFontDelete(prefKey) {
  const cur = termPrefs[prefKey];
  if (typeof cur !== 'string' || !cur.startsWith('dl:')) return;
  const id = cur.slice(3);
  try {
    await api(`/api/fonts/${encodeURIComponent(id)}`, { method: 'DELETE' });
    loadedFontFaces.delete(id);
    if (termPrefs.fontPreset === `dl:${id}`) termPrefs.fontPreset = 'system';
    if (termPrefs.fallbackFont === `dl:${id}`) termPrefs.fallbackFont = 'none';
    saveTermPrefs();
    setFontStatus('');
    await fetchAvailableFonts();
    await applyTermPrefs();
  } catch {}
}

fontFamilySelect?.addEventListener('change', () => handleFontSelectionChange(fontFamilySelect, 'fontPreset'));
fallbackFontSelect?.addEventListener('change', () => handleFontSelectionChange(fallbackFontSelect, 'fallbackFont'));
deleteFontBtn?.addEventListener('click', () => handleFontDelete('fontPreset'));
deleteFallbackFontBtn?.addEventListener('click', () => handleFontDelete('fallbackFont'));

document.getElementById('font-size-dec')?.addEventListener('click', () => {
  termPrefs.fontSize = Math.max(10, termPrefs.fontSize - 1);
  syncSettingsUI();
  saveTermPrefs();
  applyTermPrefs();
});

document.getElementById('font-size-inc')?.addEventListener('click', () => {
  termPrefs.fontSize = Math.min(22, termPrefs.fontSize + 1);
  syncSettingsUI();
  saveTermPrefs();
  applyTermPrefs();
});

document.getElementById('line-height-dec')?.addEventListener('click', () => {
  termPrefs.lineHeight = Math.max(1.0, Math.round((termPrefs.lineHeight - 0.05) * 100) / 100);
  syncSettingsUI();
  saveTermPrefs();
  applyTermPrefs();
});

document.getElementById('line-height-inc')?.addEventListener('click', () => {
  termPrefs.lineHeight = Math.min(1.5, Math.round((termPrefs.lineHeight + 0.05) * 100) / 100);
  syncSettingsUI();
  saveTermPrefs();
  applyTermPrefs();
});

resetSettingsBtn?.addEventListener('click', () => {
  termPrefs = getDefaultTermPrefs();
  syncSettingsUI();
  saveTermPrefs();
  applyTermPrefs();
});

document.getElementById('refresh-btn')?.addEventListener('click', () => {
  location.reload();
});

const selectTextBtn = document.getElementById('select-text-btn');

function extractTerminalText(ctx, maxLines = 500) {
  const buf = ctx?.term?.buffer?.active;
  if (!buf) return '';
  const start = Math.max(0, buf.length - maxLines);
  const lines = [];
  for (let i = start; i < buf.length; i++) {
    const line = buf.getLine(i);
    if (!line) continue;
    const text = line.translateToString(true);
    if (line.isWrapped && lines.length > 0) {
      lines[lines.length - 1] += text;
    } else {
      lines.push(text);
    }
  }
  while (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }
  return lines.join('\n');
}

function openTerminalTextViewer() {
  const ctx = getActiveCtx();
  if (!ctx || !fileViewerOverlay || !fileViewerPre) return;
  viewerTextMode = true;
  currentViewerFileUrl = '';
  currentViewerFileName = '';
  cachedShareFile = null;
  if (fileViewerTitle) fileViewerTitle.textContent = tr('viewer.terminalText');
  if (fileViewerDownloadBtn) {
    fileViewerDownloadBtn.disabled = false;
    fileViewerDownloadBtn.textContent = tr('viewer.copyAll');
  }
  hideAllFileViewerBodies();
  configureViewerZoomBar('text');
  applyViewerTextLayout();
  fileViewerOpener = document.activeElement;
  fileViewerPre.textContent = extractTerminalText(ctx, 500);
  fileViewerPre.classList.remove('hidden');
  fileViewerOverlay.classList.remove('hidden');
  pushModalHistory();
  fileViewerBackBtn?.focus();
  requestAnimationFrame(() => {
    fileViewerPre.scrollTop = fileViewerPre.scrollHeight;
  });
}

selectTextBtn?.addEventListener('click', openTerminalTextViewer);

toggleBarBtn.addEventListener('click', () => {
  helperBar.classList.toggle('hidden');
  const isOpen = !helperBar.classList.contains('hidden');
  appView.classList.toggle('helper-open', isOpen);
  toggleBarBtn.classList.toggle('active', isOpen);
  toggleBarBtn.setAttribute('aria-pressed', String(isOpen));
  updateSessionToastOffset();
});

if (typeof ResizeObserver !== 'undefined' && helperBar) {
  new ResizeObserver(() => updateSessionToastOffset()).observe(helperBar);
}
updateSessionToastOffset();

let shortcutsVisible = localStorage.getItem('pa_shortcuts_visible') !== '0';
function applyShortcutsVisibility(visible) {
  const bar = document.getElementById('shortcut-bar');
  if (!bar) return;
  bar.classList.toggle('hidden', !visible);
  appView.classList.toggle('shortcuts-hidden', !visible);
  toggleShortcutsBtn?.classList.toggle('active', visible);
  toggleShortcutsBtn?.setAttribute('aria-pressed', String(visible));
  const ctx = getActiveCtx();
  if (ctx) fitAndResize(ctx);
}
applyShortcutsVisibility(shortcutsVisible);

toggleShortcutsBtn?.addEventListener('click', () => {
  shortcutsVisible = !shortcutsVisible;
  try {
    localStorage.setItem('pa_shortcuts_visible', shortcutsVisible ? '1' : '0');
  } catch {}
  applyShortcutsVisibility(shortcutsVisible);
});

tabListBtn?.addEventListener('click', () => {
  if (!tabListDropdown) return;
  const opening = tabListDropdown.classList.contains('hidden');
  if (opening) {
    if (topbarMenu && !topbarMenu.classList.contains('hidden')) {
      topbarMenu.classList.add('hidden');
      topbarMenuBtn?.classList.remove('active');
      topbarMenuBtn?.setAttribute('aria-expanded', 'false');
    }
    renderTabListDropdown();
    tabListDropdown.classList.remove('hidden');
    tabListBtn.classList.add('active');
    tabListBtn.setAttribute('aria-expanded', 'true');
  } else {
    closeTabListDropdown();
  }
});

document.addEventListener('pointerdown', (e) => {
  if (!tabListDropdown || tabListDropdown.classList.contains('hidden')) return;
  if (tabListDropdown.contains(e.target) || tabListBtn?.contains(e.target)) return;
  closeTabListDropdown();
});

topbarMenuBtn?.addEventListener('click', () => {
  if (!topbarMenu) return;
  closeTabListDropdown();
  topbarMenu.classList.toggle('hidden');
  const isOpen = !topbarMenu.classList.contains('hidden');
  topbarMenuBtn.classList.toggle('active', isOpen);
  topbarMenuBtn.setAttribute('aria-expanded', String(isOpen));
});

const isCoarsePointer = () => window.matchMedia('(pointer: coarse)').matches;

const shortcutBar = document.getElementById('shortcut-bar');
const keepFocus = (e) => {
  if (e.target.closest('#upload-btn')) return;
  if (e.target.closest('.key-btn')) {
    e.preventDefault();
  }
};
shortcutBar?.addEventListener('mousedown', keepFocus);
shortcutBar?.addEventListener('pointerdown', keepFocus);

function focusTermIfDesktop(ctx) {
  if (ctx && !isCoarsePointer()) {
    focusTermSafe(ctx);
  }
}

ctrlBtn?.addEventListener('click', () => {
  stickyMods.ctrl = !stickyMods.ctrl;
  syncStickyModUi();
  focusTermIfDesktop(getActiveCtx());
});

altBtn?.addEventListener('click', () => {
  stickyMods.alt = !stickyMods.alt;
  syncStickyModUi();
  focusTermIfDesktop(getActiveCtx());
});

document.querySelectorAll('.key-btn').forEach((btn) => {
  if (!btn.dataset.seq) return;
  btn.addEventListener('click', () => {
    const ctx = getActiveCtx();
    if (!ctx) return;
    const raw = btn.dataset.seq || '';
    const decoded = raw
      .replace(/\\x00/g, '\x00')
      .replace(/\\x01/g, '\x01')
      .replace(/\\x05/g, '\x05')
      .replace(/\\x17/g, '\x17')
      .replace(/\\x1b/g, '\x1b')
      .replace(/\\x03/g, '\x03')
      .replace(/\\x04/g, '\x04')
      .replace(/\\t/g, '\t')
      .replace(/\\r/g, '\r');
    flushHangul(ctx);
    const finalSeq = applyStickyModifiers(decoded);
    sendWs({ type: 'input', data: finalSeq }, ctx);
    focusTermIfDesktop(ctx);
  });
});

document.getElementById('clear-screen-btn')?.addEventListener('click', () => {
  const ctx = getActiveCtx();
  if (!ctx) return;
  flushHangul(ctx);
  sendWs({ type: 'input', data: '\x15' }, ctx);
  focusTermIfDesktop(ctx);
});

const pasteBtn = document.getElementById('paste-btn');
pasteBtn?.addEventListener('mousedown', (e) => {
  e.preventDefault();
});
pasteBtn?.addEventListener('click', async () => {
  const activeCtx = getActiveCtx();
  const wasTermFocused = Boolean(activeCtx && document.activeElement === activeCtx.term.textarea);
  const wasImeFocused = document.activeElement === imeInput;
  try {
    const text = await navigator.clipboard.readText();
    if (!text) return;
    const normalized = text.replace(/\r\n/g, '\n').normalize('NFC');
    if (wasImeFocused || document.activeElement === imeInput) {
      const start = imeInput.selectionStart ?? imeInput.value.length;
      const end = imeInput.selectionEnd ?? imeInput.value.length;
      imeInput.value = imeInput.value.slice(0, start) + normalized + imeInput.value.slice(end);
      imeInput.selectionStart = imeInput.selectionEnd = start + normalized.length;
      resizeImeInput();
      imeInput.focus();
    } else {
      const ctx = getActiveCtx();
      if (!ctx) return;
      resetComposition();
      flushHangul(ctx);
      sendTextChunked(ctx, normalized, false);
      if (ctx.term.textarea) ctx.term.textarea.value = '';
      if (wasTermFocused || !isCoarsePointer()) {
        focusTermSafe(ctx);
      }
    }
  } catch {}
});

document.getElementById('pgup-btn')?.addEventListener('click', () => {
  const ctx = getActiveCtx();
  if (!ctx) return;
  if (ctx.term.buffer.active.type === 'alternate') {
    sendWs({ type: 'input', data: '\x1b[5~' }, ctx);
  } else {
    ctx.term.scrollPages(-1);
  }
  focusTermIfDesktop(ctx);
});

document.getElementById('pgdn-btn')?.addEventListener('click', () => {
  const ctx = getActiveCtx();
  if (!ctx) return;
  if (ctx.term.buffer.active.type === 'alternate') {
    sendWs({ type: 'input', data: '\x1b[6~' }, ctx);
  } else {
    ctx.term.scrollPages(1);
  }
  focusTermIfDesktop(ctx);
});

document.getElementById('latest-btn')?.addEventListener('click', () => {
  const ctx = getActiveCtx();
  if (!ctx) return;
  ctx.term.scrollToBottom();
  focusTermIfDesktop(ctx);
});

function resizeImeInput() {
  imeInput.style.height = 'auto';
  imeInput.style.height = `${Math.min(imeInput.scrollHeight, 120)}px`;
}

const shiftEnterBtn = document.getElementById('shift-enter-btn');
shiftEnterBtn?.addEventListener('mousedown', (e) => {
  e.preventDefault();
});
shiftEnterBtn?.addEventListener('click', () => {
  if (document.activeElement === imeInput) {
    const start = imeInput.selectionStart ?? imeInput.value.length;
    const end = imeInput.selectionEnd ?? imeInput.value.length;
    imeInput.value = imeInput.value.slice(0, start) + '\n' + imeInput.value.slice(end);
    imeInput.selectionStart = imeInput.selectionEnd = start + 1;
    resizeImeInput();
    imeInput.focus();
  } else {
    const ctx = getActiveCtx();
    if (!ctx) return;
    sendWs({ type: 'input', data: '\x1b\r' }, ctx);
    focusTermIfDesktop(ctx);
  }
});

imeInput.addEventListener('input', resizeImeInput);
imeInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
    e.preventDefault();
    imeForm.requestSubmit();
  }
});

function sendTextChunked(ctx, text, submitAfter = false) {
  if (!ctx || !ctx.ws || ctx.ws.readyState !== WebSocket.OPEN) {
    if (ctx) connectSessionWs(ctx);
    return false;
  }
  const crNormalized = text.replace(/\r\n?/g, '\r').replace(/\n/g, '\r').normalize('NFC');
  const useBracketed = Boolean(ctx.term?.modes?.bracketedPasteMode);
  const needsBracketed = useBracketed && (!submitAfter || crNormalized.includes('\r'));
  const payload = needsBracketed
    ? `\x1b[200~${crNormalized.replace(/\x1b\[20[01]~/g, '')}\x1b[201~`
    : crNormalized;
  sendWs({ type: 'input', data: payload }, ctx);
  if (submitAfter) {
    const submitDelay = Math.min(400, 80 + Math.ceil(payload.length / 1024) * 20);
    setTimeout(() => sendWs({ type: 'input', data: '\r' }, ctx), submitDelay);
  }
  return true;
}

imeForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const ctx = getActiveCtx();
  if (!ctx) return;
  const text = imeInput.value;
  if (!text) {
    sendWs({ type: 'input', data: '\r' }, ctx);
  } else if (sendTextChunked(ctx, text, true)) {
    imeInput.value = '';
    resizeImeInput();
  }
});

// New Session Modal & Directory Picker
async function loadDirs(targetPath = '') {
  modalError.classList.add('hidden');
  try {
    const q = targetPath ? `?path=${encodeURIComponent(targetPath)}` : '';
    const data = await api(`/api/dirs${q}`);
    cwdInput.value = data.path;
    dirList.innerHTML = '';

    if (data.parent) {
      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'dir-item';
      upBtn.textContent = tr('session.parentDir');
      upBtn.addEventListener('click', () => loadDirs(data.parent));
      dirList.appendChild(upBtn);
    }

    for (const d of data.dirs) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'dir-item';
      item.textContent = `📁 ${d.name}`;
      item.addEventListener('click', () => loadDirs(d.path));
      dirList.appendChild(item);
    }
  } catch (err) {
    modalError.textContent = err.message;
    modalError.classList.remove('hidden');
  }
}

function formatRelativeTime(iso) {
  const ts = Date.parse(iso || '');
  if (!Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return tr('session.timeJustNow');
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return tr('session.timeMinutesAgo', { n: diffMin });
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return tr('session.timeHoursAgo', { n: diffHr });
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return tr('session.timeDaysAgo', { n: diffDay });
  const d = new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

async function startNewSession({ cwd, title }, errorEl = modalError) {
  if (isStartingSession) return;
  isStartingSession = true;
  if (errorEl) errorEl.classList.add('hidden');
  const ctx = getActiveCtx();
  try {
    if (ctx) {
      try { ctx.fitAddon.fit(); } catch {}
    }
    const isNarrow = window.innerWidth <= 640;
    const charW = isNarrow ? 6.6 : 8.5;
    const charH = isNarrow ? 13.5 : 17;
    const horizPad = isNarrow ? 57 : 67;
    const vertPad = isNarrow ? 12 : 16;
    const initCols = ctx?.term.cols || Math.max(30, Math.min(400, Math.floor((terminalContainer.clientWidth - horizPad) / charW) || 120));
    const initRows = ctx?.term.rows || Math.max(12, Math.min(200, Math.floor((terminalContainer.clientHeight - vertPad) / charH) || 36));
    const data = await api('/api/sessions', {
      method: 'POST',
      body: JSON.stringify({
        mode: 'shell',
        cwd,
        title,
        cols: initCols,
        rows: initRows,
      }),
    });
    modal.close();
    sessions.push(data.session);
    attachSession(data.session.id);
  } catch (err) {
    if (errorEl) {
      errorEl.textContent = err.message;
      errorEl.classList.remove('hidden');
    }
  } finally {
    isStartingSession = false;
  }
}

function renderSessionHistory() {
  if (!sessionHistoryList) return;
  sessionHistoryList.innerHTML = '';
  if (!Array.isArray(sessionHistory) || sessionHistory.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'session-history-empty';
    empty.textContent = tr('session.historyEmpty');
    sessionHistoryList.appendChild(empty);
    sessionHistoryFooter?.classList.add('hidden');
    return;
  }

  sessionHistoryFooter?.classList.remove('hidden');
  for (const item of sessionHistory) {
    const row = document.createElement('div');
    row.className = 'session-history-item';

    const mainBtn = document.createElement('button');
    mainBtn.type = 'button';
    mainBtn.className = 'session-history-main';
    mainBtn.addEventListener('click', () => {
      startNewSession({ cwd: item.cwd, title: item.title }, historyError);
    });

    const top = document.createElement('div');
    top.className = 'session-history-top';

    const nameEl = document.createElement('span');
    nameEl.className = 'session-history-name';
    nameEl.textContent = item.title || item.cwd;

    const timeEl = document.createElement('span');
    timeEl.className = 'session-history-time';
    timeEl.textContent = formatRelativeTime(item.lastUsedAt);

    top.append(nameEl, timeEl);

    const cwdEl = document.createElement('div');
    cwdEl.className = 'session-history-cwd';
    cwdEl.textContent = item.cwd;

    mainBtn.append(top, cwdEl);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'session-history-del';
    delBtn.textContent = '×';
    delBtn.setAttribute('aria-label', tr('session.deleteHistoryAria'));
    delBtn.title = tr('session.deleteHistoryAria');
    delBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      try {
        const data = await api(`/api/session-history/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
        sessionHistory = data.history || [];
        renderSessionHistory();
      } catch (err) {
        if (historyError) {
          historyError.textContent = err.message;
          historyError.classList.remove('hidden');
        }
      }
    });

    row.append(mainBtn, delBtn);
    sessionHistoryList.appendChild(row);
  }
}

async function loadSessionHistory() {
  historyError?.classList.add('hidden');
  try {
    const data = await api('/api/session-history');
    sessionHistory = Array.isArray(data.history) ? data.history : [];
    renderSessionHistory();
  } catch (err) {
    if (historyError) {
      historyError.textContent = err.message;
      historyError.classList.remove('hidden');
    }
  }
}

function setSessionModalView(view) {
  const isCreate = view === 'create';
  if (sessionModalTitle) {
    sessionModalTitle.textContent = tr(isCreate ? 'session.modalTitle' : 'session.historyTitle');
  }
  modalNewBtn?.classList.toggle('hidden', isCreate);
  modalHistoryBtn?.classList.toggle('hidden', !isCreate);
  sessionHistoryView?.classList.toggle('hidden', isCreate);
  newSessionForm?.classList.toggle('hidden', !isCreate);
  historyError?.classList.add('hidden');
  modalError?.classList.add('hidden');
  if (isCreate) {
    sessionTitleInput.value = '';
    loadDirs('');
  }
}

function openNewSessionModal() {
  setSessionModalView('history');
  modal.showModal();
  loadSessionHistory();
}

newSessionBtn.addEventListener('click', openNewSessionModal);
emptyNewBtn.addEventListener('click', openNewSessionModal);
modalNewBtn?.addEventListener('click', () => setSessionModalView('create'));
modalHistoryBtn?.addEventListener('click', () => {
  setSessionModalView('history');
  loadSessionHistory();
});
clearHistoryBtn?.addEventListener('click', async () => {
  try {
    const data = await api('/api/session-history', { method: 'DELETE' });
    sessionHistory = data.history || [];
    renderSessionHistory();
  } catch (err) {
    if (historyError) {
      historyError.textContent = err.message;
      historyError.classList.remove('hidden');
    }
  }
});
closeModalBtn.addEventListener('click', () => modal.close());
cancelModalBtn.addEventListener('click', () => modal.close());
cwdGoBtn.addEventListener('click', () => loadDirs(cwdInput.value.trim()));

newSessionForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  await startNewSession({
    cwd: cwdInput.value.trim(),
    title: sessionTitleInput.value.trim(),
  }, modalError);
});

window.addEventListener(
  'keydown',
  (e) => {
    if (e.key === 'Escape' && tabListDropdown && !tabListDropdown.classList.contains('hidden')) {
      e.preventDefault();
      closeTabListDropdown();
      tabListBtn?.focus();
      return;
    }
    if (e.key === 'Escape' && !modal.open && !settingsDialog?.open && !appView.classList.contains('hidden')) {
      e.preventDefault();
    }
  },
  true
);

function checkAllSessionsOnResume() {
  resetComposition();
  if (appView.classList.contains('hidden')) return;
  for (const ctx of sessionViews.values()) {
    if (!ctx.ws || ctx.ws.readyState === WebSocket.CLOSED || ctx.ws.readyState === WebSocket.CLOSING) {
      ctx.reconnectDelay = 1000;
      connectSessionWs(ctx);
    } else if (ctx.ws.readyState === WebSocket.OPEN) {
      probeSessionWs(ctx, 2500);
    }
  }
  fitAndResize(getActiveCtx());
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    checkAllSessionsOnResume();
  } else {
    resetComposition();
  }
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted) checkAllSessionsOnResume();
});
window.addEventListener('online', checkAllSessionsOnResume);
window.addEventListener('focus', () => fitAndResize());
window.addEventListener('blur', resetComposition);

// Drag & Drop (files, folders, URLs) + Clipboard Image Paste
function shellQuote(p) {
  const active = sessions.find((s) => s.id === activeSessionId);
  if (active?.platform === 'win32') {
    const shell = String(active.shell || '').toLowerCase();
    if (shell === 'cmd' || shell === 'cmd.exe') {
      if (!/[ \t&|<>^()%!"]/.test(p)) return p;
      return `"${p.replace(/"/g, '""')}"`;
    }
    if (/^[a-zA-Z0-9_.:\\/-]+$/.test(p)) return p;
    return `'${p.replace(/'/g, "''")}'`;
  }
  if (/^[a-zA-Z0-9_./-]+$/.test(p)) return p;
  return `'${p.replace(/'/g, "'\\''")}'`;
}

function insertTextIntoActiveTarget(text) {
  if (!text) return;
  if (document.activeElement === imeInput) {
    const start = imeInput.selectionStart ?? imeInput.value.length;
    const end = imeInput.selectionEnd ?? imeInput.value.length;
    imeInput.value = imeInput.value.slice(0, start) + text + imeInput.value.slice(end);
    imeInput.selectionStart = imeInput.selectionEnd = start + text.length;
    resizeImeInput();
    imeInput.focus();
  } else {
    const ctx = getActiveCtx();
    if (!ctx) return;
    flushHangul(ctx);
    sendWs({ type: 'input', data: text }, ctx);
    focusTermIfDesktop(ctx);
  }
}

async function uploadFile(file, batchId, relPath) {
  const res = await fetch('/api/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-File-Name': encodeURIComponent(file.name || 'upload.bin'),
      'X-Rel-Path': encodeURIComponent(relPath || file.name || 'upload.bin'),
      'X-Batch-Id': batchId,
    },
    body: file,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || '업로드 실패');
  return data;
}

async function traverseEntry(entry, prefix = '') {
  if (entry.isFile) {
    const file = await new Promise((resolve, reject) => entry.file(resolve, reject));
    return [{ file, relPath: prefix ? `${prefix}/${entry.name}` : entry.name }];
  }
  if (entry.isDirectory) {
    const reader = entry.createReader();
    const allEntries = [];
    while (true) {
      const batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
      if (!batch || batch.length === 0) break;
      allEntries.push(...batch);
    }
    const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
    const results = [];
    for (const child of allEntries) {
      results.push(...(await traverseEntry(child, nextPrefix)));
    }
    return results;
  }
  return [];
}

async function collectDroppedItems(dataTransfer) {
  const items = Array.from(dataTransfer.items || []);
  const entries = items
    .map((it) => (typeof it.webkitGetAsEntry === 'function' ? it.webkitGetAsEntry() : null))
    .filter(Boolean);

  if (entries.length > 0) {
    const files = [];
    const rootDirs = [];
    for (const entry of entries) {
      if (entry.isDirectory) rootDirs.push(entry.name);
      files.push(...(await traverseEntry(entry, '')));
    }
    return { files, rootDirs };
  }
  const plainFiles = Array.from(dataTransfer.files || []).map((f) => ({
    file: f,
    relPath: f.name,
  }));
  return { files: plainFiles, rootDirs: [] };
}

let dragDepth = 0;
appView?.addEventListener('dragenter', (e) => {
  e.preventDefault();
  dragDepth += 1;
  dropOverlay?.classList.remove('hidden');
});
appView?.addEventListener('dragover', (e) => {
  e.preventDefault();
});
appView?.addEventListener('dragleave', (e) => {
  e.preventDefault();
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) dropOverlay?.classList.add('hidden');
});
appView?.addEventListener('drop', async (e) => {
  e.preventDefault();
  dragDepth = 0;
  dropOverlay?.classList.add('hidden');
  if (!e.dataTransfer) return;

  try {
    const { files, rootDirs } = await collectDroppedItems(e.dataTransfer);
    if (files.length > 0) {
      const batchId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const uploaded = [];
      for (const item of files) {
        uploaded.push(await uploadFile(item.file, batchId, item.relPath));
      }
      if (rootDirs.length > 0 && uploaded[0]?.batchDir) {
        const dirPaths = rootDirs.map((d) => shellQuote(`${uploaded[0].batchDir}/${d}`));
        insertTextIntoActiveTarget(dirPaths.join(' ') + ' ');
      } else {
        insertTextIntoActiveTarget(uploaded.map((u) => shellQuote(u.path)).join(' ') + ' ');
      }
      return;
    }

    const uri = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
    if (uri && uri.trim()) {
      insertTextIntoActiveTarget(uri.trim() + ' ');
    }
  } catch (err) {
    alert(err.message || '드롭 처리 실패');
  }
});

window.addEventListener(
  'paste',
  async (e) => {
    if (appView.classList.contains('hidden')) return;
    resetComposition();
    flushHangul(getActiveCtx());
    const items = Array.from(e.clipboardData?.items || []);
    const imgItem = items.find((it) => it.type && it.type.startsWith('image/'));
    if (!imgItem) return;
    const file = imgItem.getAsFile();
    if (!file) return;
    e.preventDefault();
    try {
      const batchId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const ext = (file.type.split('/')[1] || 'png').replace(/[^a-z0-9]/gi, '');
      const namedFile = new File([file], file.name || `paste.${ext}`, { type: file.type });
      const res = await uploadFile(namedFile, batchId, namedFile.name);
      insertTextIntoActiveTarget(shellQuote(res.path) + ' ');
    } catch (err) {
      alert(err.message || '이미지 붙여넣기 실패');
    }
  },
  true
);

const uploadFileInput = document.getElementById('upload-file-input');

uploadFileInput?.addEventListener('change', async () => {
  const files = Array.from(uploadFileInput.files || []);
  uploadFileInput.value = '';
  if (files.length === 0) return;
  try {
    const batchId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const uploaded = [];
    for (const file of files) {
      uploaded.push(await uploadFile(file, batchId, file.name));
    }
    insertTextIntoActiveTarget(uploaded.map((u) => shellQuote(u.path)).join(' ') + ' ');
  } catch (err) {
    alert(err.message || '업로드 실패');
  }
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

const langSelect = document.getElementById('lang-select');
async function initI18nUI() {
  if (!window.i18n) return;
  await window.i18n.init();
  renderThemeSelect();
  renderFontSelect();
  if (!langSelect) return;
  const locales = await window.i18n.getAvailableLocales();
  langSelect.innerHTML = '';
  const autoOpt = document.createElement('option');
  autoOpt.value = 'auto';
  autoOpt.textContent = tr('settings.languageAuto');
  langSelect.appendChild(autoOpt);
  for (const loc of locales) {
    const opt = document.createElement('option');
    opt.value = loc.code;
    opt.textContent = loc.name;
    langSelect.appendChild(opt);
  }
  langSelect.value = window.i18n.getLang();
  langSelect.addEventListener('change', async () => {
    await window.i18n.setLang(langSelect.value);
    if (autoOpt) autoOpt.textContent = tr('settings.languageAuto');
    renderThemeSelect();
    renderFontSelect();
  });
}
initI18nUI();

checkAuth();
