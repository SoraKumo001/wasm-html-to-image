---
sidebar_position: 10
title: 2D Canvas API (createCanvas)
---

# 2D Canvas API (`createCanvas`)

You can drive the internal Skia CPU rasterizer directly from JavaScript/TypeScript to perform HTML5 Canvas 2D-compatible imperative drawing, image compositing, and filter effects—even in runtimes without a DOM or WebGL (Node.js, Web Workers, Cloudflare Workers).

:::tip Using `<canvas>` inside HTML documents
Pass `javascript: { canvas: true }` to `render()`, or call `installCanvasBridge(page.dom, module)` inside `createDOM()`'s `beforeStart` hook, to enable `getContext("2d")` on `<canvas>` / `OffscreenCanvas` inside page scripts and render the drawn output into the final image.
:::

---

## 1. Quick Start

```typescript
import {
  CanvasPath2D,
  createCanvas,
  htmlToImage,
  loadHtmlToImageModule,
} from "wasm-html-to-image";

const mod = await loadHtmlToImageModule();
const canvas = createCanvas(mod, 800, 450);

try {
  const ctx = canvas.getContext("2d");

  // Linear gradient background
  const grad = ctx.createLinearGradient(0, 0, 800, 450);
  grad.addColorStop(0, "#0f172a");
  grad.addColorStop(1, "#1e293b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 800, 450);

  // Rounded rectangle with drop shadow
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.roundRect(40, 180, 720, 220, 16);
  ctx.fill();
  ctx.restore();

  // CanvasPath2D with SVG path string
  ctx.fillStyle = "#38bdf8";
  ctx.fill(new CanvasPath2D("M 100 220 L 140 300 L 60 300 Z"));

  // Composite an HTML render onto the Canvas
  const header = await htmlToImage(mod, {
    value: `<div style="color: white; font-family: sans-serif; font-size: 28px;">Canvas + HTML</div>`,
    width: 720,
    format: "png",
  });
  if (header.data instanceof Uint8Array) {
    ctx.drawImage(header.data, 40, 40);
  }

  // Encode to PNG / WebP / JPEG / AVIF, etc.
  const pngBytes = canvas.encode({ format: "png" });
  const webpBytes = canvas.encode({ format: "webp", quality: 90 });
} finally {
  // Always release the WASM instance (Symbol.dispose / `using` is also supported)
  canvas.dispose();
}
```

---

## 2. API Reference

### `createCanvas(module, width?, height?)` / `Canvas`

| Method / Property | Description |
| :--- | :--- |
| `width` / `height` | Canvas dimensions in pixels (default `300 × 150`). Assigning resets the backing bitmap and context state. |
| `resize(width, height)` | Resizes both dimensions in a single allocation and resets the backing bitmap and context state. |
| `getContext("2d")` | Returns the `CanvasRenderingContext2D` instance (returns `null` for any other context ID). |
| `loadFont(name, data)` | Registers a TTF / OTF / WOFF / WOFF2 font for `fillText()`, `strokeText()`, and `measureText()`. |
| `encode(options?)` | Encodes the current bitmap into a `Uint8Array`. `options`: `{ format?: OutputFormat, quality?: number, speed?: number }` (defaults to `format: "png"`). |
| `toDataURL(type?, quality?)` | Returns a Data URL string for `"image/png"`, `"image/jpeg"`, `"image/webp"`, or `"image/avif"`. |
| `toConverter(converterInst)` | Copies the current bitmap into an `ImageConverterInstance`. |
| `appendToConverter(converterInst, delayMs?)` | Appends the current bitmap as an animation frame to an `ImageConverterInstance`. |
| `toSatoruImage(satoruInst, name)` | Transfers the current bitmap directly into a `SatoruInstance` image cache without PNG encoding/decoding. |
| `dispose()` / `[Symbol.dispose]()` | Releases the underlying WASM `CanvasInstance`. |

### `CanvasRenderingContext2D` Supported Features

