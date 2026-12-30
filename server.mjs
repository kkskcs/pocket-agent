import http from 'node:http';
import net from 'node:net';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, execFileSync } from 'node:child_process';
import { StringDecoder } from 'node:string_decoder';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HOME_DIR = fs.realpathSync(os.homedir());

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(__dirname, 'config', 'pocket.config'));

const DEFAULT_UPLOAD_DIR =
  process.platform === 'win32'
    ? path.join(os.tmpdir(), 'pocket-agent-uploads')
    : '/tmp/pocket-agent-uploads';
const RAW_UPLOAD_DIR = process.env.UPLOAD_DIR || DEFAULT_UPLOAD_DIR;
const UPLOAD_BASE_DIR = path.resolve(
  RAW_UPLOAD_DIR.startsWith('~') ? path.join(HOME_DIR, RAW_UPLOAD_DIR.slice(1)) : RAW_UPLOAD_DIR
);

const PORT = Number(process.env.PORT || 3789);
const HOST = '127.0.0.1';
const IS_WIN = process.platform === 'win32';
const MAX_HISTORY_BYTES = 64 * 1024;
const MAX_REPLAY_CHARS = 32 * 1024;
const SESSION_COOKIE_NAME = 'pa_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const PASSWORD =
  process.env.POCKET_AGENT_PASSWORD || crypto.randomBytes(12).toString('base64url');
const SESSION_SECRET =
  process.env.POCKET_AGENT_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

if (!process.env.POCKET_AGENT_PASSWORD) {
  console.log(`[auth] Generated temporary password: ${PASSWORD}`);
}

const VENDOR_FILES = new Map([
  [
    '/vendor/xterm/xterm.js',
    {
      file: path.join(__dirname, 'node_modules/@xterm/xterm/lib/xterm.js'),
      type: 'application/javascript; charset=utf-8',
    },
  ],
  [
    '/vendor/xterm/xterm.css',
    {
      file: path.join(__dirname, 'node_modules/@xterm/xterm/css/xterm.css'),
      type: 'text/css; charset=utf-8',
    },
  ],
  [
    '/vendor/xterm/addon-fit.js',
    {
      file: path.join(__dirname, 'node_modules/@xterm/addon-fit/lib/addon-fit.js'),
      type: 'application/javascript; charset=utf-8',
    },
  ],
  [
    '/vendor/xterm/addon-unicode11.js',
    {
      file: path.join(__dirname, 'node_modules/@xterm/addon-unicode11/lib/addon-unicode11.js'),
      type: 'application/javascript; charset=utf-8',
    },
  ],
  [
    '/vendor/xterm/addon-webgl.js',
    {
      file: path.join(__dirname, 'node_modules/@xterm/addon-webgl/lib/addon-webgl.js'),
      type: 'application/javascript; charset=utf-8',
    },
  ],
  [
    '/vendor/xterm/addon-image.js',
    {
      file: path.join(__dirname, 'node_modules/@xterm/addon-image/lib/addon-image.js'),
      type: 'application/javascript; charset=utf-8',
    },
  ],
]);

const STATIC_FILES = new Map([
  ['/', { file: path.join(__dirname, 'public/index.html'), type: 'text/html; charset=utf-8' }],
  ['/index.html', { file: path.join(__dirname, 'public/index.html'), type: 'text/html; charset=utf-8' }],
  ['/styles.css', { file: path.join(__dirname, 'public/styles.css'), type: 'text/css; charset=utf-8' }],
  ['/app.js', { file: path.join(__dirname, 'public/app.js'), type: 'application/javascript; charset=utf-8' }],
  ['/themes.js', { file: path.join(__dirname, 'public/themes.js'), type: 'application/javascript; charset=utf-8' }],
  ['/i18n.js', { file: path.join(__dirname, 'public/i18n.js'), type: 'application/javascript; charset=utf-8' }],
  ['/proxies', { file: path.join(__dirname, 'public/proxies.html'), type: 'text/html; charset=utf-8' }],
  ['/proxies.html', { file: path.join(__dirname, 'public/proxies.html'), type: 'text/html; charset=utf-8' }],
  ['/proxies.js', { file: path.join(__dirname, 'public/proxies.js'), type: 'application/javascript; charset=utf-8' }],
  ['/api/viewer', { file: path.join(__dirname, 'public/viewer.html'), type: 'text/html; charset=utf-8' }],
  ['/manifest.webmanifest', { file: path.join(__dirname, 'public/manifest.webmanifest'), type: 'application/manifest+json; charset=utf-8' }],
  ['/sw.js', { file: path.join(__dirname, 'public/sw.js'), type: 'application/javascript; charset=utf-8' }],
  ['/icons/icon-180.png', { file: path.join(__dirname, 'public/icons/icon-180.png'), type: 'image/png' }],
  ['/icons/icon-192.png', { file: path.join(__dirname, 'public/icons/icon-192.png'), type: 'image/png' }],
  ['/icons/icon-512.png', { file: path.join(__dirname, 'public/icons/icon-512.png'), type: 'image/png' }],
]);

// Per-IP and global login rate limiter: max 5 per IP / 20 global failed attempts per 5 minutes
const loginAttempts = new Map();
const RATE_LIMIT_MAX = 5;
const GLOBAL_RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
let globalLoginAttempts = { count: 0, firstFailAt: 0 };

function getClientIp(req) {
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) return cfIp.trim();
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function isRateLimited(ip) {
  const now = Date.now();
  if (globalLoginAttempts.count > 0 && now - globalLoginAttempts.firstFailAt > RATE_LIMIT_WINDOW_MS) {
    globalLoginAttempts = { count: 0, firstFailAt: 0 };
  }
  if (globalLoginAttempts.count >= GLOBAL_RATE_LIMIT_MAX) {
    return true;
  }
  const entry = loginAttempts.get(ip);
  if (!entry) return false;
  if (now - entry.firstFailAt > RATE_LIMIT_WINDOW_MS) {
    loginAttempts.delete(ip);
    return false;
  }
  return entry.count >= RATE_LIMIT_MAX;
}

function recordLoginFailure(ip) {
  const now = Date.now();
  if (
    globalLoginAttempts.count === 0 ||
    now - globalLoginAttempts.firstFailAt > RATE_LIMIT_WINDOW_MS
  ) {
    globalLoginAttempts = { count: 1, firstFailAt: now };
  } else {
    globalLoginAttempts.count += 1;
  }
  const entry = loginAttempts.get(ip);
  if (!entry || now - entry.firstFailAt > RATE_LIMIT_WINDOW_MS) {
    loginAttempts.set(ip, { count: 1, firstFailAt: now });
  } else {
    entry.count += 1;
  }
}

function clearLoginFailures(ip) {
  loginAttempts.delete(ip);
  globalLoginAttempts = { count: 0, firstFailAt: 0 };
}

function sha256(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest();
}

function verifyPassword(input) {
  if (typeof input !== 'string') return false;
  return crypto.timingSafeEqual(sha256(input), sha256(PASSWORD));
}

