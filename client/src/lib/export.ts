import type { Item } from "./types";
import { sortItems } from "./items";
import { arrowHead, boxOf, penPath, unionBox } from "./geometry";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function wrap(text: string, maxChars: number): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      if (!line) line = word;
      else if ((line + " " + word).length <= maxChars) line += " " + word;
      else {
        out.push(line);
        line = word;
      }
    }
    out.push(line);
  }
  return out;
}

function textBlock(text: string, x: number, y: number, w: number, size: number, anchor: "start" | "middle", fill = "#1A2133", weight = 500): string {
  const lines = wrap(text, Math.max(4, Math.floor(w / (size * 0.55))));
  const tx = anchor === "middle" ? x + w / 2 : x;
  return `<text x="${tx}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${lines
    .map((l, k) => `<tspan x="${tx}" dy="${k === 0 ? 0 : size * 1.3}">${esc(l)}</tspan>`)
    .join("")}</text>`;
}

/** A self-contained SVG with no foreignObject, so it also draws cleanly onto a canvas for PNG export. */
export function boardToSvg(items: Item[]): { svg: string; width: number; height: number } {
  const b = unionBox(items) ?? { x: 0, y: 0, w: 400, h: 300 };
  const pad = 48;
  const width = Math.ceil(b.w + pad * 2);
  const height = Math.ceil(b.h + pad * 2);
  const parts: string[] = [];
  for (const i of sortItems(items)) {
    const c = i.color ?? "#1A2133";
    const midY = i.y + i.h / 2;
    switch (i.type) {
      case "frame":
        parts.push(`<rect x="${i.x}" y="${i.y}" width="${i.w}" height="${i.h}" rx="14" fill="${c}" fill-opacity="0.07" stroke="${c}" stroke-opacity="0.5" stroke-width="2"/>`);
        parts.push(textBlock(i.text ?? "", i.x + 20, i.y + 34, i.w - 40, 20, "start", c, 700));
        break;
      case "sticky":
        parts.push(`<rect x="${i.x}" y="${i.y}" width="${i.w}" height="${i.h}" rx="6" fill="${c}" stroke="#00000022"/>`);
        parts.push(textBlock(i.text ?? "", i.x + 14, i.y + 30, i.w - 28, 16, "start"));
        break;
      case "rect":
      case "ellipse":
      case "diamond": {
        if (i.type === "rect") parts.push(`<rect x="${i.x}" y="${i.y}" width="${i.w}" height="${i.h}" rx="10" fill="#fff" stroke="${c}" stroke-width="2.5"/>`);
        else if (i.type === "ellipse") parts.push(`<ellipse cx="${i.x + i.w / 2}" cy="${midY}" rx="${i.w / 2}" ry="${i.h / 2}" fill="#fff" stroke="${c}" stroke-width="2.5"/>`);
        else parts.push(`<polygon points="${i.x + i.w / 2},${i.y} ${i.x + i.w},${midY} ${i.x + i.w / 2},${i.y + i.h} ${i.x},${midY}" fill="#fff" stroke="${c}" stroke-width="2.5"/>`);
        if (i.text) {
          const n = wrap(i.text, Math.max(4, Math.floor((i.w - 32) / 8.8))).length;
          parts.push(textBlock(i.text, i.x + 16, midY - ((n - 1) * 20.8) / 2 + 5, i.w - 32, 16, "middle"));
        }
        break;
      }
      case "text":
        parts.push(textBlock(i.text ?? "", i.x, i.y + 22, i.w, 20, "start", c));
        break;
      case "pen":
        parts.push(`<path d="${penPath(i)}" transform="translate(${i.x} ${i.y})" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`);
        break;
      case "arrow": {
        const x2 = i.x + i.w;
        const y2 = i.y + i.h;
        parts.push(`<line x1="${i.x}" y1="${i.y}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>`);
        parts.push(`<polygon points="${arrowHead(i.x, i.y, x2, y2)}" fill="${c}"/>`);
        if (i.text) parts.push(textBlock(i.text, (i.x + x2) / 2 - 40, (i.y + y2) / 2 - 6, 80, 14, "middle"));
        break;
      }
    }
  }
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${b.x - pad} ${b.y - pad} ${width} ${height}" font-family="Figtree, Arial, sans-serif">` +
    `<rect x="${b.x - pad}" y="${b.y - pad}" width="${width}" height="${height}" fill="#ffffff"/>${parts.join("")}</svg>`;
  return { svg, width, height };
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const safeName = (n: string) => n.replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase() || "board";

export function exportSvg(items: Item[], name: string) {
  download(new Blob([boardToSvg(items).svg], { type: "image/svg+xml" }), `${safeName(name)}.svg`);
}

export function exportJson(items: Item[], name: string) {
  download(new Blob([JSON.stringify({ name, items }, null, 2)], { type: "application/json" }), `${safeName(name)}.json`);
}

export function exportPng(items: Item[], name: string): Promise<void> {
  const { svg, width, height } = boardToSvg(items);
  const scale = Math.min(2, 4096 / Math.max(width, height));
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas is not available"));
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => {
        if (!blob) return reject(new Error("Could not create the image"));
        download(blob, `${safeName(name)}.png`);
        resolve();
      }, "image/png");
    };
    img.onerror = () => reject(new Error("Could not render the board"));
    img.src = url;
  });
}

export { boxOf };