* **State, Transforms & Clipping**: `save()`, `restore()`, `translate()`, `scale()`, `rotate()`, `transform()`, `setTransform()`, `resetTransform()`, `getTransform()`, `reset()`, `clip()`
* **Rectangles**: `fillRect()`, `strokeRect()`, `clearRect()`
* **Paths & Hit Testing**: `beginPath()`, `closePath()`, `moveTo()`, `lineTo()`, `quadraticCurveTo()`, `bezierCurveTo()`, `arc()`, `arcTo()`, `ellipse()`, `rect()`, `roundRect()`, `fill()`, `stroke()`, `isPointInPath()`, `isPointInStroke()`
* **Text**: `font`, `textAlign`, `textBaseline`, `direction`, `fillText()`, `strokeText()`, `measureText()` (uses fonts registered via `canvas.loadFont()`)
* **Styles & Patterns**: `fillStyle` / `strokeStyle` (CSS color strings, `CanvasGradient`, and `CanvasPattern`), `createLinearGradient()`, `createRadialGradient()`, `createConicGradient()`, `createPattern()`, `lineWidth`, `lineCap`, `lineJoin`, `miterLimit`, `setLineDash()`, `getLineDash()`, `lineDashOffset`
* **Compositing & Effects**: `globalAlpha`, `globalCompositeOperation` (26 `SkBlendMode` operations including `source-over`, `multiply`, `screen`, `overlay`, etc.), `shadowColor`, `shadowBlur`, `shadowOffsetX`, `shadowOffsetY`, `filter` (`blur()`, `brightness()`, `contrast()`, `grayscale()`, `sepia()`, `hue-rotate()`, `invert()`, `opacity()`, `drop-shadow()`)
* **Images & Pixel Data**: `drawImage()` (accepts `Uint8Array`, `ArrayBuffer`, `Canvas`, or `{ converterInst, frameIndex? }`, including negative-dimension flips), `imageSmoothingEnabled`, `imageSmoothingQuality`, `createImageData()`, `getImageData()`, `putImageData()` (7-argument dirty rect supported)

### `CanvasPath2D`

Construct reusable paths with `new CanvasPath2D(path?)` from an SVG path string (e.g. `"M 0 0 L 100 100 Z"`) or another `CanvasPath2D`, and pass them to `fill(path)`, `stroke(path)`, `clip(path)`, `isPointInPath(path, x, y)`, or `isPointInStroke(path, x, y)`.

### `createCanvasAnimation(module)` / `CanvasAnimationEncoder`

Encode multiple `Canvas` frames directly into Animated WebP, GIF, or APNG:

```typescript
import { createCanvas, createCanvasAnimation, loadHtmlToImageModule } from "wasm-html-to-image";

const mod = await loadHtmlToImageModule();
const canvas = createCanvas(mod, 200, 120);
const anim = createCanvasAnimation(mod);
try {
  const ctx = canvas.getContext("2d");
  for (const color of ["#ef4444", "#3b82f6"]) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 200, 120);
    anim.addFrame(canvas, 150);
  }
  const webp = anim.encode({ format: "webp", quality: 85, loop: 0 });
} finally {
  anim.dispose();
  canvas.dispose();
}
```

---

## 3. HTML `<canvas>` Integration (`javascript: { canvas: true }`)

When `javascript: { canvas: true }` is passed to `render()`, page scripts calling `canvas.getContext("2d")`, `OffscreenCanvas`, and `Path2D` are bridged synchronously to the Skia 2D Canvas engine, and drawn canvases are composited into the HTML output (raster renders transfer bitmaps directly inside Wasm without PNG encode/decode round-trips).

You can also pass pre-drawn `Canvas` instances directly to `render()` / `htmlToImage()` via the `canvases` option and reference them in HTML/CSS as `<img src="canvas://chart">` or `background-image: url(canvas://chart)`.

```typescript
import { render } from "wasm-html-to-image";

const result = await render({
  value: `
    <canvas id="c" width="200" height="120"></canvas>
    <script>
      const ctx = document.getElementById("c").getContext("2d");
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(10, 10, 180, 100);
    </script>
  `,
  width: 240,
  format: "png",
  javascript: { canvas: true },
});
```

When managing a page manually with `createDOM()`, call `installCanvasBridge(page.dom, mod)` inside the `beforeStart` hook and call `bridge.dispose()` when finished.

---

## 4. Current Limitations

* **System fonts**: No OS system fonts are bundled in the Wasm sandbox; call `canvas.loadFont(name, bytes)` before drawing text with `fillText()` / `strokeText()`.
* **SVG / PDF output**: `canvas.encode({ format: "svg" })` and `"pdf"` embed the rasterized canvas bitmap as a single image rather than preserving vector paths.
