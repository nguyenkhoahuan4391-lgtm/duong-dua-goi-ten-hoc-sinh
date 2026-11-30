import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import QRCode from 'qrcode';

const require = createRequire(import.meta.url);
const PROJECT_DIR = 'D:\\Projects\\StudentRaceApp';
const TMP_DIR = path.join(PROJECT_DIR, 'tests', '.tmp_qr');
fs.mkdirSync(TMP_DIR, { recursive: true });

process.env.TEMP = TMP_DIR;
process.env.TMP = TMP_DIR;
process.env.TMPDIR = TMP_DIR;
process.env.PLAYWRIGHT_BROWSERS_PATH = 'D:\\.playwright-browsers';

const { chromium } = require('D:/.npm-global/node_modules/playwright');

const targetUrl =
  process.argv[2] || 'https://nguyenkhoahuan4391-lgtm.github.io/duong-dua-goi-ten-hoc-sinh/';

async function main() {
  const rawQrPath = path.join(PROJECT_DIR, 'QR_Code_Raw.png');
  await QRCode.toFile(rawQrPath, targetUrl, {
    type: 'png',
    width: 800,
    margin: 3,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  });

  const qrDataUri = await QRCode.toDataURL(targetUrl, {
    width: 680,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  });

  const posterHtml = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 900px;
      height: 1120px;
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      background: linear-gradient(145deg, #FEF2F2 0%, #FFF7ED 50%, #F8FAFC 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 48px;
    }
    .card {
      width: 100%;
      height: 100%;
      background: #FFFFFF;
      border-radius: 44px;
      border: 3px solid #FED7AA;
      box-shadow: 0 28px 60px rgba(15, 23, 42, 0.10);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      padding: 48px 52px;
      text-align: center;
    }
    .header { display: flex; flex-direction: column; align-items: center; gap: 14px; }
    .logo-wrap { width: 88px; height: 88px; }
    .title { font-size: 36px; font-weight: 900; color: #0F172A; letter-spacing: -0.5px; }
    .subtitle { font-size: 19px; font-weight: 600; color: #475569; }
    .qr-box {
      background: #FFFFFF;
      padding: 24px;
      border-radius: 32px;
      border: 3px dashed #F97316;
      box-shadow: 0 12px 32px rgba(234, 88, 12, 0.10);
    }
    .qr-box img { width: 470px; height: 470px; display: block; }
    .scan-pill {
      margin-top: 16px;
      display: inline-block;
      background: #DC2626;
      color: #FFFFFF;
      font-weight: 800;
      font-size: 18px;
      padding: 10px 28px;
      border-radius: 999px;
    }
    .footer { width: 100%; display: flex; flex-direction: column; gap: 14px; align-items: center; }
    .badges { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
    .badge {
      background: #F1F5F9;
      color: #1E293B;
      font-size: 15px;
      font-weight: 700;
      padding: 8px 16px;
      border-radius: 12px;
      border: 1px solid #E2E8F0;
    }
    .url { font-size: 15px; font-weight: 700; color: #64748B; word-break: break-all; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="logo-wrap">
        <svg viewBox="0 0 72 72" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="crestBg" x1="6" y1="6" x2="66" y2="66" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#FACC15" />
              <stop offset="50%" stop-color="#F97316" />
              <stop offset="100%" stop-color="#DC2626" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="64" height="64" rx="18" fill="url(#crestBg)" stroke="#FFFFFF" stroke-width="3"/>
          <circle cx="36" cy="36" r="24" fill="#FFFBEB" fill-opacity="0.24"/>
          <path d="M22 59 C19 48, 23 40, 27 38 L45 38 C49 40, 53 48, 50 59 C44 62, 28 62, 22 59 Z" fill="#D97706" stroke="#78350F" stroke-width="2.4"/>
          <ellipse cx="36" cy="38" rx="10.5" ry="3.5" fill="#FDE047" stroke="#78350F" stroke-width="2"/>
          <rect x="27.5" y="26.5" width="17" height="12" rx="4" fill="#FFFFFF" stroke="#334155" stroke-width="2"/>
          <path d="M28.5 27 L43.5 27 L38 34.5 L34 34.5 Z" fill="#DC2626"/>
          <circle cx="36" cy="18.5" r="9.2" fill="#FED7AA" stroke="#7C2D12" stroke-width="2"/>
          <path d="M26.8 18 C27 11.5, 45 11.5, 45.2 18 C42 15.2, 30 15.2, 26.8 18 Z" fill="#1E293B"/>
          <circle cx="32.8" cy="19" r="1.4" fill="#0F172A"/>
          <circle cx="39.2" cy="19" r="1.4" fill="#0F172A"/>
        </svg>
      </div>
      <div class="title">Đường Đua Gọi Tên Học Sinh</div>
      <div class="subtitle">Nhảy bao bố sân trường • Máy chiếu & Điện thoại</div>
    </div>
    <div>
      <div class="qr-box"><img src="${qrDataUri}" alt="QR Code" /></div>
      <div class="scan-pill">Quét mã QR để mở ứng dụng ngay</div>
    </div>
    <div class="footer">
      <div class="badges">
        <span class="badge">✓ Xếp tên A–Z chuẩn Việt</span>
        <span class="badge">✓ Nhập Excel 1 chạm</span>
        <span class="badge">✓ Hỗ trợ chạy Offline</span>
      </div>
      <div class="url">${targetUrl}</div>
    </div>
  </div>
</body>
</html>`;

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 900, height: 1120 },
      deviceScaleFactor: 2,
    });
    await page.setContent(posterHtml, { waitUntil: 'load' });
    const posterPath = path.join(PROJECT_DIR, 'QR_DuongDuaGoiTen.png');
    await page.screenshot({ path: posterPath });
    console.log(`[OK] Generated Branded QR Poster: ${posterPath}`);
  } finally {
    await browser.close();
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