function signToken(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (typeof token !== 'string') return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data || typeof data.exp !== 'number' || Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie;
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

function stripSessionCookie(cookieHeader) {
  if (typeof cookieHeader !== 'string' || !cookieHeader) return '';
  return cookieHeader
    .split(';')
    .map((part) => part.trim())
    .filter((part) => {
      const eq = part.indexOf('=');
      if (eq <= 0) return Boolean(part);
      return part.slice(0, eq).trim() !== SESSION_COOKIE_NAME;
    })
    .join('; ');
}

function isAuthenticated(req) {
  const cookies = parseCookies(req);
  return Boolean(verifyToken(cookies[SESSION_COOKIE_NAME]));
}

function makeCookieHeader(req, value, maxAgeSeconds) {
  const isHttps = req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(Object.assign(new Error('Payload too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('Invalid JSON'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function isWithinDir(realPath, baseDir) {
  if (!baseDir) return false;
  if (IS_WIN) {
    const rp = realPath.toLowerCase();
    const bd = baseDir.toLowerCase();
    return rp === bd || rp.startsWith(bd + path.sep);
  }
  return realPath === baseDir || realPath.startsWith(baseDir + path.sep);
}

function isWithinHome(realPath) {
  return isWithinDir(realPath, HOME_DIR);
}

function getAllowedFileBases() {
  const rawBases = [HOME_DIR, UPLOAD_BASE_DIR, os.tmpdir()];
  if (!IS_WIN) rawBases.push('/tmp');
  const bases = [];
  for (const dir of rawBases) {
    if (!dir) continue;
    try {
      const real = fs.existsSync(dir) ? fs.realpathSync(dir) : path.resolve(dir);
      if (!bases.includes(real)) bases.push(real);
    } catch {}
  }
  return bases;
}

const SETTINGS_FILE =
  process.env.SETTINGS_FILE || path.join(__dirname, 'config', 'settings.json');
let appSettings = { defaultCwd: '' };

function loadAppSettings() {
  if (!fs.existsSync(SETTINGS_FILE)) {
    appSettings = { defaultCwd: '' };
    return;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
    appSettings = {
      defaultCwd: typeof parsed?.defaultCwd === 'string' ? parsed.defaultCwd.trim() : '',
    };
  } catch {
    appSettings = { defaultCwd: '' };
  }
}

function saveAppSettings() {
  try {
    fs.mkdirSync(path.dirname(SETTINGS_FILE), { recursive: true });
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(appSettings, null, 2), 'utf8');
  } catch {}
}

function getDefaultCwd() {
  if (appSettings.defaultCwd) {
    try {
      const expanded = appSettings.defaultCwd.startsWith('~')
        ? path.join(HOME_DIR, appSettings.defaultCwd.slice(1))
        : appSettings.defaultCwd;
      const real = fs.realpathSync(path.resolve(expanded));
      if (isWithinHome(real) && fs.statSync(real).isDirectory()) {
        return real;
      }
    } catch {}
  }
  return process.env.DEFAULT_CWD || HOME_DIR;
}

loadAppSettings();

function resolveSafeDir(requestedPath) {
  const fallback = getDefaultCwd();
  const target = requestedPath && typeof requestedPath === 'string' ? requestedPath : fallback;
  const expanded = target.startsWith('~')
    ? path.join(HOME_DIR, target.slice(1))
    : target;
  const real = fs.realpathSync(path.resolve(expanded));
  if (!isWithinHome(real)) {
    throw Object.assign(new Error('Path must stay inside home directory'), { status: 403 });
  }
  const stat = fs.statSync(real);
  if (!stat.isDirectory()) {
    throw Object.assign(new Error('Path is not a directory'), { status: 400 });
  }
  return real;
}

// Proxy store
const PROXIES_FILE = process.env.PROXIES_FILE || path.join(__dirname, 'config', 'proxies.json');
const RESERVED_PREFIXES = [
  '/api',
  '/ws',
  '/vendor',
  '/proxies',
  '/index.html',
  '/styles.css',
  '/app.js',
  '/themes.js',
  '/i18n.js',
  '/locales',
  '/proxies.html',
  '/proxies.js',
  '/manifest.webmanifest',
  '/sw.js',
  '/icons',
];

let proxies = [];

function loadProxies() {
  try {
    if (!fs.existsSync(PROXIES_FILE)) {
      proxies = [];
      return;
    }
    const raw = JSON.parse(fs.readFileSync(PROXIES_FILE, 'utf8'));
    if (Array.isArray(raw)) {
      proxies = raw.filter((p) => p && typeof p.id === 'string' && typeof p.subpath === 'string' && Number.isInteger(p.port));
    }
  } catch {
    proxies = [];
  }
}

function saveProxies() {
  fs.mkdirSync(path.dirname(PROXIES_FILE), { recursive: true });
  fs.writeFileSync(PROXIES_FILE, JSON.stringify(proxies, null, 2), 'utf8');
}

function normalizeSubpath(raw) {
  if (typeof raw !== 'string') return '';
  let s = raw.trim().replace(/\/+/g, '/');
  if (!s.startsWith('/')) s = '/' + s;
  if (s.length > 1 && s.endsWith('/')) s = s.slice(0, -1);
  return s;
}

function validateProxyInput({ subpath, port, stripPrefix = true }, excludeId = null) {
  const normalized = normalizeSubpath(subpath);
  if (!/^\/[a-zA-Z0-9/_-]{1,63}$/.test(normalized)) {
    throw Object.assign(new Error('Subpath는 영문, 숫자, /, _, - 조합으로 /로 시작해야 합니다 (최대 64자).'), { status: 400 });
  }
  for (const reserved of RESERVED_PREFIXES) {
    if (normalized === reserved || normalized.startsWith(reserved + '/')) {
      throw Object.assign(new Error(`예약된 경로(${reserved})는 사용할 수 없습니다.`), { status: 400 });
    }
  }
  const numPort = Number(port);
  if (!Number.isInteger(numPort) || numPort < 1 || numPort > 65535) {
    throw Object.assign(new Error('포트는 1~65535 사이의 정수여야 합니다.'), { status: 400 });
  }
  if (numPort === PORT) {
    throw Object.assign(new Error(`서버 자체 포트(${PORT})는 프록시 대상으로 지정할 수 없습니다.`), { status: 400 });
  }
  if (proxies.some((p) => p.subpath === normalized && p.id !== excludeId)) {
    throw Object.assign(new Error(`이미 등록된 subpath(${normalized})입니다.`), { status: 409 });
  }
  return {
    subpath: normalized,
    port: numPort,
    stripPrefix: Boolean(stripPrefix),
  };
}

function matchProxy(pathname) {
  let best = null;
  for (const rule of proxies) {
    if (pathname === rule.subpath || pathname.startsWith(rule.subpath + '/')) {
      if (!best || rule.subpath.length > best.subpath.length) {
        best = rule;
      }
    }
  }
  return best;
}

function getUpstreamPath(rule, pathname, search) {
  if (rule.stripPrefix) {
    const stripped = pathname.slice(rule.subpath.length) || '/';
    return stripped + search;
  }
  return pathname + search;
}

// Downloadable fonts store (hosted on-demand from config/fonts/)
const FONTS_DIR = process.env.FONTS_DIR || path.join(__dirname, 'config', 'fonts');
const MAX_FONT_FILE_BYTES = 25 * 1024 * 1024;
const DOWNLOADABLE_FONTS = [
  {
    id: 'jetbrains-mono-nf',
    label: 'JetBrains Mono Nerd Font',
    fontFamily: 'JetBrainsMono Nerd Font Mono',
    description: 'JetBrains Mono with Nerd Font icons and ligatures',
    files: [
      {
        weight: '400',
        filename: 'JetBrainsMonoNerdFontMono-Regular.ttf',
        url: 'https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v3.3.0/patched-fonts/JetBrainsMono/Ligatures/Regular/JetBrainsMonoNerdFontMono-Regular.ttf',
      },
      {
        weight: '700',
        filename: 'JetBrainsMonoNerdFontMono-Bold.ttf',
        url: 'https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v3.3.0/patched-fonts/JetBrainsMono/Ligatures/Bold/JetBrainsMonoNerdFontMono-Bold.ttf',
      },
    ],
  },
  {
    id: 'fira-code-nf',
    label: 'Fira Code Nerd Font',
    fontFamily: 'FiraCode Nerd Font Mono',
    description: 'Fira Code with Nerd Font icons',
    files: [
      {
        weight: '400',
        filename: 'FiraCodeNerdFontMono-Regular.ttf',
        url: 'https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v3.3.0/patched-fonts/FiraCode/Regular/FiraCodeNerdFontMono-Regular.ttf',
      },
      {
        weight: '700',
        filename: 'FiraCodeNerdFontMono-Bold.ttf',
        url: 'https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v3.3.0/patched-fonts/FiraCode/Bold/FiraCodeNerdFontMono-Bold.ttf',
      },
    ],
  },
  {
    id: 'cascadia-code-nf',
    label: 'CaskaydiaCove Nerd Font (Cascadia)',
    fontFamily: 'CaskaydiaCove Nerd Font Mono',
    description: 'Cascadia Code with Nerd Font icons',
    files: [
      {
        weight: '400',
        filename: 'CaskaydiaCoveNerdFontMono-Regular.ttf',
        url: 'https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v3.3.0/patched-fonts/CascadiaCode/Regular/CaskaydiaCoveNerdFontMono-Regular.ttf',
      },
      {
        weight: '700',
        filename: 'CaskaydiaCoveNerdFontMono-Bold.ttf',
        url: 'https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v3.3.0/patched-fonts/CascadiaCode/Bold/CaskaydiaCoveNerdFontMono-Bold.ttf',
      },
    ],
  },
  {
    id: 'meslo-lgs-nf',
    label: 'MesloLGS Nerd Font',
    fontFamily: 'MesloLGS Nerd Font Mono',
    description: 'MesloLGS with Nerd Font icons (Powerlevel10k / Starship)',
    files: [
      {
        weight: '400',
        filename: 'MesloLGSNerdFontMono-Regular.ttf',
        url: 'https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v3.3.0/patched-fonts/Meslo/S/Regular/MesloLGSNerdFontMono-Regular.ttf',
      },
      {
        weight: '700',
        filename: 'MesloLGSNerdFontMono-Bold.ttf',
        url: 'https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v3.3.0/patched-fonts/Meslo/S/Bold/MesloLGSNerdFontMono-Bold.ttf',
      },
    ],
  },
  {
    id: 'hack-nf',
    label: 'Hack Nerd Font',
    fontFamily: 'Hack Nerd Font Mono',
    description: 'Hack with Nerd Font icons',
    files: [
      {
        weight: '400',
        filename: 'HackNerdFontMono-Regular.ttf',
        url: 'https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v3.3.0/patched-fonts/Hack/Regular/HackNerdFontMono-Regular.ttf',
      },
      {
        weight: '700',
        filename: 'HackNerdFontMono-Bold.ttf',
        url: 'https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v3.3.0/patched-fonts/Hack/Bold/HackNerdFontMono-Bold.ttf',
      },
    ],
  },
  {
    id: 'ibm-plex-mono',
    label: 'IBM Plex Mono',
    fontFamily: 'IBM Plex Mono',
    description: 'IBM Plex Mono (Regular & Bold)',
    files: [
      {
        weight: '400',
        filename: 'IBMPlexMono-Regular.ttf',
        url: 'https://raw.githubusercontent.com/google/fonts/main/ofl/ibmplexmono/IBMPlexMono-Regular.ttf',
      },
      {
        weight: '700',
        filename: 'IBMPlexMono-Bold.ttf',
        url: 'https://raw.githubusercontent.com/google/fonts/main/ofl/ibmplexmono/IBMPlexMono-Bold.ttf',
      },
    ],
  },
  {
    id: 'd2coding',
    label: 'D2Coding (Korean)',
    fontFamily: 'D2Coding',
    description: 'NAVER D2Coding monospace for Korean & English',
    files: [
      {
        weight: '400',
        filename: 'D2Coding.woff',
        url: 'https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_three@1.0/D2Coding.woff',
      },
    ],
  },
  {
    id: 'iosevka-nf',
    label: 'Iosevka Nerd Font',
    fontFamily: 'Iosevka Nerd Font Mono',
    description: 'Narrow monospace (fits more columns on mobile)',
    files: [
      {
        weight: '400',
        filename: 'IosevkaNerdFontMono-Regular.ttf',
        url: 'https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v3.3.0/patched-fonts/Iosevka/IosevkaNerdFontMono-Regular.ttf',
      },
      {
        weight: '700',
        filename: 'IosevkaNerdFontMono-Bold.ttf',
        url: 'https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v3.3.0/patched-fonts/Iosevka/IosevkaNerdFontMono-Bold.ttf',
      },
    ],
  },
  {
    id: 'victor-mono-nf',
    label: 'Victor Mono Nerd Font',
    fontFamily: 'VictorMono Nerd Font Mono',
    description: 'Crisp narrow monospace with Nerd Font icons',
    files: [
      {
        weight: '400',
        filename: 'VictorMonoNerdFontMono-Regular.ttf',
        url: 'https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v3.3.0/patched-fonts/VictorMono/Regular/VictorMonoNerdFontMono-Regular.ttf',
      },
      {
        weight: '700',
        filename: 'VictorMonoNerdFontMono-Bold.ttf',
        url: 'https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v3.3.0/patched-fonts/VictorMono/Bold/VictorMonoNerdFontMono-Bold.ttf',
      },
    ],
  },
  {
    id: 'geist-mono',
    label: 'Geist Mono',
    fontFamily: 'Geist Mono',
    description: 'Vercel Geist Mono developer font',
    files: [
      {
        weight: '400',
        filename: 'GeistMono-Regular.woff2',
        url: 'https://raw.githubusercontent.com/vercel/geist-font/main/packages/next/dist/fonts/geist-mono/GeistMono-Regular.woff2',
      },
      {
        weight: '700',
        filename: 'GeistMono-Bold.woff2',
        url: 'https://raw.githubusercontent.com/vercel/geist-font/main/packages/next/dist/fonts/geist-mono/GeistMono-Bold.woff2',
      },
    ],
  },
  {
    id: '3270-nf',
    label: '3270 Nerd Font (Retro)',
    fontFamily: '3270 Nerd Font Mono',
    description: 'IBM 3270 mainframe terminal font',
    files: [
      {
        weight: '400',
        filename: '3270NerdFontMono-Regular.ttf',
        url: 'https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v3.3.0/patched-fonts/3270/Regular/3270NerdFontMono-Regular.ttf',
      },
    ],
  },
  {
    id: 'terminess-nf',
    label: 'Terminess Nerd Font (Pixel)',
    fontFamily: 'Terminess Nerd Font Mono',
    description: 'Classic Terminus bitmap-style terminal font',
    files: [
      {
        weight: '400',
        filename: 'TerminessNerdFontMono-Regular.ttf',
        url: 'https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v3.3.0/patched-fonts/Terminus/TerminessNerdFontMono-Regular.ttf',
      },
      {
        weight: '700',
        filename: 'TerminessNerdFontMono-Bold.ttf',
        url: 'https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v3.3.0/patched-fonts/Terminus/TerminessNerdFontMono-Bold.ttf',
      },
    ],
  },
  {
    id: 'fantasque-sans-mono-nf',
    label: 'Fantasque Sans Mono NF',
    fontFamily: 'FantasqueSansM Nerd Font Mono',
    description: 'Playful curved monospace with Nerd Font icons',
    files: [
      {
        weight: '400',
        filename: 'FantasqueSansMNerdFontMono-Regular.ttf',
        url: 'https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v3.3.0/patched-fonts/FantasqueSansMono/Regular/FantasqueSansMNerdFontMono-Regular.ttf',
      },
      {
        weight: '700',
        filename: 'FantasqueSansMNerdFontMono-Bold.ttf',
        url: 'https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v3.3.0/patched-fonts/FantasqueSansMono/Bold/FantasqueSansMNerdFontMono-Bold.ttf',
      },
    ],
  },
  {
    id: 'galmuri11',
    label: 'Galmuri11 (Korean Pixel)',
    fontFamily: 'Galmuri11',
    description: 'Retro Korean pixel font (pairs well with Terminess / 3270)',
    files: [
      {
        weight: '400',
        filename: 'Galmuri11.woff2',
        url: 'https://raw.githubusercontent.com/quiple/galmuri/main/dist/Galmuri11.woff2',
      },
      {
        weight: '700',
        filename: 'Galmuri11-Bold.woff2',
        url: 'https://raw.githubusercontent.com/quiple/galmuri/main/dist/Galmuri11-Bold.woff2',
      },
    ],
  },
  {
    id: 'noto-sans-mono',
    label: 'Noto Sans Mono',
    fontFamily: 'Noto Sans Mono',
    description: 'Google Noto Sans Mono (Latin, Cyrillic, Greek, Vietnamese)',
    files: [
      {
        weight: '400 700',
        filename: 'NotoSansMono-Variable.ttf',
        url: 'https://raw.githubusercontent.com/google/fonts/main/ofl/notosansmono/NotoSansMono%5Bwdth%2Cwght%5D.ttf',
      },
    ],
  },
  {
    id: 'biz-udgothic',
    label: 'BIZ UDGothic (Japanese)',
    fontFamily: 'BIZ UDGothic',
    description: 'Morisawa BIZ UDGothic monospace for Japanese',
    files: [
      {
        weight: '400',
        filename: 'BIZUDGothic-Regular.ttf',
        url: 'https://raw.githubusercontent.com/google/fonts/main/ofl/bizudgothic/BIZUDGothic-Regular.ttf',
      },
      {
        weight: '700',
        filename: 'BIZUDGothic-Bold.ttf',
        url: 'https://raw.githubusercontent.com/google/fonts/main/ofl/bizudgothic/BIZUDGothic-Bold.ttf',
      },
    ],
  },
  {
    id: 'noto-sans-mono-cjk-sc',
    label: 'Noto Sans Mono CJK SC (Chinese)',
    fontFamily: 'Noto Sans Mono CJK SC',
    description: 'Simplified Chinese CJK monospace (~16 MB)',
    files: [
      {
        weight: '400',
        filename: 'NotoSansMonoCJKsc-Regular.otf',
        url: 'https://raw.githubusercontent.com/notofonts/noto-cjk/main/Sans/Mono/NotoSansMonoCJKsc-Regular.otf',
      },
    ],
  },
  {
    id: 'noto-sans-mono-cjk-tc',
    label: 'Noto Sans Mono CJK TC (Chinese)',
    fontFamily: 'Noto Sans Mono CJK TC',
    description: 'Traditional Chinese CJK monospace (~16 MB)',
    files: [
      {
        weight: '400',
        filename: 'NotoSansMonoCJKtc-Regular.otf',
        url: 'https://raw.githubusercontent.com/notofonts/noto-cjk/main/Sans/Mono/NotoSansMonoCJKtc-Regular.otf',
      },
    ],
  },
  {
    id: 'noto-sans-arabic',
    label: 'Noto Sans Arabic',
    fontFamily: 'Noto Sans Arabic',
    description: 'Google Noto Sans Arabic fallback font',
    files: [
      {
        weight: '400 700',
        filename: 'NotoSansArabic-Variable.ttf',
        url: 'https://raw.githubusercontent.com/google/fonts/main/ofl/notosansarabic/NotoSansArabic%5Bwdth%2Cwght%5D.ttf',
      },
    ],
  },
];

function getFontById(id) {
  return DOWNLOADABLE_FONTS.find((f) => f.id === id) || null;
}

function isFontDownloaded(font) {
  const dir = path.join(FONTS_DIR, font.id);
  return font.files.every((file) => fs.existsSync(path.join(dir, file.filename)));
}

function serializeFont(font) {
  return {
    id: font.id,
    label: font.label,
    fontFamily: font.fontFamily,
    description: font.description,
    downloaded: isFontDownloaded(font),
    files: font.files.map((f) => ({ weight: f.weight, filename: f.filename })),
  };
}

loadProxies();

// Session store
const SESSIONS_FILE = process.env.SESSIONS_FILE || path.join(__dirname, 'config', 'sessions.json');
const SESSION_HISTORY_FILE =
  process.env.SESSION_HISTORY_FILE || path.join(__dirname, 'config', 'session-history.json');
const MAX_SESSION_HISTORY = 30;
const sessions = new Map();
let sessionHistory = [];
let isShuttingDown = false;
let isRestoringSessions = false;

function loadSessionHistory() {
  if (!fs.existsSync(SESSION_HISTORY_FILE)) {
    sessionHistory = [];
    return;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(SESSION_HISTORY_FILE, 'utf8'));
    if (!Array.isArray(parsed)) {
      sessionHistory = [];
      return;
    }
    sessionHistory = parsed
      .filter((item) => item && typeof item === 'object' && typeof item.cwd === 'string' && item.cwd.trim())
      .map((item) => ({
        id: typeof item.id === 'string' && /^[a-f0-9]{12}$/.test(item.id)
          ? item.id
          : crypto.randomBytes(6).toString('hex'),
        title: typeof item.title === 'string' ? item.title.trim() : '',
        cwd: item.cwd.trim(),
        lastUsedAt: typeof item.lastUsedAt === 'string' ? item.lastUsedAt : new Date().toISOString(),
      }))
      .slice(0, MAX_SESSION_HISTORY);
  } catch {
    sessionHistory = [];
  }
}

function saveSessionHistory() {
  try {
    fs.mkdirSync(path.dirname(SESSION_HISTORY_FILE), { recursive: true });
    fs.writeFileSync(SESSION_HISTORY_FILE, JSON.stringify(sessionHistory, null, 2), 'utf8');
  } catch {}
}

function recordSessionHistory(title, cwd) {
  const cleanCwd = typeof cwd === 'string' ? cwd.trim() : '';
  const cleanTitle = (typeof title === 'string' ? title.trim() : '') || path.basename(cleanCwd) || cleanCwd;
  if (!cleanCwd) return;
  const existingIdx = sessionHistory.findIndex(
    (item) => item.title === cleanTitle && item.cwd === cleanCwd
  );
  const id = existingIdx >= 0
    ? sessionHistory[existingIdx].id
    : crypto.randomBytes(6).toString('hex');
  if (existingIdx >= 0) {
    sessionHistory.splice(existingIdx, 1);
  }
  sessionHistory.unshift({
    id,
    title: cleanTitle,
    cwd: cleanCwd,
    lastUsedAt: new Date().toISOString(),
  });
  if (sessionHistory.length > MAX_SESSION_HISTORY) {
    sessionHistory = sessionHistory.slice(0, MAX_SESSION_HISTORY);
  }
  saveSessionHistory();
}

loadSessionHistory();

function resolveSessionSaveCwd(session, captureLiveCwd = false) {
  if (captureLiveCwd) {
    try {
      const candidate = getSessionCandidateCwds(session)[0];
      if (candidate) {
        return resolveSafeDir(candidate);
      }
    } catch {}
  }
  return session.cwd;
}

function saveSessionsState(captureLiveCwd = false) {
  if (isRestoringSessions) return;
  try {
    const list = [];
    for (const s of sessions.values()) {
      if (s.status !== 'running') continue;
      list.push({
        id: s.id,
        title: s.title,
        cwd: resolveSessionSaveCwd(s, captureLiveCwd),
        cols: s.cols,
        rows: s.rows,
      });
      if (list.length >= 20) break;
    }
    fs.mkdirSync(path.dirname(SESSIONS_FILE), { recursive: true });
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify(list, null, 2), 'utf8');
  } catch {}
}

function restoreSessions() {
  if (!fs.existsSync(SESSIONS_FILE)) return;
  let saved;
  try {
    saved = JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf8'));
  } catch {
    return;
  }
  if (!Array.isArray(saved) || saved.length === 0) return;

  isRestoringSessions = true;
  try {
    for (const entry of saved.slice(0, 20)) {
      if (!entry || typeof entry !== 'object') continue;
      let cwd;
      try {
        cwd = resolveSafeDir(entry.cwd);
      } catch {
        cwd = resolveSafeDir(getDefaultCwd());
      }
      const preferredId =
        typeof entry.id === 'string' && /^[a-f0-9]{12}$/.test(entry.id) && !sessions.has(entry.id)
          ? entry.id
          : undefined;
      try {
        createPtySession({
          id: preferredId,
          cwd,
          title: typeof entry.title === 'string' ? entry.title : '',
          cols: entry.cols,
          rows: entry.rows,
        });
      } catch {}
    }
  } finally {
    isRestoringSessions = false;
  }
  if (!fs.existsSync(SESSION_HISTORY_FILE) && sessions.size > 0) {
    const restored = Array.from(sessions.values()).reverse();
    for (const s of restored) {
      recordSessionHistory(s.title, s.cwd);
    }
  }
  saveSessionsState(false);
}

function serializeSession(s) {
  return {
    id: s.id,
    title: s.title,
    mode: s.mode,
    cwd: s.cwd,
    status: s.status,
    createdAt: s.createdAt,
    exitCode: s.exitCode,
    platform: process.platform,
    shell: s.shellName || '',
  };
}

function updateSessionTerminalModes(session, text) {
  const combined = (session.modeScanTail || '') + text;
  const re = /\x1b(?:\[\?([0-9;]+)([hl])|c)/g;
  let match;
  let lastMatchEnd = 0;
  while ((match = re.exec(combined)) !== null) {
    lastMatchEnd = re.lastIndex;
    if (match[0] === '\x1bc') {
      session.bracketedPaste = false;
      continue;
    }
    const params = match[1].split(';');
    if (params.includes('2004')) {
      session.bracketedPaste = match[2] === 'h';
    }
  }
  const tailStart = combined.lastIndexOf('\x1b');
  session.modeScanTail =
    tailStart >= lastMatchEnd && combined.length - tailStart <= 32
      ? combined.slice(tailStart)
      : '';
}

function appendHistory(session, text) {
  updateSessionTerminalModes(session, text);
  session.seq += 1;
  const bytes = Buffer.byteLength(text, 'utf8');
  session.history.push({ seq: session.seq, data: text, bytes });
  session.historyBytes += bytes;
  while (session.historyBytes > MAX_HISTORY_BYTES && session.history.length > 1) {
    const removed = session.history.shift();
    session.historyBytes -= removed.bytes;
  }
}

function trimReplay(data) {
  if (!data || data.length <= MAX_REPLAY_CHARS) return data || '';
  let tail = data.slice(data.length - MAX_REPLAY_CHARS);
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

function broadcast(session, payload) {
  const msg = JSON.stringify(payload);
  for (const ws of session.clients) {
    if (ws.readyState === 1) {
      ws.send(msg);
    }
  }
}

let cachedPythonBin = null;

function resolvePythonBin() {
  if (cachedPythonBin) return cachedPythonBin;
  const envPy = process.env.POCKET_AGENT_PYTHON;
  if (envPy) {
    cachedPythonBin = envPy;
    return cachedPythonBin;
  }
  const localCandidates = IS_WIN
    ? [
        path.join(__dirname, '.bin', 'venv', 'Scripts', 'python.exe'),
        path.join(__dirname, '.bin', 'python', 'python.exe'),
      ]
    : [path.join(__dirname, '.bin', 'python', 'bin', 'python3')];
  for (const cand of localCandidates) {
    if (fs.existsSync(cand)) {
      cachedPythonBin = cand;
      return cachedPythonBin;
    }
  }
  if (!IS_WIN) {
    cachedPythonBin = 'python3';
    return cachedPythonBin;
  }
  const pyCheck = 'import sys; sys.version_info >= (3, 8) or sys.exit(1); print(sys.executable)';
  for (const candidate of ['python3', 'python', 'py']) {
    try {
      const args = candidate === 'py' ? ['-3', '-c', pyCheck] : ['-c', pyCheck];
      const out = execFileSync(candidate, args, {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
        timeout: 1500,
        windowsHide: true,
      }).trim();
      const resolved = out.split(/\r?\n/).pop()?.trim();
      if (resolved && fs.existsSync(resolved)) {
        cachedPythonBin = resolved;
        return cachedPythonBin;
      }
    } catch {}
  }
  cachedPythonBin = 'python';
  return cachedPythonBin;
}

function detectShellCommand() {
  const override = process.env.POCKET_AGENT_SHELL;
  if (override) {
    const base = path.basename(override).toLowerCase();
    if (IS_WIN) {
      if (base === 'powershell' || base === 'powershell.exe' || base === 'pwsh' || base === 'pwsh.exe') {
        return { shell: override, args: ['-NoLogo'] };
      }
      return { shell: override, args: [] };
    }
    if (base === 'zsh' || base === 'bash') return { shell: override, args: ['-l'] };
    if (base === 'fish') return { shell: override, args: ['--login'] };
    return { shell: override, args: [] };
  }

  if (IS_WIN) {
    try {
      execFileSync('where.exe', ['pwsh.exe'], { stdio: 'ignore', timeout: 1000, windowsHide: true });
      return { shell: 'pwsh.exe', args: ['-NoLogo'] };
    } catch {}
    return { shell: 'powershell.exe', args: ['-NoLogo'] };
  }

  const posixShell = process.env.SHELL || '/bin/zsh';
  const base = path.basename(posixShell).toLowerCase();
  if (base === 'zsh' || base === 'bash') return { shell: posixShell, args: ['-l'] };
  if (base === 'fish') return { shell: posixShell, args: ['--login'] };
  return { shell: posixShell, args: [] };
}

function sendPtyMessage(session, message) {
  if (!session || session.status !== 'running' || !session.proc?.stdin?.writable) {
    return;
  }
  try {
    session.proc.stdin.write(JSON.stringify(message) + '\n');
  } catch {}
}

function createPtySession({ cwd, title, cols = 120, rows = 36, id: preferredId }) {
  const safeCwd = resolveSafeDir(cwd);
  const safeMode = 'shell';
  const id =
    typeof preferredId === 'string' && /^[a-f0-9]{12}$/.test(preferredId) && !sessions.has(preferredId)
      ? preferredId
      : crypto.randomBytes(6).toString('hex');
  const { shell, args } = detectShellCommand();
  const shellName = path.basename(shell) || 'shell';
  const sessionTitle =
    (typeof title === 'string' && title.trim()) ||
    `${shellName} · ${path.basename(safeCwd) || safeCwd}`;

  const envPath = IS_WIN
    ? process.env.PATH || ''
    : `${path.join(HOME_DIR, '.local/bin')}:/opt/homebrew/bin:/usr/local/bin:${process.env.PATH || '/usr/bin:/bin'}`;

  const initCols = Math.max(20, Math.min(Number(cols) || 120, 400));
  const initRows = Math.max(10, Math.min(Number(rows) || 36, 200));

  const ptyEnv = {
    ...process.env,
    PATH: envPath,
    TERM: 'xterm-256color',
    COLORTERM: 'truecolor',
    LANG: process.env.LANG || 'en_US.UTF-8',
  };
  if (!IS_WIN) {
    ptyEnv.HOME = HOME_DIR;
  }

  const proc = spawn(
    resolvePythonBin(),
    [path.join(__dirname, 'pty', 'pty_helper.py')],
    {
      cwd: safeCwd,
      windowsHide: true,
      env: {
        ...process.env,
        PYTHONUTF8: '1',
        PYTHONUNBUFFERED: '1',
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    }
  );

  const session = {
    id,
    title: sessionTitle,
    mode: safeMode,
    cwd: safeCwd,
    shellName,
    status: 'running',
    createdAt: new Date().toISOString(),
    exitCode: null,
    cols: initCols,
    rows: initRows,
    proc,
    history: [],
    historyBytes: 0,
    seq: 0,
    clients: new Set(),
    bracketedPaste: false,
    modeScanTail: '',
  };

  const stdoutDecoder = new StringDecoder('utf8');
  const stderrDecoder = new StringDecoder('utf8');
  let stdoutLineBuf = '';
  let pendingOutput = '';
  let flushTimer = null;

  function flushOutput() {
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    if (!pendingOutput) return;
    const chunk = pendingOutput;
    pendingOutput = '';
    appendHistory(session, chunk);
    broadcast(session, { type: 'output', seq: session.seq, data: chunk });
  }

  function queueOutput(text) {
    if (!text) return;
    pendingOutput += text;
    if (pendingOutput.length >= 16384) {
      flushOutput();
    } else if (!flushTimer) {
      flushTimer = setTimeout(flushOutput, 8);
    }
  }

  function finishSession(exitCode) {
    if (session.status === 'exited') return;
    const tail = stdoutDecoder.end() + stderrDecoder.end();
    if (tail) {
      pendingOutput += tail;
    }
    flushOutput();
    session.status = 'exited';
    session.exitCode = exitCode ?? 0;
    broadcast(session, {
      type: 'status',
      status: session.status,
      exitCode: session.exitCode,
    });
    sessions.delete(session.id);
    if (!isShuttingDown) saveSessionsState(false);
    setTimeout(() => {
      for (const ws of session.clients) {
        try {
          ws.close(1000, 'Session exited');
        } catch {}
      }
    }, 100);
  }

  proc.stdout.setEncoding('utf8');
  proc.stdout.on('data', (chunk) => {
    stdoutLineBuf += chunk;
    while (true) {
      const nl = stdoutLineBuf.indexOf('\n');
      if (nl === -1) break;
      const line = stdoutLineBuf.slice(0, nl).trim();
      stdoutLineBuf = stdoutLineBuf.slice(nl + 1);
      if (!line) continue;
      let msg;
      try {
        msg = JSON.parse(line);
      } catch {
        continue;
      }
      if (msg.type === 'data' && typeof msg.data === 'string') {
        queueOutput(stdoutDecoder.write(Buffer.from(msg.data, 'base64')));
      } else if (msg.type === 'error' && msg.message) {
        queueOutput(`\r\n[pty error] ${msg.message}\r\n`);
      } else if (msg.type === 'exit') {
        finishSession(typeof msg.exitCode === 'number' ? msg.exitCode : 0);
      }
    }
  });

  proc.stderr.on('data', (chunk) => {
    queueOutput(stderrDecoder.write(chunk));
  });

  proc.on('exit', (code, signal) => {
    finishSession(code ?? (signal ? 128 : 0));
  });

  proc.on('error', (err) => {
    queueOutput(`\r\n[pty error] ${err.message}\r\n`);
    finishSession(1);
  });

  sendPtyMessage(session, {
    type: 'init',
    shell,
    args,
    cwd: safeCwd,
    cols: initCols,
    rows: initRows,
    env: ptyEnv,
  });

  sessions.set(id, session);
  if (!isRestoringSessions) {
    saveSessionsState(false);
    recordSessionHistory(session.title, session.cwd);
  }
  return session;
}

function killSession(session) {
  if (session.status === 'running' && session.proc && !session.proc.killed) {
    sendPtyMessage(session, { type: 'kill' });
    setTimeout(() => {
      if (session.status === 'running' && !session.proc.killed) {
        try {
          session.proc.kill('SIGTERM');
        } catch {}
      }
    }, 500);
    setTimeout(() => {
      if (session.status === 'running' && !session.proc.killed) {
        try {
          session.proc.kill('SIGKILL');
        } catch {}
      }
    }, 2000);
  }
  for (const ws of session.clients) {
    try {
      ws.close(1000, 'Session closed');
    } catch {}
  }
  sessions.delete(session.id);
  if (!isShuttingDown) saveSessionsState(false);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  // Static & vendor files
  const staticAsset = STATIC_FILES.get(pathname) || VENDOR_FILES.get(pathname);
  if (req.method === 'GET' && staticAsset) {
    if (!fs.existsSync(staticAsset.file)) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': staticAsset.type,
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(staticAsset.file).pipe(res);
    return;
  }

  if (req.method === 'GET' && pathname.startsWith('/locales/') && pathname.endsWith('.json')) {
    const code = pathname.slice('/locales/'.length, -'.json'.length);
    if (!/^[a-zA-Z0-9_-]{2,16}$/.test(code)) {
      res.writeHead(400);
      res.end('Invalid locale');
      return;
    }
    const localeFile = path.join(__dirname, 'public/locales', `${code}.json`);
    if (!fs.existsSync(localeFile)) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(localeFile).pipe(res);
    return;
  }

  if (req.method === 'GET' && pathname === '/api/locales') {
    const localesDir = path.join(__dirname, 'public/locales');
    const locales = [];
    if (fs.existsSync(localesDir)) {
      for (const entry of fs.readdirSync(localesDir)) {
        if (!entry.endsWith('.json')) continue;
        const code = entry.slice(0, -'.json'.length);
        let name = code;
        try {
          const parsed = JSON.parse(fs.readFileSync(path.join(localesDir, entry), 'utf8'));
          if (parsed?._meta?.name) name = String(parsed._meta.name);
        } catch {}
        locales.push({ code, name });
      }
    }
    locales.sort((a, b) => {
      if (a.code === 'en') return -1;
      if (b.code === 'en') return 1;
      return a.code.localeCompare(b.code);
    });
    return sendJson(res, 200, { locales });
  }

  // Auth endpoints
  if (req.method === 'GET' && pathname === '/api/auth/status') {
    return sendJson(res, 200, { authenticated: isAuthenticated(req) });
  }

  if (req.method === 'POST' && pathname === '/api/login') {
    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      return sendJson(res, 429, {
        error: '로그인 시도가 너무 많습니다. 5분 후 다시 시도하세요.',
      });
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      return sendJson(res, err.status || 400, { error: err.message });
    }
    if (!verifyPassword(body.password)) {
      recordLoginFailure(ip);
      return sendJson(res, 401, { error: '비밀번호가 올바르지 않습니다.' });
    }
    clearLoginFailures(ip);
    const token = signToken({ exp: Date.now() + SESSION_TTL_MS });
    return sendJson(
      res,
      200,
      { ok: true },
      { 'Set-Cookie': makeCookieHeader(req, token, Math.floor(SESSION_TTL_MS / 1000)) }
    );
  }

  if (req.method === 'POST' && pathname === '/api/logout') {
    return sendJson(
      res,
      200,
      { ok: true },
      { 'Set-Cookie': makeCookieHeader(req, '', 0) }
    );
  }

  // Protected API routes
  if (pathname.startsWith('/api/')) {
    if (!isAuthenticated(req)) {
      return sendJson(res, 401, { error: 'Unauthorized' });
    }

    if (req.method === 'POST' && pathname === '/api/upload') {
      const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
      const chunks = [];
      let totalBytes = 0;
      let aborted = false;

      req.on('data', (chunk) => {
        if (aborted) return;
        totalBytes += chunk.length;
        if (totalBytes > MAX_UPLOAD_BYTES) {
          aborted = true;
          sendJson(res, 413, { error: 'File too large (max 25MB)' });
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });

      req.on('end', () => {
        if (aborted) return;
        try {
          const rawName = decodeURIComponent(String(req.headers['x-file-name'] || 'upload.bin'));
          const safeName = path.basename(rawName).replace(/[\x00/\\]/g, '_') || 'upload.bin';
          const rawRel = req.headers['x-rel-path']
            ? decodeURIComponent(String(req.headers['x-rel-path']))
            : safeName;
          const relParts = rawRel
            .split(/[/\\]+/)
            .filter((p) => p && p !== '.' && p !== '..');
          const safeRel = relParts.length > 0 ? path.join(...relParts) : safeName;

          const rawBatch = String(req.headers['x-batch-id'] || '').replace(/[^a-zA-Z0-9_-]/g, '');
          const batchId = rawBatch || `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
          const batchDir = path.join(UPLOAD_BASE_DIR, batchId);
          const targetPath = path.resolve(batchDir, safeRel);

          if (!targetPath.startsWith(batchDir + path.sep)) {
            return sendJson(res, 403, { error: 'Invalid upload path' });
          }

          fs.mkdirSync(path.dirname(targetPath), { recursive: true });
          const buf = Buffer.concat(chunks);
          fs.writeFileSync(targetPath, buf);

          return sendJson(res, 201, {
            path: targetPath,
            batchDir,
            name: safeName,
            size: buf.length,
          });
        } catch (err) {
          return sendJson(res, 400, { error: err.message });
        }
      });

      req.on('error', () => {
        if (!res.headersSent) sendJson(res, 400, { error: 'Upload failed' });
      });
      return;
    }

function getProcessCwd(pid) {
  if (!pid || IS_WIN) return null;
  try {
    if (process.platform === 'linux') {
      return fs.readlinkSync(`/proc/${pid}/cwd`);
    }
    if (process.platform === 'darwin') {
      const out = execFileSync('lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn'], {
        encoding: 'utf8',
        timeout: 500,
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      for (const line of out.split(/\r?\n/)) {
        if (line.startsWith('n') && line.length > 1) {
          return line.slice(1);
        }
      }
    }
  } catch {}
  return null;
}

function getChildPids(pid) {
  if (!pid || IS_WIN) return [];
  try {
    const out = execFileSync('pgrep', ['-P', String(pid)], {
      encoding: 'utf8',
      timeout: 500,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return out
      .trim()
      .split(/\s+/)
      .map((s) => Number(s))
      .filter((n) => Number.isInteger(n) && n > 0);
  } catch {
    return [];
  }
}

function getSessionCandidateCwds(session) {
  const candidates = [];
  const pushUnique = (dir) => {
    if (dir && !candidates.includes(dir)) candidates.push(dir);
  };

  if (session && session.status === 'running' && session.proc?.pid) {
    const bridgeChildren = getChildPids(session.proc.pid);
    const shellPid = bridgeChildren[0];
    if (shellPid) {
      for (const subPid of getChildPids(shellPid)) {
        pushUnique(getProcessCwd(subPid));
      }
      pushUnique(getProcessCwd(shellPid));
    }
  }

  pushUnique(session?.cwd);
  pushUnique(process.cwd());
  return candidates;
}

    if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/api/file') {
      try {
        let rawPath = (url.searchParams.get('path') || '').trim();
        const sessionId = url.searchParams.get('sessionId') || '';
        const forceDownload = url.searchParams.get('download') === '1';

        if (
          rawPath.length >= 2 &&
          ((rawPath.startsWith('"') && rawPath.endsWith('"')) ||
            (rawPath.startsWith("'") && rawPath.endsWith("'")) ||
            (rawPath.startsWith('`') && rawPath.endsWith('`')))
        ) {
          rawPath = rawPath.slice(1, -1).trim();
        }
        const wasFileUrl = /^file:\/\//i.test(rawPath);
        if (wasFileUrl) {
          if (/^file:\/\/\/[a-zA-Z]:[\\/]/i.test(rawPath)) {
            rawPath = rawPath.slice(8);
          } else {
            rawPath = rawPath.slice(7);
          }
          try { rawPath = decodeURIComponent(rawPath); } catch {}
        } else if (!/^[a-zA-Z]:\\/.test(rawPath)) {
          rawPath = rawPath.replace(/\\ /g, ' ');
        }
        rawPath = rawPath.replace(/#L\d+(?:-L?\d+)?$/i, '').replace(/:\d+(?::\d+)?$/, '');
        if (!rawPath) {
          return sendJson(res, 400, { error: 'Missing path' });
        }

        const session = sessionId ? sessions.get(sessionId) : null;
        const resolveFromRaw = (candidateRaw) => {
          const expanded = candidateRaw.startsWith('~')
            ? path.join(HOME_DIR, candidateRaw.slice(1))
            : candidateRaw;
          if (path.isAbsolute(expanded)) {
            return path.resolve(expanded);
          }
          const candidateBases = getSessionCandidateCwds(session);
          let out = path.resolve(candidateBases[0], expanded);
          for (const base of candidateBases) {
            const candidate = path.resolve(base, expanded);
            if (fs.existsSync(candidate)) {
              out = candidate;
              break;
            }
          }
          return out;
        };

        let resolved = resolveFromRaw(rawPath);
        if (!wasFileUrl && rawPath.includes('%') && !fs.existsSync(resolved)) {
          try {
            const decoded = decodeURIComponent(rawPath);
            if (decoded !== rawPath) {
              const decodedResolved = resolveFromRaw(decoded);
              if (fs.existsSync(decodedResolved)) {
                resolved = decodedResolved;
              }
            }
          } catch {}
        }

        if (!fs.existsSync(resolved)) {
          return sendJson(res, 404, { error: 'File not found' });
        }
        const real = fs.realpathSync(resolved);
        const allowedFile = getAllowedFileBases().some((base) => isWithinDir(real, base));
        if (!allowedFile) {
          return sendJson(res, 403, { error: 'Path must stay inside home, upload, or temp directory' });
        }
        const stat = fs.statSync(real);
        if (!stat.isFile()) {
          return sendJson(res, 400, { error: 'Not a regular file' });
        }

        const ext = path.extname(real).toLowerCase();
        const inlineMimeMap = {
          '.png': 'image/png',
          '.jpg': 'image/jpeg',
          '.jpeg': 'image/jpeg',
          '.gif': 'image/gif',
          '.webp': 'image/webp',
          '.svg': 'image/svg+xml',
          '.ico': 'image/x-icon',
          '.pdf': 'application/pdf',
          '.html': 'text/html; charset=utf-8',
          '.htm': 'text/html; charset=utf-8',
          '.txt': 'text/plain; charset=utf-8',
          '.md': 'text/plain; charset=utf-8',
          '.json': 'application/json; charset=utf-8',
          '.js': 'text/plain; charset=utf-8',
          '.mjs': 'text/plain; charset=utf-8',
          '.cjs': 'text/plain; charset=utf-8',
          '.ts': 'text/plain; charset=utf-8',
          '.tsx': 'text/plain; charset=utf-8',
          '.jsx': 'text/plain; charset=utf-8',
          '.css': 'text/plain; charset=utf-8',
          '.py': 'text/plain; charset=utf-8',
          '.sh': 'text/plain; charset=utf-8',
          '.zsh': 'text/plain; charset=utf-8',
          '.bash': 'text/plain; charset=utf-8',
          '.yml': 'text/plain; charset=utf-8',
          '.yaml': 'text/plain; charset=utf-8',
          '.toml': 'text/plain; charset=utf-8',
          '.xml': 'text/plain; charset=utf-8',
          '.csv': 'text/plain; charset=utf-8',
          '.log': 'text/plain; charset=utf-8',
          '.env': 'text/plain; charset=utf-8',
          '.sql': 'text/plain; charset=utf-8',
          '.go': 'text/plain; charset=utf-8',
          '.rs': 'text/plain; charset=utf-8',
          '.java': 'text/plain; charset=utf-8',
          '.c': 'text/plain; charset=utf-8',
          '.cpp': 'text/plain; charset=utf-8',
          '.h': 'text/plain; charset=utf-8',
          '.mp3': 'audio/mpeg',
          '.wav': 'audio/wav',
          '.m4a': 'audio/mp4',
          '.ogg': 'audio/ogg',
          '.aac': 'audio/aac',
          '.flac': 'audio/flac',
          '.mp4': 'video/mp4',
          '.webm': 'video/webm',
          '.mov': 'video/quicktime',
          '.m4v': 'video/x-m4v',
        };
        const downloadMimeMap = {
          '.mkv': 'video/x-matroska',
          '.avi': 'video/x-msvideo',
          '.zip': 'application/zip',
          '.tar': 'application/x-tar',
          '.gz': 'application/gzip',
        };

        const inlineMime = inlineMimeMap[ext];
        const mime = inlineMime || downloadMimeMap[ext] || 'application/octet-stream';
        const dispType = !forceDownload && inlineMime ? 'inline' : 'attachment';
        const dispHeader = `${dispType}; filename*=UTF-8''${encodeURIComponent(path.basename(real))}`;
        const extraFileHeaders = {
          'X-Content-Type-Options': 'nosniff',
        };
        if (dispType === 'inline') {
          if (mime.startsWith('text/html')) {
            extraFileHeaders['Content-Security-Policy'] = 'sandbox allow-scripts';
          } else if (mime === 'image/svg+xml') {
            extraFileHeaders['Content-Security-Policy'] = 'sandbox';
          }
        }

        const rangeHeader = req.headers.range;
        if (rangeHeader && stat.size > 0) {
          const m = String(rangeHeader).trim().match(/^bytes=(\d*)-(\d*)$/);
          if (m && (m[1] || m[2])) {
            let start;
            let end;
            if (!m[1] && m[2]) {
              const suffixLen = Number(m[2]);
              start = suffixLen > 0 ? Math.max(0, stat.size - suffixLen) : stat.size;
              end = stat.size - 1;
            } else {
              start = Number(m[1]);
              end = m[2] ? Math.min(Number(m[2]), stat.size - 1) : stat.size - 1;
            }
            if (start >= 0 && start <= end && start < stat.size) {
              res.writeHead(206, {
                'Content-Type': mime,
                'Content-Range': `bytes ${start}-${end}/${stat.size}`,
                'Accept-Ranges': 'bytes',
                'Content-Length': end - start + 1,
                'Content-Disposition': dispHeader,
                'Cache-Control': 'no-store',
                ...extraFileHeaders,
              });
              if (req.method === 'HEAD') {
                res.end();
                return;
              }
              fs.createReadStream(real, { start, end }).pipe(res);
              return;
            }
            res.writeHead(416, {
              'Content-Range': `bytes */${stat.size}`,
              'Accept-Ranges': 'bytes',
            });
            res.end();
            return;
          }
        }

        res.writeHead(200, {
          'Content-Type': mime,
          'Accept-Ranges': 'bytes',
          'Content-Length': stat.size,
          'Content-Disposition': dispHeader,
          'Cache-Control': 'no-store',
          ...extraFileHeaders,
        });
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        fs.createReadStream(real).pipe(res);
        return;
      } catch (err) {
        return sendJson(res, err.status || 400, { error: err.message });
      }
    }

    if (req.method === 'GET' && pathname === '/api/dirs') {
      try {
        const requested = url.searchParams.get('path') || '';
        const showHidden = url.searchParams.get('hidden') === '1';
        const current = resolveSafeDir(requested);
        const parentCandidate = path.dirname(current);
        const parent = isWithinHome(parentCandidate) && parentCandidate !== current
          ? parentCandidate
          : null;

        const entries = fs.readdirSync(current, { withFileTypes: true });
        const dirs = entries
          .filter((e) => e.isDirectory() && (showHidden || !e.name.startsWith('.')))
          .map((e) => ({ name: e.name, path: path.join(current, e.name) }))
          .sort((a, b) => a.name.localeCompare(b.name));

        return sendJson(res, 200, { path: current, parent, dirs });
      } catch (err) {
        return sendJson(res, err.status || 400, { error: err.message });
      }
    }

    if (req.method === 'GET' && pathname === '/api/sessions') {
      return sendJson(res, 200, {
        sessions: Array.from(sessions.values()).map(serializeSession),
      });
    }

    if (req.method === 'POST' && pathname === '/api/sessions') {
      let body;
      try {
        body = await readJsonBody(req);
        const session = createPtySession(body);
        return sendJson(res, 201, { session: serializeSession(session) });
      } catch (err) {
        return sendJson(res, err.status || 400, { error: err.message });
      }
    }

    if (req.method === 'PUT' && pathname === '/api/sessions/reorder') {
      try {
        const body = await readJsonBody(req);
        if (!Array.isArray(body?.ids)) {
          return sendJson(res, 400, { error: 'Invalid ids array' });
        }
        const nextEntries = [];
        const seen = new Set();
        for (const id of body.ids) {
          if (typeof id === 'string' && sessions.has(id) && !seen.has(id)) {
            nextEntries.push([id, sessions.get(id)]);
            seen.add(id);
          }
        }
        for (const [id, session] of sessions.entries()) {
          if (!seen.has(id)) {
            nextEntries.push([id, session]);
          }
        }
        sessions.clear();
        for (const [id, session] of nextEntries) {
          sessions.set(id, session);
        }
        saveSessionsState(false);
        return sendJson(res, 200, {
          sessions: Array.from(sessions.values()).map(serializeSession),
        });
      } catch (err) {
        return sendJson(res, err.status || 400, { error: err.message });
      }
    }

    const deleteMatch = pathname.match(/^\/api\/sessions\/([a-f0-9]+)$/);
    if (req.method === 'DELETE' && deleteMatch) {
      const session = sessions.get(deleteMatch[1]);
      if (!session) {
        return sendJson(res, 404, { error: 'Session not found' });
      }
      killSession(session);
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'GET' && pathname === '/api/session-history') {
      return sendJson(res, 200, { history: sessionHistory });
    }

    if (req.method === 'DELETE' && pathname === '/api/session-history') {
      sessionHistory = [];
      saveSessionHistory();
      return sendJson(res, 200, { history: [] });
    }

    const deleteHistoryMatch = pathname.match(/^\/api\/session-history\/([a-f0-9]+)$/);
    if (req.method === 'DELETE' && deleteHistoryMatch) {
      const idx = sessionHistory.findIndex((item) => item.id === deleteHistoryMatch[1]);
      if (idx === -1) {
        return sendJson(res, 404, { error: 'History item not found' });
      }
      sessionHistory.splice(idx, 1);
      saveSessionHistory();
      return sendJson(res, 200, { history: sessionHistory });
    }

    if (req.method === 'GET' && pathname === '/api/settings') {
      return sendJson(res, 200, {
        defaultCwd: appSettings.defaultCwd || '',
        effectiveDefaultCwd: getDefaultCwd(),
      });
    }

    if (req.method === 'PUT' && pathname === '/api/settings') {
      try {
        const body = await readJsonBody(req);
        if (typeof body?.defaultCwd !== 'string') {
          return sendJson(res, 400, { error: 'Invalid defaultCwd' });
        }
        const trimmed = body.defaultCwd.trim();
        if (!trimmed) {
          appSettings.defaultCwd = '';
          saveAppSettings();
          return sendJson(res, 200, {
            defaultCwd: '',
            effectiveDefaultCwd: getDefaultCwd(),
          });
        }
        const resolved = resolveSafeDir(trimmed);
        appSettings.defaultCwd = resolved;
        saveAppSettings();
        return sendJson(res, 200, {
          defaultCwd: resolved,
          effectiveDefaultCwd: resolved,
        });
      } catch (err) {
        return sendJson(res, err.status || 400, { error: err.message });
      }
    }

    if (req.method === 'GET' && pathname === '/api/proxies') {
      return sendJson(res, 200, { proxies });
    }

    if (req.method === 'POST' && pathname === '/api/proxies') {
      let body;
      try {
        body = await readJsonBody(req);
        const validated = validateProxyInput(body);
        const proxy = {
          id: crypto.randomBytes(6).toString('hex'),
          ...validated,
          createdAt: new Date().toISOString(),
        };
        proxies.push(proxy);
        saveProxies();
        return sendJson(res, 201, { proxy });
      } catch (err) {
        return sendJson(res, err.status || 400, { error: err.message });
      }
    }

    if (req.method === 'PUT' && pathname === '/api/proxies/reorder') {
      try {
        const body = await readJsonBody(req);
        if (!Array.isArray(body?.ids)) {
          return sendJson(res, 400, { error: 'Invalid ids array' });
        }
        const byId = new Map(proxies.map((p) => [p.id, p]));
        const reordered = [];
        const seen = new Set();
        for (const id of body.ids) {
          if (typeof id === 'string' && byId.has(id) && !seen.has(id)) {
            reordered.push(byId.get(id));
            seen.add(id);
          }
        }
        for (const p of proxies) {
          if (!seen.has(p.id)) {
            reordered.push(p);
          }
        }
        proxies = reordered;
        saveProxies();
        return sendJson(res, 200, { proxies });
      } catch (err) {
        return sendJson(res, err.status || 400, { error: err.message });
      }
    }

    const proxyIdMatch = pathname.match(/^\/api\/proxies\/([a-f0-9]+)$/);
    if (req.method === 'PUT' && proxyIdMatch) {
      const idx = proxies.findIndex((p) => p.id === proxyIdMatch[1]);
      if (idx === -1) {
        return sendJson(res, 404, { error: 'Proxy rule not found' });
      }
      try {
        const body = await readJsonBody(req);
        const validated = validateProxyInput(body, proxies[idx].id);
        proxies[idx] = {
          ...proxies[idx],
          ...validated,
          updatedAt: new Date().toISOString(),
        };
        saveProxies();
        return sendJson(res, 200, { proxy: proxies[idx] });
      } catch (err) {
        return sendJson(res, err.status || 400, { error: err.message });
      }
    }

    if (req.method === 'DELETE' && proxyIdMatch) {
      const idx = proxies.findIndex((p) => p.id === proxyIdMatch[1]);
      if (idx === -1) {
        return sendJson(res, 404, { error: 'Proxy rule not found' });
      }
      proxies.splice(idx, 1);
      saveProxies();
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'GET' && pathname === '/api/fonts') {
      return sendJson(res, 200, {
        fonts: DOWNLOADABLE_FONTS.map(serializeFont),
      });
    }

    const downloadFontMatch = pathname.match(/^\/api\/fonts\/([a-z0-9-]+)\/download$/);
    if (req.method === 'POST' && downloadFontMatch) {
      const font = getFontById(downloadFontMatch[1]);
      if (!font) {
        return sendJson(res, 404, { error: 'Font not found' });
      }
      const dir = path.join(FONTS_DIR, font.id);
      try {
        fs.mkdirSync(dir, { recursive: true });
        for (const file of font.files) {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 60000);
          let resp;
          try {
            resp = await fetch(file.url, { signal: controller.signal });
          } finally {
            clearTimeout(timer);
          }
          if (!resp.ok) {
            throw new Error(`Failed to fetch ${file.filename} (HTTP ${resp.status})`);
          }
          const ab = await resp.arrayBuffer();
          if (ab.byteLength > MAX_FONT_FILE_BYTES) {
            throw new Error(`Font file too large: ${file.filename}`);
          }
          fs.writeFileSync(path.join(dir, file.filename), Buffer.from(ab));
        }
        return sendJson(res, 200, { ok: true, font: serializeFont(font) });
      } catch (err) {
        try {
          fs.rmSync(dir, { recursive: true, force: true });
        } catch {}
        return sendJson(res, 502, { error: err?.message || 'Font download failed' });
      }
    }

    const deleteFontMatch = pathname.match(/^\/api\/fonts\/([a-z0-9-]+)$/);
    if (req.method === 'DELETE' && deleteFontMatch) {
      const font = getFontById(deleteFontMatch[1]);
      if (!font) {
        return sendJson(res, 404, { error: 'Font not found' });
      }
      try {
        fs.rmSync(path.join(FONTS_DIR, font.id), { recursive: true, force: true });
      } catch {}
      return sendJson(res, 200, { ok: true, font: serializeFont(font) });
    }

    const serveFontMatch = pathname.match(/^\/api\/fonts\/([a-z0-9-]+)\/([^/]+)$/);
    if (req.method === 'GET' && serveFontMatch) {
      const font = getFontById(serveFontMatch[1]);
      if (!font) {
        return sendJson(res, 404, { error: 'Font not found' });
      }
      const allowedFile = font.files.find((f) => f.filename === serveFontMatch[2]);
      if (!allowedFile) {
        return sendJson(res, 404, { error: 'Font file not found' });
      }
      const filePath = path.join(FONTS_DIR, font.id, allowedFile.filename);
      if (!fs.existsSync(filePath)) {
        return sendJson(res, 404, { error: 'Font file not downloaded' });
      }
      const stat = fs.statSync(filePath);
      const ext = path.extname(allowedFile.filename).toLowerCase();
      const fontMime =
        ext === '.woff2'
          ? 'font/woff2'
          : ext === '.woff'
            ? 'font/woff'
            : ext === '.otf'
              ? 'font/otf'
              : 'font/ttf';
      res.writeHead(200, {
        'Content-Type': fontMime,
        'Content-Length': stat.size,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      });
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    return sendJson(res, 404, { error: 'Not found' });
  }

  // Dynamic HTTP reverse proxy
  const proxyRule = matchProxy(pathname);
  if (proxyRule) {
    if (!isAuthenticated(req)) {
      const accept = req.headers.accept || '';
      if (req.method === 'GET' && accept.includes('text/html')) {
        res.writeHead(302, {
          Location: `/?next=${encodeURIComponent(req.url || pathname)}`,
        });
        res.end();
        return;
      }
      return sendJson(res, 401, { error: 'Unauthorized' });
    }

    if (pathname === proxyRule.subpath && req.method === 'GET') {
      res.writeHead(307, { Location: `${proxyRule.subpath}/${url.search}` });
      res.end();
      return;
    }

    const upstreamPath = getUpstreamPath(proxyRule, pathname, url.search);
    const headers = { ...req.headers };
    if (headers.cookie) {
      const filteredCookie = stripSessionCookie(headers.cookie);
      if (filteredCookie) {
        headers.cookie = filteredCookie;
      } else {
        delete headers.cookie;
      }
    }
    headers.host = `127.0.0.1:${proxyRule.port}`;
    headers['x-forwarded-for'] = getClientIp(req);
    headers['x-forwarded-proto'] = req.headers['x-forwarded-proto'] || 'http';
    headers['x-forwarded-host'] = req.headers.host || `127.0.0.1:${PORT}`;
    headers['x-forwarded-prefix'] = proxyRule.subpath;

    const proxyReq = http.request(
      {
        hostname: '127.0.0.1',
        port: proxyRule.port,
        path: upstreamPath,
        method: req.method,
        headers,
      },
      (proxyRes) => {
        const resHeaders = { ...proxyRes.headers };
        if (
          proxyRule.stripPrefix &&
          typeof resHeaders.location === 'string' &&
          resHeaders.location.startsWith('/') &&
          !resHeaders.location.startsWith('//') &&
          !resHeaders.location.startsWith(proxyRule.subpath + '/')
        ) {
          resHeaders.location = proxyRule.subpath + resHeaders.location;
        }
        res.writeHead(proxyRes.statusCode || 502, resHeaders);
        proxyRes.pipe(res);
      }
    );

    proxyReq.on('error', (err) => {
      if (!res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      res.end(`Bad Gateway: 127.0.0.1:${proxyRule.port} (${err.message})`);
    });

    req.pipe(proxyReq);
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (req, socket, head) => {
  const origin = req.headers.origin;
  const expectedHost = req.headers['x-forwarded-host'] || req.headers.host;
  if (origin && expectedHost) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== expectedHost) {
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        socket.destroy();
        return;
      }
    } catch {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }
  }
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (url.pathname === '/ws') {
    if (!isAuthenticated(req)) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    const sessionId = url.searchParams.get('sessionId');
    const session = sessionId ? sessions.get(sessionId) : null;
    if (!session) {
      socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req, session);
    });
    return;
  }

  const proxyRule = matchProxy(url.pathname);
  if (!proxyRule) {
    socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
    socket.destroy();
    return;
  }

  if (!isAuthenticated(req)) {
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
    socket.destroy();
    return;
  }

  const upstreamPath = getUpstreamPath(proxyRule, url.pathname, url.search);
  const upstream = net.connect(proxyRule.port, '127.0.0.1', () => {
    const lines = [`${req.method} ${upstreamPath} HTTP/${req.httpVersion}`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      const k = req.rawHeaders[i];
      const v = req.rawHeaders[i + 1];
      if (k.toLowerCase() === 'host') {
        lines.push(`Host: 127.0.0.1:${proxyRule.port}`);
      } else if (k.toLowerCase() === 'cookie') {
        const filteredCookie = stripSessionCookie(v);
        if (filteredCookie) {
          lines.push(`${k}: ${filteredCookie}`);
        }
      } else {
        lines.push(`${k}: ${v}`);
      }
    }
    lines.push(`X-Forwarded-For: ${getClientIp(req)}`);
    lines.push(`X-Forwarded-Proto: ${req.headers['x-forwarded-proto'] || 'http'}`);
    lines.push(`X-Forwarded-Host: ${req.headers.host || `127.0.0.1:${PORT}`}`);
    lines.push(`X-Forwarded-Prefix: ${proxyRule.subpath}`);
    lines.push('', '');
    upstream.write(lines.join('\r\n'));
    if (head && head.length > 0) {
      upstream.write(head);
    }
    socket.pipe(upstream);
    upstream.pipe(socket);
  });

  upstream.on('error', () => {
    try {
      socket.write('HTTP/1.1 502 Bad Gateway\r\n\r\n');
    } catch {}
    socket.destroy();
  });
  socket.on('error', () => upstream.destroy());
  socket.on('close', () => upstream.destroy());
  upstream.on('close', () => socket.destroy());
});

wss.on('connection', (ws, req, session) => {
  session.clients.add(ws);
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  const reqUrl = new URL(req.url || '/', 'http://localhost');
  const since = Number(reqUrl.searchParams.get('since') || 0);
  const reqCols = Number(reqUrl.searchParams.get('cols') || 0);
  const reqRows = Number(reqUrl.searchParams.get('rows') || 0);
  if (reqCols >= 20 && reqRows >= 10) {
    const nextCols = Math.max(20, Math.min(Math.floor(reqCols), 400));
    const nextRows = Math.max(10, Math.min(Math.floor(reqRows), 200));
    if (nextCols !== session.cols || nextRows !== session.rows) {
      session.cols = nextCols;
      session.rows = nextRows;
      sendPtyMessage(session, { type: 'resize', cols: nextCols, rows: nextRows });
      for (const other of session.clients) {
        if (other !== ws && other.readyState === 1) {
          other.send(JSON.stringify({ type: 'resized', cols: nextCols, rows: nextRows }));
        }
      }
    }
  }

  if (since > 0 && since <= session.seq) {
    if (since < session.seq) {
      if (session.history.length > 0 && since >= session.history[0].seq - 1) {
        const missed = session.history
          .filter((c) => c.seq > since)
          .map((c) => c.data)
          .join('');
        if (missed) {
          ws.send(JSON.stringify({ type: 'output', seq: session.seq, data: missed }));
        }
      } else if (session.history.length > 0) {
        const joined = session.history.map((c) => c.data).join('');
        ws.send(JSON.stringify({
          type: 'replay',
          seq: session.seq,
          data: trimReplay(joined),
          bracketedPaste: Boolean(session.bracketedPaste),
        }));
      }
    }
  } else {
    const joined = session.history.map((c) => c.data).join('');
    ws.send(JSON.stringify({
      type: 'replay',
      seq: session.seq,
      data: trimReplay(joined),
      bracketedPaste: Boolean(session.bracketedPaste),
    }));
  }
  ws.send(
    JSON.stringify({
      type: 'status',
      status: session.status,
      exitCode: session.exitCode,
      cols: session.cols,
      rows: session.rows,
    })
  );

  ws.on('message', (raw) => {
    ws.isAlive = true;
    let msg;
    try {
      msg = JSON.parse(raw.toString('utf8'));
    } catch {
      return;
    }

    if (msg.type === 'ping') {
      if (ws.readyState === 1) {
        ws.send(JSON.stringify({ type: 'pong', ts: msg.ts || Date.now() }));
      }
      return;
    }

    if (msg.type === 'input' && typeof msg.data === 'string') {
      sendPtyMessage(session, {
        type: 'write',
        data: Buffer.from(msg.data, 'utf8').toString('base64'),
      });
    } else if (msg.type === 'resize') {
      const cols = Math.max(20, Math.min(Number(msg.cols) || 120, 400));
      const rows = Math.max(10, Math.min(Number(msg.rows) || 36, 200));
      if (cols === session.cols && rows === session.rows) {
        return;
      }
      session.cols = cols;
      session.rows = rows;
      sendPtyMessage(session, { type: 'resize', cols, rows });
      broadcast(session, { type: 'resized', cols, rows });
    }
  });

  ws.on('close', () => {
    session.clients.delete(ws);
  });
});

const wsHeartbeatTimer = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      try { ws.terminate(); } catch {}
      continue;
    }
    ws.isAlive = false;
    try { ws.ping(); } catch {}
  }
}, 25000);
wsHeartbeatTimer.unref?.();

function shutdown() {
  isShuttingDown = true;
  saveSessionsState(true);
  clearInterval(wsHeartbeatTimer);
  for (const session of sessions.values()) {
    killSession(session);
  }
  server.close(() => process.exit(0));
  server.closeAllConnections?.();
  setTimeout(() => process.exit(0), 2500);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

restoreSessions();

server.listen(PORT, HOST, () => {
  console.log(`[server] Listening on http://${HOST}:${PORT}`);
});
