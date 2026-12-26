import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  CanvasImageData,
  CanvasPath2D,
  createCanvas,
  createCanvasAnimation,
  loadHtmlToImageModule,
  type HtmlToImageModule,
} from "../src/index.js";

function pixelAt(
  data: Uint8ClampedArray,
  width: number,
  x: number,
  y: number,
): [number, number, number, number] {
  const i = (y * width + x) * 4;
  return [data[i], data[i + 1], data[i + 2], data[i + 3]];
}

describe("2D Canvas API (WASM Skia)", () => {
  let mod: HtmlToImageModule;

  beforeAll(async () => {
    mod = await loadHtmlToImageModule();
  });

  afterAll(() => {
    // Module stays loaded for process lifetime
  });

  it("draws rectangles, clears, and reads/writes ImageData", () => {
    const canvas = createCanvas(mod, 40, 40);
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#ff0000";
    ctx.fillRect(0, 0, 40, 40);
    ctx.clearRect(10, 10, 20, 20);

    const img = ctx.getImageData(0, 0, 40, 40);
    expect(img.width).toBe(40);
    expect(img.height).toBe(40);
    expect(pixelAt(img.data, 40, 5, 5)).toEqual([255, 0, 0, 255]);
    expect(pixelAt(img.data, 40, 20, 20)).toEqual([0, 0, 0, 0]);

    // putImageData writes green pixel at (20, 20)
    const patch = ctx.createImageData(2, 2);
    for (let i = 0; i < patch.data.length; i += 4) {
      patch.data[i] = 0;
      patch.data[i + 1] = 255;
      patch.data[i + 2] = 0;
      patch.data[i + 3] = 255;
    }
    ctx.putImageData(patch, 20, 20);
    const after = ctx.getImageData(20, 20, 1, 1);
    expect(Array.from(after.data)).toEqual([0, 255, 0, 255]);

    canvas.dispose();
  });

  it("supports paths, arcs, roundRect, CanvasPath2D, clip, and transforms", () => {
    const canvas = createCanvas(mod, 60, 60);
    const ctx = canvas.getContext("2d");

    ctx.save();
    ctx.translate(30, 30);
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fillStyle = "rgb(0, 128, 255)";
    ctx.fill();
    ctx.restore();

    const center = ctx.getImageData(30, 30, 1, 1).data;
    expect(center[0]).toBe(0);
    expect(center[1]).toBe(128);
    expect(center[2]).toBe(255);
    expect(center[3]).toBe(255);

    // Outside circle should remain transparent
    expect(Array.from(ctx.getImageData(2, 2, 1, 1).data)).toEqual([0, 0, 0, 0]);

    // CanvasPath2D SVG string + clip
    ctx.save();
    const clipPath = new CanvasPath2D("M 0 0 H 10 V 10 H 0 Z");
    ctx.clip(clipPath);
    ctx.fillStyle = "#ff00ff";
    ctx.fillRect(0, 0, 30, 30);
    ctx.restore();

    expect(Array.from(ctx.getImageData(5, 5, 1, 1).data)).toEqual([
      255, 0, 255, 255,
    ]);
    // (15, 5) was outside clipPath, so still transparent
    expect(Array.from(ctx.getImageData(15, 5, 1, 1).data)).toEqual([
      0, 0, 0, 0,
    ]);

    canvas.dispose();
  });

  it("supports gradients, shadows, filters, and globalAlpha", () => {
    const canvas = createCanvas(mod, 80, 40);
    const ctx = canvas.getContext("2d");

    const grad = ctx.createLinearGradient(0, 0, 80, 0);
    grad.addColorStop(0, "#ff0000");
    grad.addColorStop(1, "#0000ff");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 80, 40);

    const left = ctx.getImageData(1, 20, 1, 1).data;
    const right = ctx.getImageData(78, 20, 1, 1).data;
    expect(left[0]).toBeGreaterThan(200);
    expect(left[2]).toBeLessThan(50);
    expect(right[2]).toBeGreaterThan(200);
    expect(right[0]).toBeLessThan(50);

    // Shadow + filter
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 2;
    ctx.filter = "brightness(1.1)";
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = "#00ff00";
    ctx.fillRect(10, 10, 20, 20);

    const mid = ctx.getImageData(20, 20, 1, 1).data;
    expect(mid[1]).toBeGreaterThan(150);

    canvas.dispose();
  });

  it("composites another Canvas and encoded PNG bytes via drawImage", () => {
    const src = createCanvas(mod, 20, 20);
    const sctx = src.getContext("2d");
    sctx.fillStyle = "#00ff00";
    sctx.fillRect(0, 0, 20, 20);
    const pngBytes = src.encode({ format: "png" });

    const dst = createCanvas(mod, 50, 30);
    const dctx = dst.getContext("2d");
    dctx.drawImage(src, 5, 5);
    dctx.drawImage(pngBytes, 28, 5, 10, 10);

    expect(Array.from(dctx.getImageData(10, 10, 1, 1).data)).toEqual([
      0, 255, 0, 255,
    ]);
    expect(Array.from(dctx.getImageData(32, 10, 1, 1).data)).toEqual([
      0, 255, 0, 255,
    ]);

    src.dispose();
    dst.dispose();
  });

  it("encodes to PNG, WebP, JPEG, DataURL, and transfers to converter", () => {
    const canvas = createCanvas(mod, 32, 32);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#123456";
    ctx.fillRect(0, 0, 32, 32);

    const png = canvas.encode({ format: "png" });
    expect(png[0]).toBe(0x89);
    expect(png[1]).toBe(0x50);

    const webp = canvas.encode({ format: "webp", quality: 80 });
    expect(String.fromCharCode(...webp.subarray(0, 4))).toBe("RIFF");

    const jpeg = canvas.encode({ format: "jpeg", quality: 80 });
    expect(jpeg[0]).toBe(0xff);
    expect(jpeg[1]).toBe(0xd8);

    const dataUrl = canvas.toDataURL("image/png");
    expect(dataUrl.startsWith("data:image/png;base64,")).toBe(true);

    const conv = mod.converter_create_instance();
    try {
      expect(canvas.toConverter(conv)).toBe(true);
      expect(mod.converter_get_width?.(conv)).toBe(32);
      expect(mod.converter_get_height?.(conv)).toBe(32);
    } finally {
      mod.converter_destroy_instance(conv);
    }

    canvas.dispose();
    expect(() => canvas.width).toThrow();
  });

  it("preserves current path when filling or clipping with CanvasPath2D", () => {
    const canvas = createCanvas(mod, 40, 40);
    const ctx = canvas.getContext("2d");

    ctx.beginPath();
    ctx.rect(20, 0, 20, 40);

    const other = new CanvasPath2D("M 0 0 H 10 V 10 H 0 Z");
    ctx.fillStyle = "#ff0000";
    ctx.fill(other);

    // Current path (20..40, 0..40) must still be intact
    ctx.fillStyle = "#00ff00";
    ctx.fill();

    expect(Array.from(ctx.getImageData(5, 5, 1, 1).data)).toEqual([
      255, 0, 0, 255,
    ]);
    expect(Array.from(ctx.getImageData(30, 20, 1, 1).data)).toEqual([
      0, 255, 0, 255,
    ]);
    // (5, 25) is outside both paths
    expect(Array.from(ctx.getImageData(5, 25, 1, 1).data)).toEqual([
      0, 0, 0, 0,
    ]);

    canvas.dispose();
  });

  it("handles empty gradients, setLineDash validation, zero-size drawImage, and CanvasImageData validation", () => {
    const canvas = createCanvas(mod, 20, 20);
    const ctx = canvas.getContext("2d");

    // Empty gradient should not reuse previous fillStyle
    ctx.fillStyle = "#ff0000";
    const emptyGrad = ctx.createLinearGradient(0, 0, 20, 0);
    ctx.fillStyle = emptyGrad;
    ctx.fillRect(0, 0, 20, 20);
    expect(Array.from(ctx.getImageData(10, 10, 1, 1).data)).toEqual([
      0, 0, 0, 0,
    ]);

    // setLineDash: odd length duplicates, negative/NaN ignores entire array
    ctx.setLineDash([4]);
    expect(ctx.getLineDash()).toEqual([4, 4]);
    ctx.setLineDash([2, -1]);
    expect(ctx.getLineDash()).toEqual([4, 4]);
    ctx.setLineDash([2, Number.NaN]);
    expect(ctx.getLineDash()).toEqual([4, 4]);

    // drawImage with 0 width/height must be a no-op
    const src = createCanvas(mod, 10, 10);
    const sctx = src.getContext("2d");
    sctx.fillStyle = "#ff0000";
    sctx.fillRect(0, 0, 5, 10);
    sctx.fillStyle = "#0000ff";
    sctx.fillRect(5, 0, 5, 10);
    ctx.drawImage(src, 0, 0, 0, 0);
    expect(Array.from(ctx.getImageData(2, 2, 1, 1).data)).toEqual([0, 0, 0, 0]);

    // drawImage with negative dw flips horizontally
    ctx.drawImage(src, 10, 0, -10, 10);
    expect(Array.from(ctx.getImageData(2, 5, 1, 1).data)).toEqual([
      0, 0, 255, 255,
    ]);
    expect(Array.from(ctx.getImageData(8, 5, 1, 1).data)).toEqual([
      255, 0, 0, 255,
    ]);

    // canvas_get_image_data returns independent Uint8Array copies (no shared static buffer clobber)
    const raw1 = mod.canvas_get_image_data!(canvas._inst, 2, 5, 1, 1)!;
    const raw2 = mod.canvas_get_image_data!(canvas._inst, 8, 5, 1, 1)!;
    expect(Array.from(raw1)).toEqual([0, 0, 255, 255]);
    expect(Array.from(raw2)).toEqual([255, 0, 0, 255]);

    // CanvasImageData validation
    expect(() => new CanvasImageData(0, 10)).toThrow(RangeError);
    expect(() => new CanvasImageData(new Uint8ClampedArray(10), 2)).toThrow(
      RangeError,
    );

    src.dispose();
    canvas.dispose();
  });

  it("supports loadFont, fillText, strokeText, and measureText", () => {
    const req = createRequire(import.meta.url);
    const fontPath = req.resolve("katex/dist/fonts/KaTeX_Main-Regular.ttf");
    const fontBytes = new Uint8Array(readFileSync(fontPath));

    const canvas = createCanvas(mod, 160, 60);
    expect(canvas.loadFont("KaTeX_Main", fontBytes)).toBe(true);
    const ctx = canvas.getContext("2d");

    ctx.font = "28px KaTeX_Main";
    const metrics = ctx.measureText("Hello");
    expect(metrics.width).toBeGreaterThan(20);
    expect(metrics.fontBoundingBoxAscent).toBeGreaterThan(0);

    ctx.fillStyle = "#ff0000";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Hello", 80, 30);

    const img = ctx.getImageData(0, 0, 160, 60);
    let redPixels = 0;
    for (let i = 0; i < img.data.length; i += 4) {
      if (img.data[i] > 200 && img.data[i + 3] > 100) redPixels++;
    }
    expect(redPixels).toBeGreaterThan(50);

    canvas.dispose();
  });

  it("supports createPattern, getTransform, isPointInPath/Stroke, reset, and putImageData dirty rect", () => {
    // 2x2 tile: top-left red, others blue
    const tile = createCanvas(mod, 2, 2);
    const tctx = tile.getContext("2d");
    tctx.fillStyle = "#0000ff";
    tctx.fillRect(0, 0, 2, 2);
    tctx.fillStyle = "#ff0000";
    tctx.fillRect(0, 0, 1, 1);

    const canvas = createCanvas(mod, 20, 20);
    const ctx = canvas.getContext("2d");
    const pat = ctx.createPattern(tile, "repeat");
    expect(pat).not.toBeNull();
    ctx.fillStyle = pat!;
    ctx.fillRect(0, 0, 20, 20);

    // Repeating every 2px: (0,0) and (4,6) should be red; (1,0) should be blue
    expect(Array.from(ctx.getImageData(4, 6, 1, 1).data)).toEqual([
      255, 0, 0, 255,
    ]);
    expect(Array.from(ctx.getImageData(5, 6, 1, 1).data)).toEqual([
      0, 0, 255, 255,
    ]);

    // getTransform + isPointInPath + isPointInStroke
    ctx.translate(10, 5);
    ctx.scale(2, 2);
    expect(ctx.getTransform()).toEqual({ a: 2, b: 0, c: 0, d: 2, e: 10, f: 5 });

    ctx.beginPath();
    ctx.rect(0, 0, 4, 4); // maps to device (10..18, 5..13)
    expect(ctx.isPointInPath(14, 9)).toBe(true);
    expect(ctx.isPointInPath(2, 2)).toBe(false);

    ctx.lineWidth = 2;
    expect(ctx.isPointInStroke(10, 9)).toBe(true);
    expect(ctx.isPointInStroke(14, 9)).toBe(false);

    // reset clears pixels and transform
    ctx.reset();
    expect(ctx.getTransform()).toEqual({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
    expect(Array.from(ctx.getImageData(4, 6, 1, 1).data)).toEqual([0, 0, 0, 0]);

    // putImageData with dirty rect (only bottom-right 2x2 of 4x4 green patch)
    const patch = ctx.createImageData(4, 4);
    for (let i = 0; i < patch.data.length; i += 4) {
      patch.data[i] = 0;
      patch.data[i + 1] = 255;
      patch.data[i + 2] = 0;
      patch.data[i + 3] = 255;
    }
    ctx.putImageData(patch, 2, 2, 2, 2, 2, 2);
    expect(Array.from(ctx.getImageData(2, 2, 1, 1).data)).toEqual([0, 0, 0, 0]);
    expect(Array.from(ctx.getImageData(4, 4, 1, 1).data)).toEqual([
      0, 255, 0, 255,
    ]);

    tile.dispose();
    canvas.dispose();
  });

  it("encodes multi-frame CanvasAnimationEncoder to animated WebP and GIF", () => {
    const canvas = createCanvas(mod, 16, 16);
    const ctx = canvas.getContext("2d");
    const anim = createCanvasAnimation(mod);

    try {
      ctx.fillStyle = "#ff0000";
      ctx.fillRect(0, 0, 16, 16);
      anim.addFrame(canvas, 100);

      ctx.fillStyle = "#0000ff";
      ctx.fillRect(0, 0, 16, 16);
      anim.addFrame(canvas, 100);

      expect(anim.frames).toBe(2);
      const webp = anim.encode({ format: "webp", quality: 80 });
      expect(String.fromCharCode(...webp.subarray(0, 4))).toBe("RIFF");

      const gif = anim.encode({ format: "gif" });
      expect(String.fromCharCode(...gif.subarray(0, 6))).toBe("GIF89a");
    } finally {
      anim.dispose();
      canvas.dispose();
    }
  });
});
