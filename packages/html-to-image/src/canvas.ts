import { FORMAT_INT } from "./encode-args.js";
import type { OutputFormat } from "./core.js";
import type { HtmlToImageModule, WasmInstancePtr } from "./loader.js";

const enum Op {
  Save = 1,
  Restore = 2,
  Translate = 3,
  Scale = 4,
  Rotate = 5,
  Transform = 6,
  SetTransform = 7,
  ResetTransform = 8,
  ClipRect = 9,
  ClipPath = 10,
  FillRect = 11,
  StrokeRect = 12,
  ClearRect = 13,
  BeginPath = 14,
  ClosePath = 15,
  MoveTo = 16,
  LineTo = 17,
  QuadraticCurveTo = 18,
  BezierCurveTo = 19,
  Arc = 20,
  ArcTo = 21,
  Ellipse = 22,
  Rect = 23,
  RoundRect = 24,
  Fill = 25,
  Stroke = 26,
  SetFillColor = 27,
  SetStrokeColor = 28,
  SetFillLinearGradient = 29,
  SetStrokeLinearGradient = 30,
  SetFillRadialGradient = 31,
  SetStrokeRadialGradient = 32,
  SetFillConicGradient = 33,
  SetStrokeConicGradient = 34,
  SetLineWidth = 35,
  SetLineCap = 36,
  SetLineJoin = 37,
  SetMiterLimit = 38,
  SetLineDash = 39,
  SetLineDashOffset = 40,
  SetGlobalAlpha = 41,
  SetBlendMode = 42,
  SetShadow = 43,
  SetFilter = 44,
  SetImageSmoothing = 45,
  AddSvgPath = 46,
  SetFont = 47,
  SetTextAlign = 48,
  SetTextBaseline = 49,
  SetDirection = 50,
  FillText = 51,
  StrokeText = 52,
  Reset = 53,
}

export type CanvasLineCap = "butt" | "round" | "square";
export type CanvasLineJoin = "miter" | "round" | "bevel";
export type CanvasFillRule = "nonzero" | "evenodd";
export type ImageSmoothingQuality = "low" | "medium" | "high";
export type CanvasTextAlign = "start" | "end" | "left" | "right" | "center";
export type CanvasTextBaseline =
  | "top"
  | "hanging"
  | "middle"
  | "alphabetic"
  | "ideographic"
  | "bottom";
export type CanvasDirection = "ltr" | "rtl" | "inherit";
export type CanvasPatternRepetition =
  | "repeat"
  | "repeat-x"
  | "repeat-y"
  | "no-repeat"
  | "";

export interface CanvasTextMetrics {
  readonly width: number;
  readonly actualBoundingBoxLeft: number;
  readonly actualBoundingBoxRight: number;
  readonly actualBoundingBoxAscent: number;
  readonly actualBoundingBoxDescent: number;
  readonly fontBoundingBoxAscent: number;
  readonly fontBoundingBoxDescent: number;
}

export interface CanvasMatrix2D {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}
export type GlobalCompositeOperation =
  | "source-over"
  | "source-in"
  | "source-out"
  | "source-atop"
  | "destination-over"
  | "destination-in"
  | "destination-out"
  | "destination-atop"
  | "lighter"
  | "copy"
  | "xor"
  | "multiply"
  | "screen"
  | "overlay"
  | "darken"
  | "lighten"
  | "color-dodge"
  | "color-burn"
  | "hard-light"
  | "soft-light"
  | "difference"
  | "exclusion"
  | "hue"
  | "saturation"
  | "color"
  | "luminosity";

export class CanvasImageData {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
  readonly colorSpace: "srgb" = "srgb";

  constructor(sw: number, sh: number);
  constructor(data: Uint8ClampedArray, sw: number, sh?: number);
  constructor(a: number | Uint8ClampedArray, b: number, c?: number) {
    if (typeof a === "number") {
      if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) {
        throw new RangeError(
          `CanvasImageData: width and height must be positive finite numbers, got (${a}, ${b})`,
        );
      }
      this.width = Math.trunc(a);
      this.height = Math.trunc(b);
      this.data = new Uint8ClampedArray(this.width * this.height * 4);
    } else {
      if (!Number.isFinite(b) || b <= 0) {
        throw new RangeError(
          `CanvasImageData: width must be a positive finite number, got ${b}`,
        );
      }
      const w = Math.trunc(b);
      if (a.length === 0 || a.length % 4 !== 0 || (a.length / 4) % w !== 0) {
        throw new RangeError(
          `CanvasImageData: data length (${a.length}) is not a valid multiple of 4 * width (${w})`,
        );
      }
      const computedH = a.length / 4 / w;
      if (c !== undefined && (!Number.isFinite(c) || Math.trunc(c) !== computedH)) {
        throw new RangeError(
          `CanvasImageData: height (${c}) does not match data length and width (${computedH})`,
        );
      }
      this.data = a;
      this.width = w;
      this.height = computedH;
    }
  }
}

export class CanvasGradient {
  /** @internal */
  readonly _kind: "linear" | "radial" | "conic";
  /** @internal */
  readonly _params: number[];
  /** @internal */
  readonly _stops: Array<{ offset: number; color: string }> = [];

  /** @internal */
  constructor(kind: "linear" | "radial" | "conic", params: number[]) {
    this._kind = kind;
    this._params = params;
  }

  addColorStop(offset: number, color: string): void {
    if (!Number.isFinite(offset) || offset < 0 || offset > 1) {
      throw new RangeError(
        `CanvasGradient.addColorStop: offset must be between 0 and 1, got ${offset}`,
      );
    }
    this._stops.push({ offset, color: String(color) });
  }
}

