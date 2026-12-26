#!/usr/bin/env node
/**
 * Generator gambar kutipan harian otomatis memakai Paper.js + Sharp.
 * - Background vektor elegan (bezier waves, orb glow, aksen node halus) dibuat oleh Paper.js
 * - Kata-kata inspirasi diambil otomatis dari Gemini API (env GEMINI_API_KEY)
 *   dengan daftar cadangan bawaan jika API key belum diisi / gagal.
 * - Hasil akhir: output/daily_post.jpg (1080x1350) & output/daily_caption.txt
 */

const fs = require("fs");
const path = require("path");
const { randomInt } = require("crypto");
const { JSDOM } = require("jsdom");
const dom = new JSDOM("<!DOCTYPE html><html><body></body></html>");
global.window = dom.window;
global.document = dom.window.document;
const paper = require("paper");
const sharp = require("sharp");

const W = 1080;
const H = 1350;

const PALETTES = [
  {
    name: "Midnight Gold",
    bgTop: "#0B1220",
    bgMid: "#13203A",
    bgBot: "#090F1C",
    glow1: "#0EA5E9",
    glow2: "#F59E0B",
    accent: "#FBBF24",
    line: "#38BDF8",
    text: "#F8FAFC",
    muted: "#94A3B8",
  },
  {
    name: "Twilight Peach",
    bgTop: "#141830",
    bgMid: "#2A2444",
    bgBot: "#1B192E",
    glow1: "#F472B6",
    glow2: "#FB923C",
    accent: "#FDBA74",
    line: "#F9A8D4",
    text: "#FFFBEB",
    muted: "#CBD5E1",
  },
  {
    name: "Deep Emerald",
    bgTop: "#071A1D",
    bgMid: "#0E2D33",
    bgBot: "#061317",
    glow1: "#14B8A6",
    glow2: "#F59E0B",
    accent: "#5EEAD4",
    line: "#2DD4BF",
    text: "#F0FDFA",
    muted: "#99F6E4",
  },
  {
    name: "Slate Indigo",
    bgTop: "#0F172A",
    bgMid: "#1E293B",
    bgBot: "#0C1222",
    glow1: "#6366F1",
    glow2: "#22D3EE",
    accent: "#38BDF8",
    line: "#818CF8",
    text: "#F8FAFC",
    muted: "#CBD5E1",
  },
  {
    name: "Crimson Night",
    bgTop: "#22070D",
    bgMid: "#4A1020",
    bgBot: "#17050A",
    glow1: "#FB7185",
    glow2: "#FBBF24",
    accent: "#FDA4AF",
    line: "#FB7185",
    text: "#FFFBF5",
    muted: "#FECDD3",
  },
  {
    name: "Royal Violet",
    bgTop: "#150A2E",
    bgMid: "#35186B",
    bgBot: "#0E0720",
    glow1: "#C084FC",
    glow2: "#F472B6",
    accent: "#D8B4FE",
    line: "#A78BFA",
    text: "#FFFBF5",
    muted: "#E9D5FF",
  },
  {
    name: "Forest Moss",
    bgTop: "#0D1A0B",
    bgMid: "#23401B",
    bgBot: "#091207",
    glow1: "#84CC16",
    glow2: "#EAB308",
    accent: "#BEF264",
    line: "#A3E635",
    text: "#FFFBF5",
    muted: "#D9F99D",
  },
  {
    name: "Warm Copper",
    bgTop: "#1F0F07",
    bgMid: "#4A2410",
    bgBot: "#160A04",
    glow1: "#F97316",
    glow2: "#FACC15",
    accent: "#FDBA74",
    line: "#FB923C",
    text: "#FFFBF5",
    muted: "#FED7AA",
  },
];

