import { promises as fs, watch } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { minify as minifyHtml } from "html-minifier-terser";
import CleanCSS from "clean-css";
import { transform } from "esbuild";
import sharp from "sharp";

const SRC = "src";
const DIST = "build";

type Row = { файл: string; до: number; после: number };
const report: Row[] = [];
const names = new Map<string, string>();

const hash = (data: Buffer | string) =>
  crypto.createHash("md5").update(data).digest("hex").slice(0, 8);

const hashed = (file: string, data: Buffer | string) => {
  const { name, ext } = path.parse(file);
  return `${name}.${hash(data)}${ext}`;
};

const replaceNames = (text: string) => {
  for (const [oldName, newName] of names) {
    const oldNorm = oldName.replace(/\\/g, "/");
    const newNorm = newName.replace(/\\/g, "/");
    text = text.split(oldName).join(newName);
    text = text.split(oldNorm).join(newNorm);
  }
  return text;
};

const add = (файл: string, до: number, после: number) =>
  report.push({ файл, до, после });

async function walk(dir: string): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  let files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = await walk(full);
      files = files.concat(sub.map(f => path.join(entry.name, f)));
    } else {
      files.push(entry.name);
    }
  }
  return files;
}

async function build() {
  report.length = 0;
  names.clear();

  await fs.rm(DIST, { recursive: true, force: true });
  await fs.mkdir(path.join(DIST, "images"), { recursive: true });
  await fs.mkdir(path.join(DIST, "fonts"), { recursive: true });
  await fs.mkdir(path.join(DIST, "css"), { recursive: true });
  await fs.mkdir(path.join(DIST, "js"), { recursive: true });

  // 1. Картинки
  let imageFiles: string[] = [];
  try {
    imageFiles = await walk(path.join(SRC, "images"));
  } catch { console.log("Папка src/images не найдена"); }

  for (const f of imageFiles) {
    const input = await fs.readFile(path.join(SRC, "images", f));
    const ext = path.extname(f).toLowerCase();
    let output: Buffer = input;
    if (ext === ".jpg" || ext === ".jpeg") {
      output = await sharp(input).jpeg({ quality: 80 }).toBuffer();
    } else if (ext === ".png") {
      output = await sharp(input).png({ compressionLevel: 9 }).toBuffer();
    }
    if (output.length > input.length) output = input;
    const newName = hashed(f, output);
    const outPath = path.join(DIST, "images", newName);
    await fs.mkdir(path.dirname(outPath), { recursive: true });
    await fs.writeFile(outPath, output);
    names.set(`images/${f.replace(/\\/g, "/")}`, `images/${newName.replace(/\\/g, "/")}`);
    add(`images/${f}`, input.length, output.length);
  }

  // 2. Шрифты
  let fontFiles: string[] = [];
  try { fontFiles = await fs.readdir(path.join(SRC, "fonts")); } catch {}
  for (const f of fontFiles) {
    const input = await fs.readFile(path.join(SRC, "fonts", f));
    await fs.writeFile(path.join(DIST, "fonts", f), input);
    add(`fonts/${f}`, input.length, input.length);
  }

  // 2.5. Локальные JS-библиотеки (gsap, ScrollTrigger)
  let jsLibFiles: string[] = [];
  try { jsLibFiles = await fs.readdir(path.join(SRC, "js")); } catch {}
  for (const f of jsLibFiles) {
    if (f === "script.js") continue;
    const input = await fs.readFile(path.join(SRC, "js", f));
    await fs.writeFile(path.join(DIST, "js", f), input);
    add(`js/${f}`, input.length, input.length);
  }

  // 3. CSS (два файла)
  const cssFiles = ["reset.css", "style.css"];
  for (const file of cssFiles) {
    try {
      const cssRaw = replaceNames(await fs.readFile(path.join(SRC, "css", file), "utf8"));
      const css = new CleanCSS().minify(cssRaw).styles;
      const cssName = hashed(file, css);
      await fs.writeFile(path.join(DIST, "css", cssName), css);
      names.set(`css/${file}`, `css/${cssName}`);
      add(`css/${file}`, Buffer.byteLength(cssRaw), Buffer.byteLength(css));
    } catch { console.log(`Файл css/${file} не найден`); }
  }

  // 4. script.js
  let jsRaw = await fs.readFile(path.join(SRC, "js", "script.js"), "utf8");
  jsRaw = replaceNames(jsRaw);
  const { code } = await transform(jsRaw, { minify: true });
  const jsName = hashed("script.js", code);
  await fs.writeFile(path.join(DIST, "js", jsName), code);
  names.set("js/script.js", `js/${jsName}`);
  add("js/script.js", Buffer.byteLength(jsRaw), Buffer.byteLength(code));

  // 5. HTML
  const htmlFiles = ["index.html", "portfolio.html"];
  for (const file of htmlFiles) {
    try {
      const htmlRaw = await fs.readFile(path.join(SRC, file), "utf8");
      const html = await minifyHtml(replaceNames(htmlRaw), {
        collapseWhitespace: true,
        removeComments: true,
        minifyCSS: true,
        minifyJS: true,
      });
      await fs.writeFile(path.join(DIST, file), html);
      add(file, Buffer.byteLength(htmlRaw), Buffer.byteLength(html));
    } catch { console.log(`Файл ${file} не найден`); }
  }

  console.table(report);
}

await build();

if (process.argv.includes("--watch")) {
  console.log("Слежу за папкой src ...");
  let timer: NodeJS.Timeout;
  watch(SRC, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => build().catch(console.error), 200);
  });
}