export class CanvasPattern {
  /** @internal */
  readonly _source: Uint8Array | ArrayBuffer | Canvas;
  /** @internal */
  readonly _repeatMode: number;
  /** @internal */
  _matrix: number[] | null = null;

  /** @internal */
  constructor(
    source: Uint8Array | ArrayBuffer | Canvas,
    repetition: CanvasPatternRepetition,
  ) {
    this._source = source;
    this._repeatMode =
      repetition === "repeat-x"
        ? 1
        : repetition === "repeat-y"
          ? 2
          : repetition === "no-repeat"
            ? 3
            : 0;
  }

  setTransform(matrix?: Partial<CanvasMatrix2D>): void {
    if (!matrix) {
      this._matrix = null;
      return;
    }
    this._matrix = [
      matrix.a ?? 1,
      matrix.b ?? 0,
      matrix.c ?? 0,
      matrix.d ?? 1,
      matrix.e ?? 0,
      matrix.f ?? 0,
    ];
  }
}

interface PathCmd {
  op: Op;
  args?: number[];
  str?: string;
}

export class CanvasPath2D {
  /** @internal */
  readonly _cmds: PathCmd[] = [];

  constructor(path?: string | CanvasPath2D) {
    if (typeof path === "string") {
      this._cmds.push({ op: Op.AddSvgPath, str: path });
    } else if (path instanceof CanvasPath2D) {
      this._cmds.push(...path._cmds);
    }
  }

  addPath(path: CanvasPath2D): void {
    this._cmds.push(...path._cmds);
  }
  closePath(): void {
    this._cmds.push({ op: Op.ClosePath });
  }
  moveTo(x: number, y: number): void {
    this._cmds.push({ op: Op.MoveTo, args: [x, y] });
  }
  lineTo(x: number, y: number): void {
    this._cmds.push({ op: Op.LineTo, args: [x, y] });
  }
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void {
    this._cmds.push({ op: Op.QuadraticCurveTo, args: [cpx, cpy, x, y] });
  }
  bezierCurveTo(
    cp1x: number,
    cp1y: number,
    cp2x: number,
    cp2y: number,
    x: number,
    y: number,
  ): void {
    this._cmds.push({
      op: Op.BezierCurveTo,
      args: [cp1x, cp1y, cp2x, cp2y, x, y],
    });
  }
  arc(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
    counterclockwise = false,
  ): void {
    this._cmds.push({
      op: Op.Arc,
      args: [x, y, radius, startAngle, endAngle, counterclockwise ? 1 : 0],
    });
  }
  arcTo(x1: number, y1: number, x2: number, y2: number, radius: number): void {
    this._cmds.push({ op: Op.ArcTo, args: [x1, y1, x2, y2, radius] });
  }
  ellipse(
    x: number,
    y: number,
    radiusX: number,
    radiusY: number,
    rotation: number,
    startAngle: number,
    endAngle: number,
    counterclockwise = false,
  ): void {
    this._cmds.push({
      op: Op.Ellipse,
      args: [
        x,
        y,
        radiusX,
        radiusY,
        rotation,
        startAngle,
        endAngle,
        counterclockwise ? 1 : 0,
      ],
    });
  }
  rect(x: number, y: number, w: number, h: number): void {
    this._cmds.push({ op: Op.Rect, args: [x, y, w, h] });
  }
  roundRect(
    x: number,
    y: number,
    w: number,
    h: number,
    radii: number | number[] = 0,
  ): void {
    this._cmds.push({
      op: Op.RoundRect,
      args: [x, y, w, h, ...normalizeRadii(radii)],
    });
  }
}

function normalizeRadii(radii: number | number[]): number[] {
  const arr = typeof radii === "number" ? [radii] : radii;
  if (arr.length === 0) return [0, 0, 0, 0, 0, 0, 0, 0];
  if (arr.length === 1) {
    const r = Math.max(0, arr[0]);
    return [r, r, r, r, r, r, r, r];
  }
  if (arr.length === 2) {
    const a = Math.max(0, arr[0]);
    const b = Math.max(0, arr[1]);
    return [a, a, b, b, a, a, b, b];
  }
  if (arr.length === 3) {
    const a = Math.max(0, arr[0]);
    const b = Math.max(0, arr[1]);
    const c = Math.max(0, arr[2]);
    return [a, a, b, b, c, c, b, b];
  }
  const tl = Math.max(0, arr[0]);
  const tr = Math.max(0, arr[1]);
  const br = Math.max(0, arr[2]);
  const bl = Math.max(0, arr[3]);
  return [tl, tl, tr, tr, br, br, bl, bl];
}

interface StateSnapshot {
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  miterLimit: number;
  lineDash: number[];
  lineDashOffset: number;
  globalAlpha: number;
  globalCompositeOperation: GlobalCompositeOperation;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  filter: string;
  imageSmoothingEnabled: boolean;
  imageSmoothingQuality: ImageSmoothingQuality;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  direction: CanvasDirection;
}

const DEFAULT_STATE: StateSnapshot = {
  fillStyle: "#000000",
  strokeStyle: "#000000",
  lineWidth: 1,
  lineCap: "butt",
  lineJoin: "miter",
  miterLimit: 10,
  lineDash: [],
  lineDashOffset: 0,
  globalAlpha: 1,
  globalCompositeOperation: "source-over",
  shadowColor: "rgba(0, 0, 0, 0)",
  shadowBlur: 0,
  shadowOffsetX: 0,
  shadowOffsetY: 0,
  filter: "none",
  imageSmoothingEnabled: true,
  imageSmoothingQuality: "medium",
  font: "10px sans-serif",
  textAlign: "start",
  textBaseline: "alphabetic",
  direction: "ltr",
};