const FALLBACK_QUOTES = [
  {
    tag: "REFLEKSI KREATIF",
    quote: "Langkah kecil hari ini adalah awal dari perubahan besar.",
    sub: "Konsisten berkarya lebih kuat daripada menunggu sempurna.",
    caption:
      "Tidak semua karya besar lahir dalam semalam. Sering kali, semuanya dimulai dari satu langkah kecil hari ini — tetap konsisten, rapikan prosesnya, dan terus bergerak.",
  },
  {
    tag: "MOTIVASI DESAINER",
    quote: "Ide bagus butuh waktu, eksekusi rapi butuh alat yang tepat.",
    sub: "Hemat waktu teknis agar fokus ke kreativitas.",
    caption:
      "Sebagai kreator & desainer, energi terbaikmu ada pada ide. Biarkan proses teknis yang berulang jadi lebih cepat supaya kamu bisa menghasilkan lebih banyak karya.",
  },
  {
    tag: "USAHA SAMPINGAN",
    quote: "Satu aset digital hari ini bisa terus bekerja di masa depan.",
    sub: "Bangun portofolio perlahan tapi pasti.",
    caption:
      "Membangun aset microstock itu seperti menanam benih. Mulai dari satu karya sederhana hari ini, unggah secara rutin, dan biarkan portofoliomu bertumbuh.",
  },
  {
    tag: "INSPIRASI MALAM",
    quote: "Sketsa sederhana di kertas bisa jadi peluang besar.",
    sub: "Jangan remehkan coretan pertamamu.",
    caption:
      "Banyak ilustrasi keren dimulai dari coretan sederhana di buku catatan. Selama mau dirapikan dan dikembangkan, ide kecil pun punya nilai jual.",
  },
];

function wrapText(text, maxChars = 22) {
  const words = String(text).trim().split(/\s+/);
  const lines = [];
  let current = "";
  for (const w of words) {
    if (!current) {
      current = w;
    } else if ((current + " " + w).length <= maxChars) {
      current += " " + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function fetchQuoteFromGroq(apiKey) {
  const candidates = process.env.GROQ_MODEL
    ? [process.env.GROQ_MODEL]
    : ["openai/gpt-oss-120b", "openai/gpt-oss-20b"];
  const url = "https://api.groq.com/openai/v1/chat/completions";
  const prompt = [
    "Buat 1 kutipan inspirasi pendek berbahasa Indonesia untuk desainer grafis atau pemula yang sedang membangun usaha sampingan microstock.",
    "Aturan:",
    "- Balas HANYA dalam format JSON valid tanpa markdown.",
    '- Kunci JSON: {"tag":"...", "quote":"...", "sub":"...", "caption":"..."}',
    "- tag: 2 kata huruf kapital (contoh: REFLEKSI KREATIF)",
    "- quote: maksimal 11 kata, hangat, realistis, mudah dibaca",
    "- sub: maksimal 8 kata sebagai penguat singkat",
    "- caption: 2 kalimat santai untuk Facebook",
  ].join("\n");

  let lastErr;
  for (const model of candidates) {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content: "Kamu adalah penulis konten kreatif berbahasa Indonesia. Selalu balas hanya JSON valid.",
          },
          { role: "user", content: prompt },
        ],
        temperature: 0.9,
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      lastErr = new Error(`Groq (${model}) HTTP ${res.status}: ${detail.slice(0, 140)}`);
      continue;
    }
    const data = await res.json();
    const raw = data?.choices?.[0]?.message?.content || "";
    const parsed = JSON.parse(raw);
    if (!parsed.quote) {
      lastErr = new Error(`Format JSON kutipan Groq (${model}) tidak valid`);
      continue;
    }
    return {
      tag: String(parsed.tag || "REFLEKSI MALAM").toUpperCase(),
      quote: String(parsed.quote).trim(),
      sub: String(parsed.sub || "Tetap semangat berkarya").trim(),
      caption: String(parsed.caption || parsed.quote).trim(),
    };
  }
  throw lastErr || new Error("Groq API gagal");
}

