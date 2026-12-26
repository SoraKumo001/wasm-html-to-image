import { describe, expect, it } from "vitest";
import { createCanvas, render } from "../src/single.js";
import {
  createDOM,
  installCanvasBridge,
  type CanvasBridge,
} from "../src/edge-js.js";
import { loadHtmlToImageModule } from "../src/loader.js";

function pixelAt(
  data: Uint8Array,
  width: number,
  x: number,
  y: number,
): [number, number, number, number] {
  const i = (y * width + x) * 4;
  return [data[i], data[i + 1], data[i + 2], data[i + 3]];
}

describe("HTML <canvas> + wasm-quickjs-dom integration", () => {
  it("renders <canvas> drawn by inline <script> via render({ javascript: { canvas: true } })", async () => {
    const html = `<!DOCTYPE html>
      <html>
        <body style="margin:0;padding:0;background:#ffffff;">
          <canvas id="c" width="100" height="80"></canvas>
          <script>
            const c = document.getElementById("c");
            const ctx = c.getContext("2d");
            ctx.fillStyle = "#ff0000";
            ctx.fillRect(0, 0, 50, 80);
            ctx.fillStyle = "#00ff00";
            ctx.fillRect(50, 0, 50, 80);
            const p = new Path2D("M 10 10 H 30 V 30 H 10 Z");
            ctx.fillStyle = "#0000ff";
            ctx.fill(p);
          </script>
        </body>
      </html>`;

    const res = await render({
      value: html,
      width: 100,
      height: 80,
      format: "raw",
      javascript: { canvas: true, settleMs: 0 },
    });

    expect(res.data).toBeInstanceOf(Uint8Array);
    const rgba = res.data as Uint8Array;
    // (20, 20) is inside the blue Path2D square
    expect(pixelAt(rgba, 100, 20, 20)).toEqual([0, 0, 255, 255]);
    // (40, 40) is red
    expect(pixelAt(rgba, 100, 40, 40)).toEqual([255, 0, 0, 255]);
    // (75, 40) is green
    expect(pixelAt(rgba, 100, 75, 40)).toEqual([0, 255, 0, 255]);
  });

  it("supports getImageData, putImageData, toDataURL, resize, and OffscreenCanvas via installCanvasBridge", async () => {
    const mod = await loadHtmlToImageModule();
    let bridge: CanvasBridge | undefined;
    const dom = await createDOM(
      { html: `<canvas id="c" width="20" height="20"></canvas>` },
      {
        settleMs: 0,
        async beforeStart(page) {
          bridge = await installCanvasBridge(page.dom, mod);
        },
      },
    );

    try {
      const result = await dom.eval(() => {
        const c = document.getElementById("c") as HTMLCanvasElement;
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = "#112233";
        ctx.fillRect(0, 0, 20, 20);
        const px = ctx.getImageData(5, 5, 1, 1);
        const url = c.toDataURL("image/png");

        // OffscreenCanvas
        const oc = new OffscreenCanvas(10, 10);
        const octx = oc.getContext("2d")!;
        octx.fillStyle = "#00ff00";
        octx.fillRect(0, 0, 10, 10);
        const opx = octx.getImageData(2, 2, 1, 1);

        return {
          px: Array.from(px.data),
          isPngUrl: url.startsWith("data:image/png;base64,"),
          opx: Array.from(opx.data),
        };
      });

      expect(result.px).toEqual([0x11, 0x22, 0x33, 255]);
      expect(result.isPngUrl).toBe(true);
      expect(result.opx).toEqual([0, 255, 0, 255]);
    } finally {
      bridge?.dispose();
      dom.close();
    }
  });

  it("supports host-driven 2D canvas drawing on JSDOM / Vitest window globals", async () => {
    const { JSDOM } = await import("wasm-quickjs-dom/jsdom");
    const dom = new JSDOM(`<!DOCTYPE html><canvas id="c" width="30" height="30"></canvas>`);
    const bridge = await installCanvasBridge(dom);

    try {
      const doc = dom.window.document;
      const canvas = doc.getElementById("c") as HTMLCanvasElement;
      const ctx = canvas.getContext("2d")!;
      expect(ctx).not.toBeNull();
      expect(ctx.canvas).toBe(canvas);

      ctx.fillStyle = "#ff0000";
      ctx.fillRect(0, 0, 30, 30);

      const px = ctx.getImageData(10, 10, 1, 1);
      expect(px.data).toBeInstanceOf(Uint8ClampedArray);
      expect(Array.from(px.data)).toEqual([255, 0, 0, 255]);

      const url = canvas.toDataURL("image/png");
      expect(url.startsWith("data:image/png;base64,")).toBe(true);

      // Drawing one HTMLCanvasElement into another on the host
      const canvas2 = doc.createElement("canvas") as HTMLCanvasElement;
      canvas2.width = 30;
      canvas2.height = 30;
      const ctx2 = canvas2.getContext("2d")!;
      ctx2.drawImage(canvas, 0, 0);
      expect(Array.from(ctx2.getImageData(15, 15, 1, 1).data)).toEqual([
        255, 0, 0, 255,
      ]);
    } finally {
      bridge.dispose();
      dom.close();
    }
  });

  it("works when installed on Vitest global window (register / unregister)", async () => {
    const { register, unregister } = await import("wasm-quickjs-dom/jsdom");
    register({ url: "http://localhost:3000" });
    const bridge = await installCanvasBridge(globalThis.window);

    try {
      const canvas = document.createElement("canvas");
      canvas.width = 40;
      canvas.height = 40;
      document.body.appendChild(canvas);

      const ctx = canvas.getContext("2d")!;
      expect(ctx).not.toBeNull();

      // Path2D + fill + ImageData on globalThis
      const path = new Path2D("M 5 5 H 25 V 25 H 5 Z");
      ctx.fillStyle = "rgb(0, 200, 100)";
      ctx.fill(path);

      const hit = ctx.getImageData(10, 10, 1, 1);
      expect(hit).toBeInstanceOf(ImageData);
      expect(Array.from(hit.data)).toEqual([0, 200, 100, 255]);

      const miss = ctx.getImageData(35, 35, 1, 1);
      expect(Array.from(miss.data)).toEqual([0, 0, 0, 0]);

      // Resize via setAttribute (how React updates <canvas width={...} height={...} />)
      canvas.setAttribute("width", "60");
      canvas.setAttribute("height", "60");
      ctx.fillStyle = "#112233";
      ctx.fillRect(0, 0, 60, 60);
      expect(Array.from(ctx.getImageData(50, 50, 1, 1).data)).toEqual([
        0x11, 0x22, 0x33, 255,
      ]);

      // OffscreenCanvas on globalThis
      const offscreen = new OffscreenCanvas(20, 20);
      const octx = offscreen.getContext("2d")!;
      octx.fillStyle = "#123456";
      octx.fillRect(0, 0, 20, 20);
      const blob = await offscreen.convertToBlob({ type: "image/png" });
      expect(blob.type).toBe("image/png");
      expect(blob.size).toBeGreaterThan(20);

      // Re-setting same width via setAttribute clears the canvas per spec
      canvas.setAttribute("width", "60");
      expect(Array.from(ctx.getImageData(50, 50, 1, 1).data)).toEqual([
        0, 0, 0, 0,
      ]);
    } finally {
      bridge.dispose();
      unregister();
    }
  });

  it("blocks disallowed guest provider ops, normalizes lineDash/MIME, and cleans up on dispose", async () => {
    const mod = await loadHtmlToImageModule();
    let bridge: CanvasBridge | undefined;
    const dom = await createDOM(
      { html: `<canvas id="c" width="20" height="20"></canvas>` },
      {
        settleMs: 0,
        async beforeStart(page) {
          bridge = await installCanvasBridge(page.dom, mod);
        },
      },
    );

    try {
      const res = await dom.eval(async () => {
        const c = document.getElementById("c") as HTMLCanvasElement;
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = "#00aa55";
        ctx.fillRect(0, 0, 20, 20);

        // Attempt to tamper with host CanvasRenderingContext2D internals via __canvasProvider
        const prov = (globalThis as Record<string, unknown>).__canvasProvider as (
          s: string,
        ) => string;
        prov(
          JSON.stringify({
            t: "batch",
            id: (c as unknown as { __cid: number }).__cid,
            ops: [
              ["prop", "inst", 0],
              ["prop", "__proto__", {}],
              ["_resetState"],
            ],
          }),
        );

        // LineDash parity
        ctx.setLineDash([3]);
        const dash1 = ctx.getLineDash();
        ctx.setLineDash([1, -2]);
        const dash2 = ctx.getLineDash();

        // Unsupported MIME falls back to image/png in Blob.type
        const oc = new OffscreenCanvas(4, 4);
        const octx = oc.getContext("2d")!;
        octx.fillStyle = "#112233";
        octx.fillRect(0, 0, 4, 4);
        const blob = await oc.convertToBlob({ type: "image/gif" });

        return {
          px: Array.from(ctx.getImageData(5, 5, 1, 1).data),
          dash1,
          dash2,
          blobType: blob.type,
        };
      });

      expect(res.px).toEqual([0, 0xaa, 0x55, 255]);
      expect(res.dash1).toEqual([3, 3]);
      expect(res.dash2).toEqual([3, 3]);
      expect(res.blobType).toBe("image/png");

      // After dispose, bridge hooks should be removed cleanly
      bridge?.dispose();
      const afterDispose = await dom.eval(() => {
        const g = globalThis as Record<string, unknown>;
        const c2 = document.createElement("canvas");
        return {
          hasProvider: "__canvasProvider" in g,
          ctx: c2.getContext("2d"),
        };
      });
      expect(afterDispose.hasProvider).toBe(false);
      expect(afterDispose.ctx).toBeNull();
    } finally {
      bridge?.dispose();
      dom.close();
    }
  });

  it("supports createPattern, getTransform, isPointInPath, reset, dirty putImageData, and drawImage(<img>) in guest scripts", async () => {
    const mod = await loadHtmlToImageModule();
    let bridge: CanvasBridge | undefined;
    const dom = await createDOM(
      { html: `<canvas id="c" width="20" height="20"></canvas>` },
      {
        settleMs: 0,
        async beforeStart(page) {
          bridge = await installCanvasBridge(page.dom, mod);
        },
      },
    );

    try {
      const res = await dom.eval(() => {
        const tile = document.createElement("canvas");
        tile.width = 4;
        tile.height = 4;
        const tctx = tile.getContext("2d")!;
        tctx.fillStyle = "#ff00ff";
        tctx.fillRect(0, 0, 4, 4);
        const pngDataUrl = tile.toDataURL("image/png");

        const c = document.getElementById("c") as HTMLCanvasElement;
        const ctx = c.getContext("2d")!;

        // drawImage from <img> with data: URL
        const img = document.createElement("img");
        img.src = pngDataUrl;
        ctx.drawImage(img, 0, 0, 8, 8);
        const imgPx = Array.from(ctx.getImageData(4, 4, 1, 1).data);

        // createPattern from canvas
        const pat = ctx.createPattern(tile, "repeat")!;
        ctx.fillStyle = pat;
        ctx.fillRect(10, 0, 10, 10);
        const patPx = Array.from(ctx.getImageData(15, 5, 1, 1).data);

        // getTransform & isPointInPath & reset
        ctx.translate(2, 3);
        const tr = ctx.getTransform();
        ctx.beginPath();
        ctx.rect(0, 0, 5, 5);
        const hit = ctx.isPointInPath(4, 5);
        const miss = ctx.isPointInPath(15, 15);

        ctx.reset();
        const afterReset = Array.from(ctx.getImageData(4, 4, 1, 1).data);

        return { imgPx, patPx, tr, hit, miss, afterReset };
      });

      expect(res.imgPx).toEqual([255, 0, 255, 255]);
      expect(res.patPx).toEqual([255, 0, 255, 255]);
      expect(res.tr).toEqual({ a: 1, b: 0, c: 0, d: 1, e: 2, f: 3 });
      expect(res.hit).toBe(true);
      expect(res.miss).toBe(false);
      expect(res.afterReset).toEqual([0, 0, 0, 0]);
    } finally {
      bridge?.dispose();
      dom.close();
    }
  });

  it("composites pre-drawn Canvas zero-copy via render({ canvases }) and bridge zeroCopy mode", async () => {
    const mod = await loadHtmlToImageModule();
    const chart = createCanvas(mod, 40, 40);
    try {
      const ctx = chart.getContext("2d");
      ctx.fillStyle = "#ff8800";
      ctx.fillRect(0, 0, 40, 40);

      const res = await render({
        value: `<!DOCTYPE html><body style="margin:0;padding:0;"><img src="canvas://chart" width="40" height="40"></body>`,
        width: 40,
        height: 40,
        format: "raw",
        canvases: { "canvas://chart": chart },
      });

      const rgba = res.data as Uint8Array;
      expect(pixelAt(rgba, 40, 20, 20)).toEqual([0xff, 0x88, 0x00, 255]);
    } finally {
      chart.dispose();
    }

    // Bridge zeroCopy mode emits canvas:// URLs instead of base64 PNG data URLs
    let bridge: CanvasBridge | undefined;
    const dom = await createDOM(
      {
        html: `<canvas id="c" width="20" height="20"></canvas><script>
          const ctx = document.getElementById("c").getContext("2d");
          ctx.fillStyle = "#00ccff";
          ctx.fillRect(0, 0, 20, 20);
        </script>`,
      },
      {
        settleMs: 0,
        async beforeStart(page) {
          bridge = await installCanvasBridge(page.dom, mod, { zeroCopy: true });
        },
      },
    );

    try {
      const serialized = dom.serialize();
      expect(serialized).toContain("url(canvas://");
      expect(serialized).not.toContain("data:image/png;base64,");
      const canvases = bridge!.getCanvases();
      expect(Object.keys(canvases).length).toBe(1);

      const res = await render({
        value: serialized,
        width: 20,
        height: 20,
        format: "raw",
        canvases,
      });
      expect(pixelAt(res.data as Uint8Array, 20, 10, 10)).toEqual([
        0x00, 0xcc, 0xff, 255,
      ]);
    } finally {
      bridge?.dispose();
      dom.close();
    }
  });
});