export type CanvasImageSource =
  | Uint8Array
  | ArrayBuffer
  | Canvas
  | { readonly _backingCanvas: Canvas }
  | { converterInst: WasmInstancePtr; frameIndex?: number };

export interface CanvasEncodeOptions {
  format?: OutputFormat;
  quality?: number;
  speed?: number;
}

function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString(
      "base64",
    );
  }
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

const BATCH_FLUSH_THRESHOLD = 4096;

export class CanvasRenderingContext2D {
  readonly canvas: Canvas;
  private readonly mod: HtmlToImageModule;
  private readonly inst: WasmInstancePtr;
  private ops: number[] = [];
  private args: number[] = [];
  private strings: string[] = [];
  private currentPath: PathCmd[] = [];
  private state: StateSnapshot = { ...DEFAULT_STATE, lineDash: [] };
  private stack: StateSnapshot[] = [];

  /** @internal */
  constructor(canvas: Canvas, mod: HtmlToImageModule, inst: WasmInstancePtr) {
    this.canvas = canvas;
    this.mod = mod;
    this.inst = inst;
  }

  /** @internal */
  _resetState(): void {
    this.ops.length = 0;
    this.args.length = 0;
    this.strings.length = 0;
    this.currentPath.length = 0;
    this.state = { ...DEFAULT_STATE, lineDash: [] };
    this.stack.length = 0;
  }

  /** @internal */
  _flush(): void {
    if (this.ops.length === 0) return;
    const opsU8 = new Uint8Array(this.ops);
    const argsF64 = new Float64Array(this.args);
    const strs = this.strings;
    this.ops = [];
    this.args = [];
    this.strings = [];
    this.mod.canvas_exec_batch!(this.inst, opsU8, argsF64, strs);
  }

  private push(op: Op, numArgs?: number[], strArgs?: string[]): void {
    this.ops.push(op);
    if (numArgs) {
      for (let i = 0; i < numArgs.length; i++) this.args.push(numArgs[i]);
    }
    if (strArgs) {
      for (let i = 0; i < strArgs.length; i++) this.strings.push(strArgs[i]);
    }
    if (this.ops.length >= BATCH_FLUSH_THRESHOLD) {
      this._flush();
    }
  }

  private pushGradient(isStroke: boolean, g: CanvasGradient): void {
    const stops = g._stops;
    if (stops.length === 0) {
      this.push(
        isStroke ? Op.SetStrokeColor : Op.SetFillColor,
        undefined,
        ["rgba(0,0,0,0)"],
      );
      return;
    }
    const numArgs = [...g._params, stops.length];
    const strArgs: string[] = [];
    for (const s of stops) {
      numArgs.push(s.offset);
      strArgs.push(s.color);
    }
    const op =
      g._kind === "linear"
        ? isStroke
          ? Op.SetStrokeLinearGradient
          : Op.SetFillLinearGradient
        : g._kind === "radial"
          ? isStroke
            ? Op.SetStrokeRadialGradient
            : Op.SetFillRadialGradient
          : isStroke
            ? Op.SetStrokeConicGradient
            : Op.SetFillConicGradient;
    this.push(op, numArgs, strArgs);
  }

  private applyPattern(isStroke: boolean, p: CanvasPattern): void {
    this._flush();
    if (p._source instanceof Canvas) {
      p._source._flush();
      this.mod.canvas_set_pattern_canvas?.(
        this.inst,
        isStroke,
        p._source._inst,
        p._repeatMode,
        p._matrix,
      );
    } else {
      this.mod.canvas_set_pattern_bytes?.(
        this.inst,
        isStroke,
        p._source,
        p._repeatMode,
        p._matrix,
      );
    }
  }

  private syncPaintStyle(isStroke: boolean): void {
    const style = isStroke ? this.state.strokeStyle : this.state.fillStyle;
    if (style instanceof CanvasGradient) {
      this.pushGradient(isStroke, style);
    } else if (style instanceof CanvasPattern) {
      this.applyPattern(isStroke, style);
    }
  }

  // --- Style & state properties ---
  get fillStyle(): string | CanvasGradient | CanvasPattern {
    return this.state.fillStyle;
  }
  set fillStyle(v: string | CanvasGradient | CanvasPattern) {
    this.state.fillStyle = v;
    if (v instanceof CanvasGradient) {
      this.pushGradient(false, v);
    } else if (v instanceof CanvasPattern) {
      this.applyPattern(false, v);
    } else {
      this.push(Op.SetFillColor, undefined, [String(v)]);
    }
  }

  get strokeStyle(): string | CanvasGradient | CanvasPattern {
    return this.state.strokeStyle;
  }
  set strokeStyle(v: string | CanvasGradient | CanvasPattern) {
    this.state.strokeStyle = v;
    if (v instanceof CanvasGradient) {
      this.pushGradient(true, v);
    } else if (v instanceof CanvasPattern) {
      this.applyPattern(true, v);
    } else {
      this.push(Op.SetStrokeColor, undefined, [String(v)]);
    }
  }

  get lineWidth(): number {
    return this.state.lineWidth;
  }
  set lineWidth(v: number) {
    if (Number.isFinite(v) && v > 0) {
      this.state.lineWidth = v;
      this.push(Op.SetLineWidth, [v]);
    }
  }

