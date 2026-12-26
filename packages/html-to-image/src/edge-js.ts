/**
 * The `javascript` option without Node: a page's scripts run in QuickJS (compiled to WebAssembly) on a native C DOM.
 *
 * The engine is the package `wasm-quickjs-dom` (a small JSDOM that knows nothing about images); this entry re-exports
 * it, and adds `applyJavaScript`, which hands its result to `render()`. It runs wherever WebAssembly does, `eval` or
 * not, so it also works on Cloudflare Workers and Vercel Edge. The QuickJS wasm is chosen by the runtime, so nothing
 * needs importing for it:
 *
 * ```ts
 * import { applyJavaScript } from "wasm-html-to-image/javascript";
 * import { render } from "wasm-html-to-image/workerd";
 * const png = await render(await applyJavaScript({ url: "https://example.com/", javascript: true, format: "png" }));
 * ```
 *
 * `createDOM()` keeps the page open (a small JSDOM): `await dom.eval("document.title")`, `dom.serialize()`,
 * `dom.toOptions({ format: "png" })`.
 */
import { createDOM, runPageScriptsQuickJS, type EdgeJavaScriptEngine, type ImageResourceRecord, type QuickJSDOM } from "wasm-quickjs-dom";
import type { HtmlToImageOptions, LayoutBox } from "./core.js";
import { applyScripted } from "./js-apply.js";
import { installCanvasBridge, type CanvasBridge } from "./canvas-dom.js";
import { loadHtmlToImageModule, type HtmlToImageModule } from "./loader.js";

export { createDOM, runPageScriptsQuickJS } from "wasm-quickjs-dom";
export type { CreateDOMOptions, EdgeJavaScriptEngine, ImageResourceRecord, QuickJSDOM } from "wasm-quickjs-dom";
export type { JavaScriptOptions, ScriptedPage } from "./js-apply.js";
export { enableLiveLayout } from "./live-layout.js";
export type { LiveLayout, LiveLayoutOptions } from "./live-layout.js";
export {
  installCanvasBridge,
  type CanvasBridge,
  type CanvasBridgeTarget,
  type InstallCanvasBridgeOptions,
} from "./canvas-dom.js";

export interface EdgeJavaScriptOptions extends EdgeJavaScriptEngine {
  canvasModule?: HtmlToImageModule;
  /**
   * Internal: when provided, keep the canvas bridge alive after `applyJavaScript` returns and
   * serialize `<canvas>` elements as `canvas://<id>` for zero-copy handoff into `htmlToImage()`.
   * The caller is responsible for calling `bridge.dispose()` once rendering finishes.
   */
  onZeroCopyCanvasBridge?: (bridge: CanvasBridge) => void;
}

/**
 * Apply the `javascript` option with the QuickJS engine: HTML and URL inputs are replaced by the scripted DOM.
 * Image and binary inputs, and options without `javascript`, pass through untouched.
 */
export function applyJavaScript<T extends HtmlToImageOptions>(options: T, engine: EdgeJavaScriptOptions = {}): Promise<T> {
  return applyScripted(options, async (source, option, width) => {
    const given = option === true ? {} : option;
    if (!given.canvas) {
      return runPageScriptsQuickJS(source, option, width, engine);
    }
    const mod = engine.canvasModule ?? (await loadHtmlToImageModule());
    const useZeroCopy =
      typeof engine.onZeroCopyCanvasBridge === "function" &&
      typeof mod.canvas_to_satoru_image === "function" &&
      options.format !== "svg" &&
      options.format !== "pdf";
    let canvasBridge: CanvasBridge | undefined;
    let dom: QuickJSDOM | undefined;
    let transferred = false;
    try {
      dom = await createDOM(source, {
        ...(given as Record<string, unknown>),
        width,
        quickjsWasm: engine.quickjsWasm,
        async beforeStart(page) {
          canvasBridge = await installCanvasBridge(page.dom, mod, {
            zeroCopy: useZeroCopy,
          });
        },
      });
      const html = dom.serialize();
      const baseUrl = dom.baseUrl;
      if (useZeroCopy && canvasBridge) {
        const mapped = canvasBridge.getCanvases();
        if (Object.keys(mapped).length > 0) {
          engine.onZeroCopyCanvasBridge!(canvasBridge);
          transferred = true;
          return { html, baseUrl, canvases: mapped } as unknown as {
            html: string;
            baseUrl: string;
          };
        }
      }
      return { html, baseUrl };
    } finally {
      if (!transferred) canvasBridge?.dispose();
      dom?.close();
    }
  });
}