async function fetchQuoteFromGemini(apiKey) {
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const prompt = [
    "Buat 1 kutipan inspirasi pendek berbahasa Indonesia untuk desainer grafis atau pemula yang sedang membangun usaha sampingan microstock.",
    "Aturan:",
    "- Balas HANYA dalam format JSON valid tanpa markdown.",
    '- Kunci JSON: {"tag":"...", "quote":"...", "sub":"...", "caption":"..."}',
    "- tag: 2 kata huruf kapital (contoh: REFLEKSI KREATIF)",
    "- quote: maksimal 11 kata, hangat, realistis, mudah dibaca",
    "- sub: maksimal 8 kata sebagai penguat singkat",
    "- caption: 2 kalimat santai untuk Facebook",
  ].join("\n");

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.9,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini API HTTP ${res.status}`);
  }
  const data = await res.json();
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  const parsed = JSON.parse(raw);
  if (!parsed.quote) throw new Error("Format JSON kutipan tidak valid");
  return {
    tag: String(parsed.tag || "REFLEKSI MALAM").toUpperCase(),
    quote: String(parsed.quote).trim(),
    sub: String(parsed.sub || "Tetap semangat berkarya").trim(),
    caption: String(parsed.caption || parsed.quote).trim(),
  };
}

function createPaperBackgroundSvg(palette, seed) {
  paper.setup(new paper.Size(W, H));

  // Deterministic pseudo-random helper so each run looks unique yet balanced
  let s = seed % 2147483647;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // 1. Soft vertical gradient backdrop
  const bg = new paper.Path.Rectangle(new paper.Rectangle(0, 0, W, H));
  bg.fillColor = {
    gradient: {
      stops: [
        [palette.bgTop, 0],
        [palette.bgMid, 0.52],
        [palette.bgBot, 1],
      ],
    },
    origin: new paper.Point(0, 0),
    destination: new paper.Point(0, H),
  };

  // 2. Ambient radial glow orbs
  const orb1 = new paper.Path.Circle(
    new paper.Point(W * (0.18 + rand() * 0.16), H * (0.22 + rand() * 0.15)),
    460
  );
  orb1.fillColor = {
    gradient: {
      stops: [
        [palette.glow1, 0],
        ["rgba(0,0,0,0)", 1],
      ],
      radial: true,
    },
    origin: orb1.position,
    destination: orb1.position.add(new paper.Point(460, 0)),
  };
  orb1.opacity = 0.24;

  const orb2 = new paper.Path.Circle(
    new paper.Point(W * (0.72 + rand() * 0.18), H * (0.68 + rand() * 0.16)),
    500
  );
  orb2.fillColor = {
    gradient: {
      stops: [
        [palette.glow2, 0],
        ["rgba(0,0,0,0)", 1],
      ],
      radial: true,
    },
    origin: orb2.position,
    destination: orb2.position.add(new paper.Point(500, 0)),
  };
  orb2.opacity = 0.2;

  // 3. Motif dekorasi: dipilih acak setiap kali dijalankan
  const motif = Math.floor(rand() * 4);
  const style = (path, i) => {
    path.strokeColor = i % 2 === 0 ? palette.line : palette.accent;
    path.strokeWidth = 1.4;
    path.opacity = 0.16;
  };

  if (motif === 0) {
    // Gelombang
    for (let i = 0; i < 6; i++) {
      const wave = new paper.Path();
      wave.strokeColor = i % 2 === 0 ? palette.line : palette.accent;
      wave.strokeWidth = i === 0 ? 2 : 1.2;
      wave.opacity = 0.08 + i * 0.025;

      const baseY = 930 + i * 38;
      const amp = 48 + rand() * 44;
      wave.add(new paper.Point(-40, baseY + (rand() - 0.5) * amp));
      wave.add(new paper.Point(W * 0.28, baseY - amp * 0.6));
      wave.add(new paper.Point(W * 0.65, baseY + amp * 0.55));
      wave.add(new paper.Point(W + 40, baseY - (rand() - 0.5) * amp));
      wave.smooth({ type: "continuous" });
    }
  } else if (motif === 1) {
    // Lingkaran konsentris di sudut
    const center = new paper.Point(rand() < 0.5 ? 0 : W, H * (0.75 + rand() * 0.2));
    for (let i = 0; i < 9; i++) {
      style(new paper.Path.Circle(center, 90 + i * 55), i);
    }
  } else if (motif === 2) {
    // Garis diagonal di bagian bawah
    const slant = (rand() < 0.5 ? -1 : 1) * (160 + rand() * 160);
    for (let x = -300; x < W + 300; x += 70) {
      const line = new paper.Path.Line(
        new paper.Point(x, H),
        new paper.Point(x + slant, H * 0.72)
      );
      style(line, Math.round(x / 70));
    }
  } else {
    // Pola titik
    for (let y = 920; y <= 1260; y += 48) {
      for (let x = 90; x <= W - 90; x += 48) {
        const dot = new paper.Path.Circle(new paper.Point(x, y), 2 + rand() * 4);
        dot.fillColor = rand() < 0.8 ? palette.line : palette.accent;
        dot.opacity = 0.12 + rand() * 0.2;
      }
    }
  }

  // 4. Top elegant minimal curve with 3 tiny vector anchor squares
  const topCurve = new paper.Path();
  topCurve.strokeColor = palette.line;
  topCurve.strokeWidth = 1.4;
  topCurve.opacity = 0.22;
  const p1 = new paper.Point(110, 260);
  const p2 = new paper.Point(W * 0.5, 165);
  const p3 = new paper.Point(W - 110, 260);
  topCurve.add(p1, p2, p3);
  topCurve.smooth({ type: "continuous" });

  [p1, p2, p3].forEach((pt) => {
    const sq = new paper.Path.Rectangle(
      new paper.Rectangle(pt.x - 5, pt.y - 5, 10, 10)
    );
    sq.fillColor = palette.bgMid;
    sq.strokeColor = palette.accent;
    sq.strokeWidth = 2;
    sq.opacity = 0.65;
  });

  // 5. Subtle rounded inner editorial frame
  const frame = new paper.Path.Rectangle(
    new paper.Rectangle(54, 54, W - 108, H - 108),
    new paper.Size(28, 28)
  );
  frame.strokeColor = palette.text;
  frame.strokeWidth = 1.2;
  frame.opacity = 0.14;

  // Export clean inner SVG markup from Paper.js
  const rawSvg = paper.project.exportSVG({ asString: true });
  paper.project.clear();
  return rawSvg;
}

function buildFinalSvg(paperSvg, palette, content) {
  // Strip outer <svg ...> and </svg> to layer crisp typography cleanly on top
  const inner = paperSvg
    .replace(/^<svg[^>]*>/i, "")
    .replace(/<\/svg>\s*$/i, "");

  const lines = wrapText(content.quote, 23);
  const fontSize = lines.length >= 4 ? 56 : 64;
  const lineHeight = Math.round(fontSize * 1.28);
  const blockH = lines.length * lineHeight;
  const startY = Math.round(645 - blockH / 2 + fontSize * 0.35);

  const quoteTspans = lines
    .map(
      (ln, idx) =>
        `<tspan x="${W / 2}" dy="${idx === 0 ? 0 : lineHeight}">${escapeXml(ln)}</tspan>`
    )
    .join("");

  const quoteMarkY = startY - 74;
  const tagY = Math.min(320, quoteMarkY - 115);
  const dividerY = startY + (lines.length - 1) * lineHeight + 68;
  const subY = dividerY + 52;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  ${inner}
  <!-- Eyebrow tag -->
  <text x="${W / 2}" y="${tagY}" text-anchor="middle"
        font-family="Liberation Sans, DejaVu Sans, Arial, sans-serif"
        font-size="22" font-weight="700" letter-spacing="5"
        fill="${palette.accent}" opacity="0.92">${escapeXml(content.tag)}</text>

  <!-- Opening decorative quote mark -->
  <text x="${W / 2}" y="${quoteMarkY}" text-anchor="middle"
        font-family="Liberation Serif, DejaVu Serif, Georgia, serif"
        font-size="112" font-weight="700"
        fill="${palette.accent}" opacity="0.45">&#8220;</text>

  <!-- Main quote typography -->
  <text x="${W / 2}" y="${startY}" text-anchor="middle"
        font-family="Liberation Serif, DejaVu Serif, Georgia, serif"
        font-size="${fontSize}" font-weight="700"
        fill="${palette.text}">${quoteTspans}</text>

  <!-- Thin accent divider -->
  <line x1="${W / 2 - 44}" y1="${dividerY}" x2="${W / 2 + 44}" y2="${dividerY}"
        stroke="${palette.accent}" stroke-width="3" stroke-linecap="round" opacity="0.85"/>

  <!-- Supporting subtitle -->
  <text x="${W / 2}" y="${subY}" text-anchor="middle"
        font-family="Liberation Sans, DejaVu Sans, Arial, sans-serif"
        font-size="26" font-weight="400"
        fill="${palette.muted}">${escapeXml(content.sub)}</text>

  <!-- Subtle brand pill watermark -->
  <rect x="${W / 2 - 172}" y="1162" width="344" height="62" rx="31"
        fill="#0B1220" fill-opacity="0.55"
        stroke="${palette.line}" stroke-opacity="0.55" stroke-width="2"/>
  <text x="${W / 2}" y="1202" text-anchor="middle"
        font-family="Liberation Sans, DejaVu Sans, Arial, sans-serif"
        font-size="24" font-weight="700" letter-spacing="1"
        fill="${palette.text}">vector.isanggar.com</text>
</svg>`;
}