  get lineCap(): CanvasLineCap {
    return this.state.lineCap;
  }
  set lineCap(v: CanvasLineCap) {
    this.state.lineCap = v;
    this.push(Op.SetLineCap, [v === "round" ? 1 : v === "square" ? 2 : 0]);
  }

  get lineJoin(): CanvasLineJoin {
    return this.state.lineJoin;
  }
  set lineJoin(v: CanvasLineJoin) {
    this.state.lineJoin = v;
    this.push(Op.SetLineJoin, [v === "round" ? 1 : v === "bevel" ? 2 : 0]);
  }

  get miterLimit(): number {
    return this.state.miterLimit;
  }
  set miterLimit(v: number) {
    if (Number.isFinite(v) && v > 0) {
      this.state.miterLimit = v;
      this.push(Op.SetMiterLimit, [v]);
    }
  }

  get lineDashOffset(): number {
    return this.state.lineDashOffset;
  }
  set lineDashOffset(v: number) {
    if (Number.isFinite(v)) {
      this.state.lineDashOffset = v;
      this.push(Op.SetLineDashOffset, [v]);
    }
  }

  setLineDash(segments: number[]): void {
    const clean: number[] = [];
    for (let i = 0; i < segments.length; i++) {
      const n = Number(segments[i]);
      if (!Number.isFinite(n) || n < 0) return;
      clean.push(n);
    }
    const normalized = clean.length % 2 === 1 ? [...clean, ...clean] : clean;
    this.state.lineDash = normalized;
    this.push(Op.SetLineDash, [normalized.length, ...normalized]);
  }
  getLineDash(): number[] {
    return [...this.state.lineDash];
  }

  get globalAlpha(): number {
    return this.state.globalAlpha;
  }
  set globalAlpha(v: number) {
    if (Number.isFinite(v) && v >= 0 && v <= 1) {
      this.state.globalAlpha = v;
      this.push(Op.SetGlobalAlpha, [v]);
    }
  }

  get globalCompositeOperation(): GlobalCompositeOperation {
    return this.state.globalCompositeOperation;
  }
  set globalCompositeOperation(v: GlobalCompositeOperation) {
    this.state.globalCompositeOperation = v;
    this.push(Op.SetBlendMode, undefined, [String(v)]);
  }

  get shadowColor(): string {
    return this.state.shadowColor;
  }
  set shadowColor(v: string) {
    this.state.shadowColor = String(v);
    this.pushShadow();
  }
  get shadowBlur(): number {
    return this.state.shadowBlur;
  }
  set shadowBlur(v: number) {
    if (Number.isFinite(v) && v >= 0) {
      this.state.shadowBlur = v;
      this.pushShadow();
    }
  }
  get shadowOffsetX(): number {
    return this.state.shadowOffsetX;
  }
  set shadowOffsetX(v: number) {
    if (Number.isFinite(v)) {
      this.state.shadowOffsetX = v;
      this.pushShadow();
    }
  }
  get shadowOffsetY(): number {
    return this.state.shadowOffsetY;
  }
  set shadowOffsetY(v: number) {
    if (Number.isFinite(v)) {
      this.state.shadowOffsetY = v;
      this.pushShadow();
    }
  }
  private pushShadow(): void {
    this.push(
      Op.SetShadow,
      [
        this.state.shadowBlur,
        this.state.shadowOffsetX,
        this.state.shadowOffsetY,
      ],
      [this.state.shadowColor],
    );
  }

  get filter(): string {
    return this.state.filter;
  }
  set filter(v: string) {
    this.state.filter = String(v);
    this.push(Op.SetFilter, undefined, [this.state.filter]);
  }

  get imageSmoothingEnabled(): boolean {
    return this.state.imageSmoothingEnabled;
  }
  set imageSmoothingEnabled(v: boolean) {
    this.state.imageSmoothingEnabled = Boolean(v);
    this.pushSmoothing();
  }
  get imageSmoothingQuality(): ImageSmoothingQuality {
    return this.state.imageSmoothingQuality;
  }
  set imageSmoothingQuality(v: ImageSmoothingQuality) {
    this.state.imageSmoothingQuality = v;
    this.pushSmoothing();
  }
  private pushSmoothing(): void {
    const q =
      this.state.imageSmoothingQuality === "high"
        ? 2
        : this.state.imageSmoothingQuality === "medium"
          ? 1
          : 0;
    this.push(Op.SetImageSmoothing, [
      this.state.imageSmoothingEnabled ? 1 : 0,
      q,
    ]);
  }

  // --- Text properties & methods ---
  get font(): string {
    return this.state.font;
  }
  set font(v: string) {
    this.state.font = String(v);
    this.push(Op.SetFont, undefined, [this.state.font]);
  }

  get textAlign(): CanvasTextAlign {
    return this.state.textAlign;
  }
  set textAlign(v: CanvasTextAlign) {
    const code =
      v === "start"
        ? 0
        : v === "end"
          ? 1
          : v === "left"
            ? 2
            : v === "right"
              ? 3
              : v === "center"
                ? 4
                : -1;
    if (code >= 0) {
      this.state.textAlign = v;
      this.push(Op.SetTextAlign, [code]);
    }
  }

  get textBaseline(): CanvasTextBaseline {
    return this.state.textBaseline;
  }
  set textBaseline(v: CanvasTextBaseline) {
    const code =
      v === "alphabetic"
        ? 0
        : v === "top"
          ? 1
          : v === "hanging"
            ? 2
            : v === "middle"
              ? 3
              : v === "ideographic"
                ? 4
                : v === "bottom"
                  ? 5
                  : -1;
    if (code >= 0) {
      this.state.textBaseline = v;
      this.push(Op.SetTextBaseline, [code]);
    }
  }