/**
 * Lay the page out with the image engine and give the numbers to the page: afterwards `getBoundingClientRect()`,
 * `offsetWidth` and the like answer from the real layout instead of 0 (see {@link QuickJSDOM.setLayout}). Returns how
 * many elements got a box.
 *
 * `render` is the `render` of the entry you use (`wasm-html-to-image/workerd`, `/single`, ...); only its layout pass
 * runs, nothing is drawn or encoded. `options` are the render options that shape the layout (`width`, `height`,
 * `css`, `fontMap`, `mediaType`, ...). The layout is a snapshot: measure again after the page changed.
 *
 * The page stays open through that pass, so it also gets the renderer's real image timing: as resources are fetched
 * the records reach the DOM (`setImageResource`), and a page listener on an `<img>` fires its `load` / `error` at the
 * moment the renderer owns the bytes, from that one fetch (the page does not fetch images itself).
 *
 * An inline element (`<span>`, `<a>`, ...) gets the box that encloses all the line fragments it is broken into.
 *
 * ```ts
 * const dom = await createDOM({ url }, { width: 1200 });
 * await measureLayout(dom, render, { width: 1200 });
 * const h = await dom.eval("document.querySelector('main').getBoundingClientRect().height");
 * ```
 */
export async function measureLayout(
  dom: QuickJSDOM,
  render: (options: HtmlToImageOptions) => Promise<unknown>,
  options: Omit<HtmlToImageOptions, "value" | "url" | "javascript" | "onLayout" | "layoutInline"> = {},
): Promise<number> {
  const boxes: Record<number, [number, number, number, number]> = {};
  let measured = false;
  try {
    await render({
      ...(options as object),
      layoutInline: true,
      value: dom.markForLayout(),
      baseUrl: (options as { baseUrl?: string }).baseUrl ?? dom.baseUrl,
      onLayout(list: LayoutBox[]) {
        for (const b of list) {
          // `b.c` is the element's class attribute. boot.js writes the marker as the first class token, as
          // `qjsl-<n>` or `qjsl-<n> <original classes>`, so a marker is a whole whitespace-delimited token:
          // start of string or `\s` before it, end of string or `\s` after it. A longer class such as
          // `my-qjsl-12` or `qjsl-12x` is not a marker.
          const m = /(?:^|\s)qjsl-(\d+)(?:\s|$)/.exec(b.c);
          if (m) boxes[Number(m[1])] = [b.x, b.y, b.w, b.h];
        }
        measured = true;
        throw new Error("layout measured"); // the boxes are all that is wanted: skip drawing and encoding
      },
      onImageResource(url: string, record: ImageResourceRecord) {
        // The DOM is still open here: hand it the renderer's actual image transition. One fetch covers both
        // the page (events/decode/natural size) and the draw; the page never requests the bytes itself.
        dom.setImageResource(url, record);
        // `HtmlToImageOptions` has an index signature, so `Omit` flattens its properties to `unknown`.
        (options as { onImageResource?: (u: string, r: ImageResourceRecord) => void }).onImageResource?.(url, record);
      },
    } as HtmlToImageOptions);
  } catch (error) {
    if (!measured) throw error;
  }
  dom.setLayout(boxes);
  return Object.keys(boxes).length;
}
