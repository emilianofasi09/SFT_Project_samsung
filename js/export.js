/* Esportazione del prototipo in PNG e PDF senza librerie esterne.
   Si compone una scheda (modello 3D + distinta base + costi) e la si salva:
   per il PDF basta costruire il file a mano, con l'immagine JPEG dentro. */

import { costOf, batteryById, fabricById, money } from "./proto3d.js";

const INK = "#101114";
const MUTED = "#6b7280";
const LINE = "#e5e7eb";
const ACCENT = "#2a3cff";
const VIEW_BG = "#f3f4f7";
const FONT = '-apple-system, "Helvetica Neue", "Segoe UI", Arial, sans-serif';

function when(d) {
  return new Date(d || Date.now());
}

function dateLabel(d) {
  const day = d.toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });
  const time = d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
  return `${day}, ${time}`;
}

function fileDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function cut(ctx, text, max) {
  if (ctx.measureText(text).width <= max) return text;
  let out = text;
  while (out.length > 4 && ctx.measureText(`${out}…`).width > max) out = out.slice(0, -2);
  return `${out}…`;
}

/* --------------------------------------------------------------- la scheda */
function compose(source, model, costs, at) {
  const pad = 72;
  const headerH = 128;
  const viewW = 1040;
  const viewH = 660;
  const colX = pad + viewW + 56;
  const colW = 1800 - colX - pad;

  const battery = batteryById(model.battery);
  const fabric = fabricById(model.fabric);
  /* componenti posizionati + materiali a quantità: tutto ciò che entra nel totale */
  const partLines = [...costs.lines, ...costs.bulkLines];
  const extras = costs.extras;

  const measure = document.createElement("canvas").getContext("2d");
  measure.font = `18px ${FONT}`;
  const rowH = 34;
  const listHead = 42;
  const partsH = partLines.length ? partLines.length * rowH : rowH;
  const costHead = 40;
  const extrasH = extras.length * rowH + 54;
  const colH = listHead + partsH + 26 + costHead + extrasH;

  const contentH = Math.max(viewH, colH);
  const W = 1800;
  const H = pad + headerH + 24 + contentH + 84;

  const board = document.createElement("canvas");
  board.width = W;
  board.height = H;
  const ctx = board.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  /* intestazione */
  ctx.fillStyle = INK;
  ctx.font = `700 40px ${FONT}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText("Pettorina smart · prototipo", pad, pad + 40);
  ctx.fillStyle = MUTED;
  ctx.font = `19px ${FONT}`;
  ctx.fillText(
    `${fabric.label} · ${battery.label} · ${model.parts.length} ${model.parts.length === 1 ? "componente" : "componenti"}${model.units > 1 ? ` · ${model.units} pezzi` : ""}`,
    pad,
    pad + 74
  );
  ctx.textAlign = "right";
  ctx.fillText(dateLabel(at), W - pad, pad + 40);
  ctx.fillStyle = ACCENT;
  ctx.font = `19px ${FONT}`;
  ctx.fillText(money(costs.total), W - pad, pad + 74);
  ctx.textAlign = "left";

  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, pad + headerH - 22);
  ctx.lineTo(W - pad, pad + headerH - 22);
  ctx.stroke();

  /* vista 3D dentro una cornice chiara */
  const top = pad + headerH + 24;
  ctx.fillStyle = VIEW_BG;
  ctx.fillRect(pad, top, viewW, viewH);

  const sw = source.width || 1;
  const sh = source.height || 1;
  const fit = Math.min(viewW / sw, viewH / sh);
  const dw = sw * fit;
  const dh = sh * fit;
  ctx.drawImage(source, pad + (viewW - dw) / 2, top + (viewH - dh) / 2, dw, dh);

  /* colonna: distinta base e costi */
  let y = top + 26;
  ctx.fillStyle = INK;
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText(costs.bulkLines.length ? "Componenti e materiali" : "Componenti", colX, y);
  y += listHead;

  ctx.font = `18px ${FONT}`;
  if (!partLines.length) {
    ctx.fillStyle = MUTED;
    ctx.fillText("Nessun componente posizionato", colX, y);
    y += rowH;
  } else {
    partLines.forEach((line) => {
      ctx.fillStyle = INK;
      const label = cut(ctx, line.name, colW - 150);
      ctx.fillText(label, colX, y);
      if (line.qty > 1) {
        const at = colX + ctx.measureText(label).width + 8;
        ctx.fillStyle = MUTED;
        ctx.font = `15px ${FONT}`;
        ctx.fillText(`×${line.qty}`, at, y);
        ctx.font = `18px ${FONT}`;
      }
      ctx.textAlign = "right";
      ctx.fillStyle = INK;
      ctx.fillText(money(line.subtotal), colX + colW, y);
      ctx.textAlign = "left";
      y += rowH;
    });
  }

  y += 16;
  ctx.strokeStyle = LINE;
  ctx.beginPath();
  ctx.moveTo(colX, y - 12);
  ctx.lineTo(colX + colW, y - 12);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText("Costi", colX, y + 18);
  y += costHead + 18;

  ctx.font = `18px ${FONT}`;
  extras.forEach((line) => {
    ctx.fillStyle = INK;
    ctx.fillText(cut(ctx, line.name, colW - 110), colX, y);
    ctx.textAlign = "right";
    ctx.fillStyle = MUTED;
    ctx.fillText(money(line.subtotal), colX + colW, y);
    ctx.textAlign = "left";
    y += rowH;
  });

  y += 10;
  ctx.strokeStyle = LINE;
  ctx.beginPath();
  ctx.moveTo(colX, y - 18);
  ctx.lineTo(colX + colW, y - 18);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = `700 24px ${FONT}`;
  ctx.fillText("Totale", colX, y + 12);
  ctx.textAlign = "right";
  ctx.fillStyle = ACCENT;
  ctx.fillText(money(costs.total), colX + colW, y + 12);
  ctx.textAlign = "left";

  /* piede */
  ctx.fillStyle = MUTED;
  ctx.font = `15px ${FONT}`;
  ctx.fillText("Samsung Solve for Tomorrow · prezzi indicativi, non da listino fornitore", pad, H - 36);
  ctx.textAlign = "right";
  ctx.fillText("SFT Operative Platform", W - pad, H - 36);
  ctx.textAlign = "left";

  return board;
}

/* -------------------------------------------------------------------- PDF */
function dataUrlBytes(dataUrl) {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function pdfFromJpeg(jpeg, width, height) {
  const scale = 0.5; /* px → punti: 1800 px diventano 900 pt */
  const pageW = Math.round(width * scale);
  const pageH = Math.round(height * scale);
  const content = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;

  const encoder = new TextEncoder();
  const chunks = [];
  const offsets = [];
  let size = 0;
  const put = (data) => {
    const bytes = typeof data === "string" ? encoder.encode(data) : data;
    chunks.push(bytes);
    size += bytes.length;
  };
  const object = (id, head, stream) => {
    offsets[id] = size;
    put(`${id} 0 obj\n${head}\n`);
    if (stream) {
      put("stream\n");
      put(stream);
      put("\nendstream\n");
    }
    put("endobj\n");
  };

  put("%PDF-1.4\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  object(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`
  );
  object(
    4,
    `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`,
    jpeg
  );
  object(5, `<< /Length ${content.length} >>`, encoder.encode(content));

  const xref = size;
  put(`xref\n0 ${offsets.length}\n`);
  put("0000000000 65535 f \n");
  for (let i = 1; i < offsets.length; i++) put(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  put(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(size);
  let at = 0;
  chunks.forEach((chunk) => {
    out.set(chunk, at);
    at += chunk.length;
  });
  return out;
}

/* ---------------------------------------------------------------- pubblici */
export function buildPrototypeExport(source, model, kind = "png", options = {}) {
  if (!source) throw new Error("La vista 3D non è pronta.");
  const at = when(options.at);
  const costs = costOf(model);
  const board = compose(source, model, costs, at);
  const base = `pettorina-smart-${fileDate(at)}`;

  if (kind === "pdf") {
    const jpeg = dataUrlBytes(board.toDataURL("image/jpeg", 0.92));
    const bytes = pdfFromJpeg(jpeg, board.width, board.height);
    return { blob: new Blob([bytes], { type: "application/pdf" }), filename: `${base}.pdf`, costs };
  }

  const png = dataUrlBytes(board.toDataURL("image/png"));
  return { blob: new Blob([png], { type: "image/png" }), filename: `${base}.png`, costs };
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