  get direction(): CanvasDirection {
    return this.state.direction;
  }
  set direction(v: CanvasDirection) {
    if (v === "ltr" || v === "rtl" || v === "inherit") {
      this.state.direction = v;
      this.push(Op.SetDirection, [v === "rtl" ? 1 : 0]);
    }
  }

  fillText(text: string, x: number, y: number, maxWidth?: number): void {
    this.syncPaintStyle(false);
    const mw = maxWidth !== undefined ? maxWidth : -1;
    this.push(Op.FillText, [x, y, mw], [String(text)]);
  }

  strokeText(text: string, x: number, y: number, maxWidth?: number): void {
    this.syncPaintStyle(true);
    const mw = maxWidth !== undefined ? maxWidth : -1;
    this.push(Op.StrokeText, [x, y, mw], [String(text)]);
  }

  measureText(text: string): CanvasTextMetrics {
    this._flush();
    const res = this.mod.canvas_measure_text?.(this.inst, String(text));
    if (!res) {
      return {
        width: 0,
        actualBoundingBoxLeft: 0,
        actualBoundingBoxRight: 0,
        actualBoundingBoxAscent: 0,
        actualBoundingBoxDescent: 0,
        fontBoundingBoxAscent: 0,
        fontBoundingBoxDescent: 0,
      };
    }
    return res;
  }

  // --- State stack & transforms ---
  save(): void {
    this.stack.push({
      ...this.state,
      lineDash: [...this.state.lineDash],
    });
    this.push(Op.Save);
  }
  restore(): void {
    const prev = this.stack.pop();
    if (prev) this.state = prev;
    this.push(Op.Restore);
  }
  translate(x: number, y: number): void {
    this.push(Op.Translate, [x, y]);
  }
  scale(x: number, y: number): void {
    this.push(Op.Scale, [x, y]);
  }
  rotate(angle: number): void {
    this.push(Op.Rotate, [angle]);
  }
  transform(
    a: number,
    b: number,
    c: number,
    d: number,
    e: number,
    f: number,
  ): void {
    this.push(Op.Transform, [a, b, c, d, e, f]);
  }
  setTransform(
    a: number,
    b: number,
    c: number,
    d: number,
    e: number,
    f: number,
  ): void {
    this.push(Op.SetTransform, [a, b, c, d, e, f]);
  }
  resetTransform(): void {
    this.push(Op.ResetTransform);
  }
  getTransform(): CanvasMatrix2D {
    this._flush();
    const m = this.mod.canvas_get_transform?.(this.inst) ?? [1, 0, 0, 1, 0, 0];
    return {
      a: m[0] ?? 1,
      b: m[1] ?? 0,
      c: m[2] ?? 0,
      d: m[3] ?? 1,
      e: m[4] ?? 0,
      f: m[5] ?? 0,
    };
  }
  reset(): void {
    this.ops.length = 0;
    this.args.length = 0;
    this.strings.length = 0;
    this.currentPath.length = 0;
    this.state = { ...DEFAULT_STATE, lineDash: [] };
    this.stack.length = 0;
    this.push(Op.Reset);
  }

  // --- Gradients & Patterns ---
  createLinearGradient(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): CanvasGradient {
    return new CanvasGradient("linear", [x0, y0, x1, y1]);
  }
  createRadialGradient(
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number,
  ): CanvasGradient {
    return new CanvasGradient("radial", [x0, y0, r0, x1, y1, r1]);
  }
  createConicGradient(
    startAngle: number,
    x: number,
    y: number,
  ): CanvasGradient {
    return new CanvasGradient("conic", [startAngle, x, y]);
  }
  createPattern(
    image: CanvasImageSource,
    repetition: CanvasPatternRepetition | null = "repeat",
  ): CanvasPattern | null {
    const rep = (repetition || "repeat") as CanvasPatternRepetition;
    if (image instanceof Canvas) {
      return new CanvasPattern(image, rep);
    }
    if (
      image &&
      typeof image === "object" &&
      "_backingCanvas" in image &&
      (image as { _backingCanvas?: unknown })._backingCanvas instanceof Canvas
    ) {
      return new CanvasPattern(
        (image as { _backingCanvas: Canvas })._backingCanvas,
        rep,
      );
    }
    if (image instanceof Uint8Array || image instanceof ArrayBuffer) {
      return new CanvasPattern(image, rep);
    }
    return null;
  }

  // --- Rectangles ---
  fillRect(x: number, y: number, w: number, h: number): void {
    this.syncPaintStyle(false);
    this.push(Op.FillRect, [x, y, w, h]);
  }
  strokeRect(x: number, y: number, w: number, h: number): void {
    this.syncPaintStyle(true);
    this.push(Op.StrokeRect, [x, y, w, h]);
  }
  clearRect(x: number, y: number, w: number, h: number): void {
    this.push(Op.ClearRect, [x, y, w, h]);
  }

  // --- Paths ---
  private pushPath(op: Op, numArgs?: number[]): void {
    this.currentPath.push(numArgs ? { op, args: numArgs } : { op });
    this.push(op, numArgs);
  }

