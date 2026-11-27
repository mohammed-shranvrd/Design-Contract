// Generates PNG favicon/app icons from the same shapes as public/logo.svg,
// so the mark matches everywhere without needing a raster image in git.
import { createCanvas } from "@napi-rs/canvas";
import { writeFileSync, mkdirSync } from "node:fs";

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawMark(size) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d");
  const s = size / 64;
  ctx.fillStyle = "#213D65";
  roundRect(ctx, 0, 0, size, size, 14 * s);
  ctx.fill();
  // document sheet
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, 16.5 * s, 13 * s, 30 * s, 39.5 * s, 3.5 * s);
  ctx.fill();
  ctx.fillStyle = "#BCD2EC";
  ctx.beginPath();
  ctx.moveTo(36.5 * s, 13 * s);
  ctx.lineTo(36.5 * s, 20.5 * s);
  ctx.arcTo(36.5 * s, 22.5 * s, 38.5 * s, 22.5 * s, 2 * s);
  ctx.lineTo(46 * s, 22.5 * s);
  ctx.closePath();
  ctx.fill();
  // text lines
  ctx.fillStyle = "#9AA3B2";
  for (const [x, w, y] of [[22.5, 19, 27], [22.5, 19, 33], [22.5, 11.5, 39]]) {
    roundRect(ctx, x * s, y * s, w * s, 2.7 * s, 1.35 * s);
    ctx.fill();
  }
  // saffron check
  ctx.fillStyle = "#D99A2B";
  ctx.beginPath();
  ctx.arc(42.5 * s, 44.5 * s, 9.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.7 * s;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(38.2 * s, 44.7 * s);
  ctx.lineTo(41.2 * s, 47.8 * s);
  ctx.lineTo(46.8 * s, 41.8 * s);
  ctx.stroke();
  return canvas;
}

mkdirSync("public", { recursive: true });
for (const size of [32, 180, 192, 512]) {
  const file = size === 180 ? "public/apple-touch-icon.png" : `public/icon-${size}.png`;
  writeFileSync(file, drawMark(size).toBuffer("image/png"));
  console.log("wrote", file);
}