async function main() {
  const outDir = path.join(__dirname, "output");
  fs.mkdirSync(outDir, { recursive: true });

  const now = new Date();
  const dateStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(now); // YYYY-MM-DD
  const timeStr = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
  }).format(now).replace(":", ""); // HHmm
  // Seed acak: setiap run menghasilkan tampilan berbeda
  const seed = randomInt(1, 2147483646);
  const palette = PALETTES[randomInt(PALETTES.length)];

  let content;
  let source = "fallback";
  const groqKey = (process.env.GROQ_API_KEY || "").trim();
  const geminiKey = (process.env.GEMINI_API_KEY || "").trim();

  if (groqKey) {
    try {
      content = await fetchQuoteFromGroq(groqKey);
      source = "groq-api";
    } catch (err) {
      console.warn(`[warn] Gagal ambil dari Groq API (${err.message}).`);
    }
  }
  if (!content && geminiKey) {
    try {
      content = await fetchQuoteFromGemini(geminiKey);
      source = "gemini-api";
    } catch (err) {
      console.warn(`[warn] Gagal ambil dari Gemini API (${err.message}).`);
    }
  }
  if (!content) {
    content = FALLBACK_QUOTES[seed % FALLBACK_QUOTES.length];
  }

  const paperSvg = createPaperBackgroundSvg(palette, seed);
  const fullSvg = buildFinalSvg(paperSvg, palette, content);

  const svgPath = path.join(outDir, "daily_post.svg");
  const jpgPath = path.join(outDir, "daily_post.jpg");
  const capPath = path.join(outDir, "daily_caption.txt");
  const metaPath = path.join(outDir, "daily_meta.json");

  fs.writeFileSync(svgPath, fullSvg, "utf-8");
  await sharp(Buffer.from(fullSvg))
    .jpeg({ quality: 94, chromaSubsampling: "4:4:4" })
    .toFile(jpgPath);

  const captionText = `${content.caption}\n\n#InspirasiHarian #DesainerGrafis #MicrostockIndonesia #UsahaSampingan #VectorEditable`;
  fs.writeFileSync(capPath, captionText, "utf-8");

  const meta = {
    date: dateStr,
    source,
    palette: palette.name,
    tag: content.tag,
    quote: content.quote,
    sub: content.sub,
    caption: captionText,
  };
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), "utf-8");

  // Also mirror latest image + caption + date archive into repo gambar/harian/
  const harianDir = path.resolve(__dirname, "..", "gambar", "harian");
  fs.mkdirSync(harianDir, { recursive: true });
  fs.copyFileSync(jpgPath, path.join(harianDir, "daily_post.jpg"));
  fs.copyFileSync(jpgPath, path.join(harianDir, `${dateStr}_${timeStr}.jpg`));
  fs.copyFileSync(capPath, path.join(harianDir, "daily_caption.txt"));
  fs.copyFileSync(metaPath, path.join(harianDir, "daily_meta.json"));

  console.log(`[ok] Source: ${source} | Palette: ${palette.name}`);
  console.log(`[ok] Saved: ${jpgPath}`);
  console.log(`[ok] Repo copy: ${path.join(harianDir, "daily_post.jpg")}`);
  console.log(`[ok] Quote: ${content.quote}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