  beginPath(): void {
    this.currentPath.length = 0;
    this.push(Op.BeginPath);
  }
  closePath(): void {
    this.pushPath(Op.ClosePath);
  }
  moveTo(x: number, y: number): void {
    this.pushPath(Op.MoveTo, [x, y]);
  }
  lineTo(x: number, y: number): void {
    this.pushPath(Op.LineTo, [x, y]);
  }
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void {
    this.pushPath(Op.QuadraticCurveTo, [cpx, cpy, x, y]);
  }
  bezierCurveTo(
    cp1x: number,
    cp1y: number,
    cp2x: number,
    cp2y: number,
    x: number,
    y: number,
  ): void {
    this.pushPath(Op.BezierCurveTo, [cp1x, cp1y, cp2x, cp2y, x, y]);
  }
  arc(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
    counterclockwise = false,
  ): void {
    this.pushPath(Op.Arc, [
      x,
      y,
      radius,
      startAngle,
      endAngle,
      counterclockwise ? 1 : 0,
    ]);
  }
  arcTo(x1: number, y1: number, x2: number, y2: number, radius: number): void {
    this.pushPath(Op.ArcTo, [x1, y1, x2, y2, radius]);
  }
  ellipse(
    x: number,
    y: number,
    radiusX: number,
    radiusY: number,
    rotation: number,
    startAngle: number,
    endAngle: number,
    counterclockwise = false,
  ): void {
    this.pushPath(Op.Ellipse, [
      x,
      y,
      radiusX,
      radiusY,
      rotation,
      startAngle,
      endAngle,
      counterclockwise ? 1 : 0,
    ]);
  }
  rect(x: number, y: number, w: number, h: number): void {
    this.pushPath(Op.Rect, [x, y, w, h]);
  }
  roundRect(
    x: number,
    y: number,
    w: number,
    h: number,
    radii: number | number[] = 0,
  ): void {
    this.pushPath(Op.RoundRect, [x, y, w, h, ...normalizeRadii(radii)]);
  }

  private replayCmds(cmds: PathCmd[]): void {
    this.push(Op.BeginPath);
    for (const cmd of cmds) {
      this.push(
        cmd.op,
        cmd.args,
        cmd.str !== undefined ? [cmd.str] : undefined,
      );
    }
  }

  fill(fillRule?: CanvasFillRule): void;
  fill(path: CanvasPath2D, fillRule?: CanvasFillRule): void;
  fill(
    pathOrRule?: CanvasPath2D | CanvasFillRule,
    maybeRule?: CanvasFillRule,
  ): void {
    this.syncPaintStyle(false);
    let rule: CanvasFillRule = "nonzero";
    const isExternalPath = pathOrRule instanceof CanvasPath2D;
    if (isExternalPath) {
      this.replayCmds(pathOrRule._cmds);
      if (maybeRule) rule = maybeRule;
    } else if (pathOrRule) {
      rule = pathOrRule;
    }
    this.push(Op.Fill, [rule === "evenodd" ? 1 : 0]);
    if (isExternalPath) {
      this.replayCmds(this.currentPath);
    }
  }

  stroke(path?: CanvasPath2D): void {
    this.syncPaintStyle(true);
    const isExternalPath = path instanceof CanvasPath2D;
    if (isExternalPath) {
      this.replayCmds(path._cmds);
    }
    this.push(Op.Stroke);
    if (isExternalPath) {
      this.replayCmds(this.currentPath);
    }
  }

  clip(fillRule?: CanvasFillRule): void;
  clip(path: CanvasPath2D, fillRule?: CanvasFillRule): void;
  clip(
    pathOrRule?: CanvasPath2D | CanvasFillRule,
    maybeRule?: CanvasFillRule,
  ): void {
    let rule: CanvasFillRule = "nonzero";
    const isExternalPath = pathOrRule instanceof CanvasPath2D;
    if (isExternalPath) {
      this.replayCmds(pathOrRule._cmds);
      if (maybeRule) rule = maybeRule;
    } else if (pathOrRule) {
      rule = pathOrRule;
    }
    this.push(Op.ClipPath, [rule === "evenodd" ? 1 : 0]);
    if (isExternalPath) {
      this.replayCmds(this.currentPath);
    }
  }

  isPointInPath(x: number, y: number, fillRule?: CanvasFillRule): boolean;
  isPointInPath(
    path: CanvasPath2D,
    x: number,
    y: number,
    fillRule?: CanvasFillRule,
  ): boolean;
  isPointInPath(
    a: CanvasPath2D | number,
    b: number,
    c?: number | CanvasFillRule,
    d?: CanvasFillRule,
  ): boolean {
    if (a instanceof CanvasPath2D) {
      const x = b;
      const y = c as number;
      const rule = d === "evenodd" ? 1 : 0;
      this.replayCmds(a._cmds);
      this._flush();
      const hit = Boolean(
        this.mod.canvas_is_point_in_path?.(this.inst, x, y, rule),
      );
      this.replayCmds(this.currentPath);
      return hit;
    }
    const rule = c === "evenodd" ? 1 : 0;
    this._flush();
    return Boolean(this.mod.canvas_is_point_in_path?.(this.inst, a, b, rule));
  }

  isPointInStroke(x: number, y: number): boolean;
  isPointInStroke(path: CanvasPath2D, x: number, y: number): boolean;
  isPointInStroke(a: CanvasPath2D | number, b: number, c?: number): boolean {
    if (a instanceof CanvasPath2D) {
      this.replayCmds(a._cmds);
      this._flush();
      const hit = Boolean(
        this.mod.canvas_is_point_in_stroke?.(this.inst, b, c as number),
      );
      this.replayCmds(this.currentPath);
      return hit;
    }
    this._flush();
    return Boolean(this.mod.canvas_is_point_in_stroke?.(this.inst, a, b));
  }

  // --- Images & Pixel Data ---
  drawImage(image: CanvasImageSource, dx: number, dy: number): void;
  drawImage(
    image: CanvasImageSource,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ): void;
  drawImage(
    image: CanvasImageSource,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ): void;
  drawImage(
    image: CanvasImageSource,
    a: number,
    b: number,
    c?: number,
    d?: number,
    e?: number,
    f?: number,
    g?: number,
    h?: number,
  ): void {
    this._flush();
    let sx = 0,
      sy = 0,
      sw = 0,
      sh = 0,
      dx = a,
      dy = b,
      dw = 0,
      dh = 0,
      hasSrc = false,
      hasDstSize = false;
    if (e !== undefined) {
      sx = a;
      sy = b;
      sw = c!;
      sh = d!;
      dx = e;
      dy = f!;
      dw = g!;
      dh = h!;
      hasSrc = true;
      hasDstSize = true;
    } else if (c !== undefined) {
      dw = c;
      dh = d!;
      hasDstSize = true;
    }

    if (hasDstSize && (dw === 0 || dh === 0)) return;
    if (hasSrc && (sw === 0 || sh === 0)) return;

    const backingCanvas =
      image instanceof Canvas
        ? image
        : image &&
            typeof image === "object" &&
            "_backingCanvas" in image &&
            (image as { _backingCanvas?: unknown })._backingCanvas instanceof Canvas
          ? (image as { _backingCanvas: Canvas })._backingCanvas
          : null;

    if (backingCanvas) {
      backingCanvas._flush();
      this.mod.canvas_draw_canvas!(
        this.inst,
        backingCanvas._inst,
        sx,
        sy,
        sw,
        sh,
        dx,
        dy,
        dw,
        dh,
        hasSrc,
      );
    } else if (image instanceof Uint8Array || image instanceof ArrayBuffer) {
      this.mod.canvas_draw_image_bytes!(
        this.inst,
        image,
        sx,
        sy,
        sw,
        sh,
        dx,
        dy,
        dw,
        dh,
        hasSrc,
      );
    } else if (
      image &&
      typeof image === "object" &&
      "converterInst" in image
    ) {
      this.mod.canvas_draw_converter!(
        this.inst,
        image.converterInst,
        image.frameIndex ?? 0,
        sx,
        sy,
        sw,
        sh,
        dx,
        dy,
        dw,
        dh,
        hasSrc,
      );
    }
  }

  createImageData(sw: number, sh: number): CanvasImageData;
  createImageData(imagedata: CanvasImageData): CanvasImageData;
  createImageData(
    swOrData: number | CanvasImageData,
    sh?: number,
  ): CanvasImageData {
    const w = typeof swOrData === "number" ? swOrData : swOrData.width;
    const h = typeof swOrData === "number" ? sh! : swOrData.height;
    return new CanvasImageData(w, h);
  }

  getImageData(
    sx: number,
    sy: number,
    sw: number,
    sh: number,
  ): CanvasImageData {
    this._flush();
    const view = this.mod.canvas_get_image_data!(this.inst, sx, sy, sw, sh);
    if (!view) {
      return this.createImageData(sw, sh);
    }
    return new CanvasImageData(new Uint8ClampedArray(view), sw, sh);
  }

  putImageData(
    imagedata: CanvasImageData,
    dx: number,
    dy: number,
    dirtyX?: number,
    dirtyY?: number,
    dirtyWidth?: number,
    dirtyHeight?: number,
  ): void {
    this._flush();
    if (
      dirtyX !== undefined &&
      dirtyY !== undefined &&
      dirtyWidth !== undefined &&
      dirtyHeight !== undefined &&
      typeof this.mod.canvas_put_image_data_dirty === "function"
    ) {
      this.mod.canvas_put_image_data_dirty(
        this.inst,
        imagedata.data,
        dx,
        dy,
        imagedata.width,
        imagedata.height,
        dirtyX,
        dirtyY,
        dirtyWidth,
        dirtyHeight,
      );
      return;
    }
    this.mod.canvas_put_image_data!(
      this.inst,
      imagedata.data,
      dx,
      dy,
      imagedata.width,
      imagedata.height,
    );
  }
}

export class Canvas {
  private readonly mod: HtmlToImageModule;
  /** @internal */
  readonly _inst: WasmInstancePtr;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private disposed = false;

  constructor(module: HtmlToImageModule, width = 300, height = 150) {
    if (
      typeof module.canvas_create_instance !== "function" ||
      typeof module.canvas_exec_batch !== "function"
    ) {
      throw new Error(
        "This build of wasm-html-to-image does not include 2D canvas bindings (canvas_*); rebuild the wasm module.",
      );
    }
    const inst = module.canvas_create_instance(width, height);
    if (!inst) {
      throw new Error(
        `Failed to create Canvas (${width}x${height}): invalid dimensions or allocation failure.`,
      );
    }
    this.mod = module;
    this._inst = inst;
  }

  private ensureAlive(): void {
    if (this.disposed) {
      throw new Error("Canvas has already been disposed.");
    }
  }

  resize(width: number, height: number): void {
    this.ensureAlive();
    this.mod.canvas_resize!(this._inst, width, height);
    this.ctx2d?._resetState();
  }

  get width(): number {
    this.ensureAlive();
    return this.mod.canvas_get_width!(this._inst);
  }
  set width(w: number) {
    this.ensureAlive();
    const h = this.mod.canvas_get_height!(this._inst);
    this.resize(w, h);
  }

  get height(): number {
    this.ensureAlive();
    return this.mod.canvas_get_height!(this._inst);
  }
  set height(h: number) {
    this.ensureAlive();
    const w = this.mod.canvas_get_width!(this._inst);
    this.resize(w, h);
  }

  getContext(contextId: "2d"): CanvasRenderingContext2D;
  getContext(contextId: string): CanvasRenderingContext2D | null;
  getContext(contextId: string): CanvasRenderingContext2D | null {
    this.ensureAlive();
    if (contextId !== "2d") return null;
    if (!this.ctx2d) {
      this.ctx2d = new CanvasRenderingContext2D(this, this.mod, this._inst);
    }
    return this.ctx2d;
  }

  /** @internal */
  _flush(): void {
    this.ensureAlive();
    this.ctx2d?._flush();
  }

  encode(options: CanvasEncodeOptions = {}): Uint8Array {
    this._flush();
    const format: OutputFormat = options.format ?? "png";
    const formatInt = FORMAT_INT[format];
    if (formatInt === undefined || formatInt < 0) {
      throw new Error(`Unsupported canvas encode format: ${format}`);
    }
    const quality = options.quality ?? (format === "png" ? 100 : 85);
    const speed = options.speed ?? 6;
    const view = this.mod.canvas_encode!(this._inst, formatInt, quality, speed);
    if (!view) {
      throw new Error(`Failed to encode canvas to ${format}.`);
    }
    return new Uint8Array(view);
  }

  toDataURL(type = "image/png", quality?: number): string {
    const mime = type.toLowerCase();
    const format: OutputFormat =
      mime === "image/jpeg"
        ? "jpeg"
        : mime === "image/webp"
          ? "webp"
          : mime === "image/avif"
            ? "avif"
            : "png";
    const q =
      quality !== undefined
        ? Math.round(Math.max(0, Math.min(1, quality)) * 100)
        : undefined;
    const bytes = this.encode({ format, quality: q });
    const outMime =
      format === "jpeg"
        ? "image/jpeg"
        : format === "webp"
          ? "image/webp"
          : format === "avif"
            ? "image/avif"
            : "image/png";
    return `data:${outMime};base64,${uint8ToBase64(bytes)}`;
  }

  loadFont(name: string, data: Uint8Array | ArrayBuffer): boolean {
    this.ensureAlive();
    return Boolean(this.mod.canvas_load_font?.(this._inst, name, data));
  }

  toConverter(converterInst: WasmInstancePtr): boolean {
    this._flush();
    return Boolean(this.mod.canvas_to_converter!(this._inst, converterInst));
  }

  appendToConverter(converterInst: WasmInstancePtr, delayMs = 100): boolean {
    this._flush();
    return Boolean(
      this.mod.canvas_append_to_converter?.(
        this._inst,
        converterInst,
        Math.max(0, Math.round(delayMs)),
      ),
    );
  }

  toSatoruImage(satoruInst: WasmInstancePtr, name: string): boolean {
    this._flush();
    return Boolean(
      this.mod.canvas_to_satoru_image?.(this._inst, satoruInst, name),
    );
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.mod.canvas_destroy_instance?.(this._inst);
  }

  [Symbol.dispose](): void {
    this.dispose();
  }
}

export interface CanvasAnimationEncodeOptions {
  format?: "webp" | "gif" | "png";
  quality?: number;
  speed?: number;
  /** Number of animation loops (`0` = infinite, default `0`). */
  loop?: number;
}

export class CanvasAnimationEncoder {
  private readonly mod: HtmlToImageModule;
  private readonly converterInst: WasmInstancePtr;
  private frameCount = 0;
  private disposed = false;

  constructor(module: HtmlToImageModule) {
    if (typeof module.canvas_append_to_converter !== "function") {
      throw new Error(
        "This build of wasm-html-to-image does not include canvas_append_to_converter; rebuild the wasm module.",
      );
    }
    this.mod = module;
    this.converterInst = module.converter_create_instance();
  }

  private ensureAlive(): void {
    if (this.disposed) {
      throw new Error("CanvasAnimationEncoder has already been disposed.");
    }
  }

  addFrame(canvas: Canvas, delayMs = 100): this {
    this.ensureAlive();
    if (!canvas.appendToConverter(this.converterInst, delayMs)) {
      throw new Error("Failed to append canvas frame to animation encoder.");
    }
    this.frameCount++;
    return this;
  }

  get frames(): number {
    return this.frameCount;
  }

  encode(options: CanvasAnimationEncodeOptions = {}): Uint8Array {
    this.ensureAlive();
    if (this.frameCount === 0) {
      throw new Error("CanvasAnimationEncoder: no frames have been added.");
    }
    const format = options.format ?? "webp";
    const formatInt = FORMAT_INT[format];
    const quality = options.quality ?? 85;
    const speed = options.speed ?? 6;
    const loop = Math.max(0, Math.trunc(options.loop ?? 0));
    const out = this.mod.converter_encode!(
      this.converterInst,
      formatInt,
      quality,
      speed,
      true,
      loop,
    ) as Uint8Array | null | undefined;
    if (!out) {
      throw new Error(`Failed to encode animated ${format}.`);
    }
    return new Uint8Array(out);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.mod.converter_destroy_instance(this.converterInst);
  }

  [Symbol.dispose](): void {
    this.dispose();
  }
}

export function createCanvas(
  module: HtmlToImageModule,
  width = 300,
  height = 150,
): Canvas {
  return new Canvas(module, width, height);
}

export function createCanvasAnimation(
  module: HtmlToImageModule,
): CanvasAnimationEncoder {
  return new CanvasAnimationEncoder(module);
}
