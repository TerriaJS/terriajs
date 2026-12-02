import L from "leaflet";
import Color from "terriajs-cesium/Source/Core/Color";
import writeTextToCanvas from "terriajs-cesium/Source/Core/writeTextToCanvas";

/**
 * Draws billboards (image and icon markers) for one data source on a single canvas,
 * instead of one DOM element per billboard. With thousands of billboards, DOM markers
 * made pans and zooms slow: the browser has to lay out, paint and composite every one.
 */

/** Extra canvas around the viewport, as a fraction of the map size, so panning doesn't show empty edges */
const PADDING = 0.2;

/** Size (device pixels) of the cells used to skip identical icons drawn on top of each other */
const DEDUPE_CELL = 2;

/** Size (CSS pixels) of the cells used to find the icons under the mouse */
const HIT_CELL = 64;

/** One billboard on the canvas. Fields mirror the Cesium BillboardGraphics values used to draw it. */
export class BillboardItem<T = unknown> {
  image: CanvasImageSource | undefined;
  /** Natural image size, used when width or height isn't set */
  imageWidth = 0;
  imageHeight = 0;
  width: number | undefined;
  height: number | undefined;
  scale = 1;
  horizontalOrigin = 0;
  verticalOrigin = 0;
  pixelOffsetX = 0;
  pixelOffsetY = 0;
  /** Clockwise, radians; 0 for none */
  rotation = 0;
  /** Labels are drawn after all billboards, so they stay on top */
  isLabel = false;

  /** Position on the canvas (CSS pixels), from the last full draw */
  x = 0;
  y = 0;
  /** Size and anchor, cached at each full draw (see cacheLayout) */
  dw = 0;
  dh = 0;
  ax = 0;
  ay = 0;

  cacheLayout() {
    this.dw = this.drawWidth;
    this.dh = this.drawHeight;
    this.ax = this.anchorX;
    this.ay = this.anchorY;
  }

  constructor(
    readonly owner: T,
    public latlng: L.LatLng
  ) {}

  /** Used by LeafletGeomVisualizer.getLatLngBounds */
  getLatLng() {
    return this.latlng;
  }

  get drawWidth() {
    return this.width ?? this.imageWidth * this.scale;
  }

  get drawHeight() {
    return this.height ?? this.imageHeight * this.scale;
  }

  /** Offset from the billboard's position to the icon's top-left corner (same as the old DOM marker anchor) */
  get anchorX() {
    return (
      (this.drawWidth / 2) * (1 - this.horizontalOrigin) - this.pixelOffsetX
    );
  }

  get anchorY() {
    return (
      (this.drawHeight / 2) * (1 + this.verticalOrigin) - this.pixelOffsetY
    );
  }

  /** Whether canvas point (px, py) is inside the icon (rotation ignored), as of the last cacheLayout */
  contains(x: number, y: number, px: number, py: number) {
    const left = x - this.ax;
    const top = y - this.ay;
    return (
      px >= left && px <= left + this.dw && py >= top && py <= top + this.dh
    );
  }
}

export interface BillboardCanvasHandlers<T> {
  click(owner: T, event: L.LeafletMouseEvent): void;
  mousedown(owner: T, event: L.LeafletMouseEvent): void;
}

export class BillboardCanvasLayer<T = unknown> extends L.Layer {
  private readonly _items = new Map<string, BillboardItem<T>>();
  private _canvas: HTMLCanvasElement | undefined;
  private _ctx: CanvasRenderingContext2D | null = null;
  /** Layer point of the canvas's top-left corner */
  private _origin = L.point(0, 0);
  private _cssWidth = 0;
  private _cssHeight = 0;
  private _dpr = 1;
  /**
   * Items in draw order: by latitude, north first, so lower icons overlap higher ones, as DOM
   * markers did. Screen y follows latitude at every zoom, so it's sorted only when items are
   * added, removed or moved, not on every zoom frame of a flyTo or pinch zoom.
   */
  private _order: BillboardItem<T>[] = [];
  private _orderDirty = true;
  private _redrawFrame: number | undefined;
  private _hovering = false;
  /** Items overlapping each HIT_CELL, in draw order; built on the first hit test after a full draw */
  private _hitCells: BillboardItem<T>[][] | undefined;
  private _hitCellsWide = 0;
  /** Which sprites have been drawn at which device pixels in the current frame */
  private readonly _drawn = new DrawnPixels();
  /** Bumped whenever items change, so _reset knows when it can skip */
  private _version = 0;
  private _lastResetKey = "";
  private _zIndex = 0;

  constructor(
    private readonly _handlers: BillboardCanvasHandlers<T>,
    options?: L.LayerOptions
  ) {
    super(options);
  }

  setItem(id: string, item: BillboardItem<T>) {
    this._version++;
    if (this._items.get(id) !== item) {
      this._items.set(id, item);
      this._orderDirty = true;
    }
    this.redraw();
  }

  /** Moves an item to a new position */
  moveItem(item: BillboardItem<T>, latlng: L.LatLng) {
    if (latlng.lat !== item.latlng.lat) this._orderDirty = true;
    item.latlng = latlng;
    this.redraw();
  }

  removeItem(id: string) {
    this._version++;
    if (this._items.delete(id)) {
      this._orderDirty = true;
      this.redraw();
    }
  }

  /** Stacking order among billboard canvases in the pane (higher draws on top) */
  setZIndex(zIndex: number) {
    this._zIndex = zIndex;
    if (this._canvas) this._canvas.style.zIndex = String(zIndex);
  }

  /** Redraws on the next animation frame (coalesced) */
  redraw() {
    this._version++;
    if (!this._map || this._redrawFrame !== undefined) return;
    this._redrawFrame = requestAnimationFrame(() => {
      this._redrawFrame = undefined;
      this._reset();
    });
  }

  onAdd(_map: L.Map) {
    // leaflet-zoom-animated: Leaflet's stylesheet animates its transform in step with the tiles
    const canvas = (this._canvas = L.DomUtil.create(
      "canvas",
      "leaflet-terria-billboards leaflet-zoom-animated"
    ) as HTMLCanvasElement);
    canvas.style.position = "absolute";
    canvas.style.zIndex = String(this._zIndex);
    // Clicks are hit-tested from map events, so let them through to layers underneath
    canvas.style.pointerEvents = "none";
    this._ctx = canvas.getContext("2d");
    this.getPane()!.appendChild(canvas);
    this._reset();
    return this;
  }

  onRemove(map: L.Map) {
    if (this._redrawFrame !== undefined)
      cancelAnimationFrame(this._redrawFrame);
    this._redrawFrame = undefined;
    this._canvas?.remove();
    this._canvas = undefined;
    this._ctx = null;
    if (this._hovering) setHovering(map, this, false);
    this._hovering = false;
    return this;
  }

  getEvents() {
    const events: { [name: string]: L.LeafletEventHandlerFn } = {
      viewreset: this._reset,
      zoom: this._reset,
      moveend: this._reset,
      resize: this._reset,
      click: this._onClick as L.LeafletEventHandlerFn,
      mousedown: this._onMousedown as L.LeafletEventHandlerFn,
      mousemove: this._onMousemove as L.LeafletEventHandlerFn
    };
    if ((this._map as any)?._zoomAnimated) {
      events.zoomanim = this._animateZoom as L.LeafletEventHandlerFn;
    }
    return events;
  }

  /** Re-position the canvas over the current view and draw every billboard */
  private _reset() {
    const map = this._map;
    const canvas = this._canvas;
    if (!map || !canvas || !this._ctx) return;
    // Leave the canvas's zoom transform alone until the zoom animation ends
    if (isAnimatingZoom(map)) return;

    const size = map.getSize();
    const dpr = window.devicePixelRatio || 1;
    const pad = size.multiplyBy(PADDING).round();
    this._origin = map.containerPointToLayerPoint(pad.multiplyBy(-1)).round();
    const cssWidth = size.x + 2 * pad.x;
    const cssHeight = size.y + 2 * pad.y;
    if (
      cssWidth !== this._cssWidth ||
      cssHeight !== this._cssHeight ||
      dpr !== this._dpr
    ) {
      this._cssWidth = cssWidth;
      this._cssHeight = cssHeight;
      this._dpr = dpr;
      canvas.width = Math.round(cssWidth * dpr);
      canvas.height = Math.round(cssHeight * dpr);
      // Exactly one canvas pixel per device pixel, so the browser doesn't resample it
      canvas.style.width = `${canvas.width / dpr}px`;
      canvas.style.height = `${canvas.height / dpr}px`;
    }
    // A zoom ends with both a zoom and a moveend event: skip the second full redraw
    const key = `${map.getZoom()}|${this._origin.x},${this._origin.y}|${cssWidth}x${cssHeight}|${dpr}|${this._version}`;
    if (key === this._lastResetKey) return;
    this._lastResetKey = key;
    L.DomUtil.setPosition(canvas, this._origin);
    // At fractional pixel ratios the canvas can land on a fractional device-pixel offset and be
    // resampled (blurry outlines). Nudge it onto whole device pixels.
    const rect = canvas.getBoundingClientRect();
    const dx = (Math.round(rect.left * dpr) - rect.left * dpr) / dpr;
    const dy = (Math.round(rect.top * dpr) - rect.top * dpr) / dpr;
    if (Math.abs(dx) > 1e-3 || Math.abs(dy) > 1e-3) {
      canvas.style.transform += ` translate(${dx}px, ${dy}px)`;
    }

    const origin = this._origin;
    for (const item of this._items.values()) {
      const p = map.latLngToLayerPoint(item.latlng);
      item.x = p.x - origin.x;
      item.y = p.y - origin.y;
      item.cacheLayout();
    }
    this._hitCells = undefined;
    if (this._orderDirty) {
      const byLatitude = (a: BillboardItem<T>, b: BillboardItem<T>) =>
        b.latlng.lat - a.latlng.lat;
      const items = [...this._items.values()];
      this._order = [
        ...items.filter((item) => !item.isLabel).sort(byLatitude),
        ...items.filter((item) => item.isLabel).sort(byLatitude)
      ];
      this._orderDirty = false;
    }
    this._draw();
  }

  /** Draws every billboard at its position from the last full draw */
  private _draw() {
    const ctx = this._ctx;
    if (!ctx) return;
    const dpr = this._dpr;
    const w = this._cssWidth;
    const h = this._cssHeight;
    // Draw in device pixels, copying pre-rendered sprites 1:1 at whole-pixel positions:
    // much cheaper than scaling (or re-rasterising an SVG) for every icon on every frame
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    const pixelsWide = ctx.canvas.width;
    const pixelsHigh = ctx.canvas.height;
    // Overlap is checked per DEDUPE_CELL x DEDUPE_CELL block of device pixels
    const cellsWide = Math.ceil(pixelsWide / DEDUPE_CELL);
    this._drawn.reset(cellsWide * Math.ceil(pixelsHigh / DEDUPE_CELL));
    const order = this._order;
    for (let i = 0; i < order.length; i++) {
      const item = order[i];
      if (!item.image) continue;
      const dw = item.dw;
      const dh = item.dh;
      const left = item.x - item.ax;
      const top = item.y - item.ay;
      // Skip icons entirely outside the canvas
      if (left > w || top > h || left + dw < 0 || top + dh < 0) continue;
      const sprite = getSprite(item.image, dw, dh, dpr);
      if (item.rotation) {
        ctx.save();
        ctx.translate(
          Math.round((left + dw / 2) * dpr),
          Math.round((top + dh / 2) * dpr)
        );
        ctx.rotate(item.rotation);
        ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
        ctx.restore();
      } else {
        const px = Math.round(left * dpr);
        const py = Math.round(top * dpr);
        // Zoomed out, thousands of identical icons land on (almost) the same pixels: draw an
        // icon only once per cell; any skipped copy is at most a device pixel away
        if (
          px >= 0 &&
          py >= 0 &&
          px < pixelsWide &&
          py < pixelsHigh &&
          this._drawn.testAndSet(
            sprite,
            Math.floor(py / DEDUPE_CELL) * cellsWide +
              Math.floor(px / DEDUPE_CELL)
          )
        ) {
          continue;
        }
        ctx.drawImage(sprite, px, py);
      }
    }
  }

  /**
   * Animate a zoom by scaling the canvas with a CSS transform, as Leaflet does for tiles and its
   * own vector renderers: the browser runs it in the same transition as the tiles, so icons stay
   * on their positions however slow the page is. Icons scale with the map until the zoom ends
   * and they're drawn again at their size.
   */
  private _animateZoom(e: L.ZoomAnimEvent) {
    const map = this._map as any;
    if (!map || !this._canvas) return;
    const offset = map._latLngToNewLayerPoint(
      map.layerPointToLatLng(this._origin),
      e.zoom,
      e.center
    );
    L.DomUtil.setTransform(this._canvas, offset, map.getZoomScale(e.zoom));
    // Always draw again when the zoom ends, which also replaces the transform
    this._lastResetKey = "";
  }

  /** Topmost billboard under a map mouse event, if any */
  private _hit(e: L.LeafletMouseEvent): BillboardItem<T> | undefined {
    if (!this._map || isAnimatingZoom(this._map) || !e.layerPoint) return;
    const px = e.layerPoint.x - this._origin.x;
    const py = e.layerPoint.y - this._origin.y;
    const cells = this._getHitCells();
    const cx = Math.floor(px / HIT_CELL);
    const cy = Math.floor(py / HIT_CELL);
    if (cx < 0 || cy < 0 || cx >= this._hitCellsWide) return;
    const items = cells[cy * this._hitCellsWide + cx];
    if (!items) return;
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      if (item.contains(item.x, item.y, px, py)) return item;
    }
  }

  /**
   * Hit-testing every icon on every mousemove took about 8 ms with 150,000 icons: index the
   * drawn icons by the cells they overlap, so a hit test only checks the icons near the mouse.
   */
  private _getHitCells(): BillboardItem<T>[][] {
    if (this._hitCells) return this._hitCells;
    const wide = (this._hitCellsWide = Math.ceil(this._cssWidth / HIT_CELL));
    const high = Math.ceil(this._cssHeight / HIT_CELL);
    const cells: BillboardItem<T>[][] = (this._hitCells = []);
    for (const item of this._order) {
      if (!item.image) continue;
      const left = item.x - item.ax;
      const top = item.y - item.ay;
      const x0 = Math.max(0, Math.floor(left / HIT_CELL));
      const x1 = Math.min(wide - 1, Math.floor((left + item.dw) / HIT_CELL));
      const y0 = Math.max(0, Math.floor(top / HIT_CELL));
      const y1 = Math.min(high - 1, Math.floor((top + item.dh) / HIT_CELL));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          (cells[y * wide + x] ??= []).push(item);
        }
      }
    }
    return cells;
  }

  private _onClick(e: L.LeafletMouseEvent) {
    const item = this._hit(e);
    if (item) this._handlers.click(item.owner, e);
  }

  private _onMousedown(e: L.LeafletMouseEvent) {
    const item = this._hit(e);
    if (item) this._handlers.mousedown(item.owner, e);
  }

  private _onMousemove(e: L.LeafletMouseEvent) {
    const hovering = this._hit(e) !== undefined;
    if (hovering !== this._hovering && this._map) {
      this._hovering = hovering;
      setHovering(this._map, this, hovering);
    }
  }
}

/**
 * Per-frame record of where each sprite has been drawn: one bit per device pixel per sprite.
 * Only the first MAX_SPRITES sprites in a frame are tracked (about 1 MB each for a typical
 * canvas); icons using any others are always drawn.
 */
class DrawnPixels {
  private static readonly MAX_SPRITES = 16;
  private readonly _bits = new Map<object, Uint32Array>();
  private _pool: Uint32Array[] = [];
  private _words = 0;

  /** Start a new frame for a canvas of `pixels` device pixels */
  reset(pixels: number) {
    const words = Math.ceil(pixels / 32);
    if (words !== this._words) {
      this._words = words;
      this._pool = [];
      this._bits.clear();
      return;
    }
    for (const bits of this._bits.values()) {
      bits.fill(0);
      this._pool.push(bits);
    }
    this._bits.clear();
  }

  /** Whether `sprite` was already drawn at `pixel` this frame; marks it as drawn if not */
  testAndSet(sprite: object, pixel: number): boolean {
    let bits = this._bits.get(sprite);
    if (!bits) {
      if (this._bits.size >= DrawnPixels.MAX_SPRITES) return false;
      bits = this._pool.pop() ?? new Uint32Array(this._words);
      this._bits.set(sprite, bits);
    }
    const word = pixel >>> 5;
    const mask = 1 << (pixel & 31);
    if (bits[word] & mask) return true;
    bits[word] |= mask;
    return false;
  }
}

/** Whether Leaflet is running a zoom animation (it has no public API for this) */
function isAnimatingZoom(map: L.Map): boolean {
  return !!(map as any)._animatingZoom;
}

/** Billboard layers with the mouse over one of their icons, by map */
const hoveringLayers = new WeakMap<L.Map, Set<object>>();

/** Records whether a layer is hovering, and shows the pointer while any layer on the map is */
function setHovering(map: L.Map, layer: object, hovering: boolean) {
  let layers = hoveringLayers.get(map);
  if (!layers) {
    layers = new Set();
    hoveringLayers.set(map, layers);
  }
  if (hovering) layers.add(layer);
  else layers.delete(layer);
  setPointerCursor(map, layers.size > 0);
}

/**
 * Show or clear the pointer cursor over the map. Set inline as important: Terria's stylesheet has
 * `.leaflet-container { cursor: auto !important }`, and Leaflet's .leaflet-grab would win over
 * a .leaflet-interactive class on the container anyway.
 */
function setPointerCursor(map: L.Map, on: boolean) {
  const style = map.getContainer().style;
  if (on) style.setProperty("cursor", "pointer", "important");
  else style.removeProperty("cursor");
}

/** Images pre-rendered at each size they're drawn at, by source image */
const sprites = new WeakMap<object, Map<string, HTMLCanvasElement>>();

/**
 * The image rendered at width x height CSS pixels for this device pixel ratio, created once. A
 * canvas already that size (a label, or a tinted image) is used as it is.
 */
export function getSprite(
  image: CanvasImageSource,
  width: number,
  height: number,
  dpr: number
): HTMLCanvasElement {
  const pw = Math.max(1, Math.round(width * dpr));
  const ph = Math.max(1, Math.round(height * dpr));
  if (
    image instanceof HTMLCanvasElement &&
    image.width === pw &&
    image.height === ph
  ) {
    return image;
  }
  let bySize = sprites.get(image);
  if (!bySize) {
    bySize = new Map();
    sprites.set(image, bySize);
  }
  const key = `${pw}x${ph}`;
  let sprite = bySize.get(key);
  if (!sprite) {
    sprite = document.createElement("canvas");
    sprite.width = pw;
    sprite.height = ph;
    sprite.getContext("2d")?.drawImage(image, 0, 0, pw, ph);
    bySize.set(key, sprite);
  }
  return sprite;
}

export interface LabelImageOptions {
  font: string;
  fill: boolean;
  stroke: boolean;
  fillColor: Color;
  strokeColor: Color;
  strokeWidth: number;
  backgroundColor: Color;
}

/** Padding around label text, in CSS pixels */
const LABEL_PADDING = 5;
const MAX_CACHED_LABELS = 4096;
const labelImages = new Map<string, HTMLCanvasElement>();

/** Identifies the image for a label, to tell whether it needs re-rendering */
export function labelImageKey(
  text: string,
  options: LabelImageOptions,
  dpr: number
): string {
  return [
    text,
    options.font,
    options.fill,
    options.stroke,
    options.fillColor.toCssColorString(),
    options.strokeColor.toCssColorString(),
    options.strokeWidth,
    options.backgroundColor.toCssColorString(),
    dpr
  ].join("|");
}

/**
 * Renders label text at the device pixel ratio, so it stays sharp, and shares the image
 * between labels with the same text and style.
 */
export function getLabelImage(
  key: string,
  text: string,
  options: LabelImageOptions,
  dpr: number
): HTMLCanvasElement | undefined {
  const cached = labelImages.get(key);
  if (cached) {
    labelImages.delete(key);
    labelImages.set(key, cached);
    return cached;
  }
  const image = writeTextToCanvas(text, {
    font: scaleFontSize(options.font, dpr),
    fill: options.fill,
    stroke: options.stroke,
    fillColor: options.fillColor,
    strokeColor: options.strokeColor,
    strokeWidth: options.strokeWidth * dpr,
    backgroundColor: options.backgroundColor,
    padding: LABEL_PADDING * dpr
  });
  if (!image) return;
  labelImages.set(key, image);
  if (labelImages.size > MAX_CACHED_LABELS) {
    labelImages.delete(labelImages.keys().next().value!);
  }
  return image;
}

/** Reading a canvas context's font back gives its size in px, whatever unit it was set in */
let fontContext: CanvasRenderingContext2D | null | undefined;

function scaleFontSize(font: string, scale: number) {
  fontContext ??= document.createElement("canvas").getContext("2d");
  if (fontContext) {
    // writeTextToCanvas falls back to this font when the given one is invalid
    fontContext.font = "10px sans-serif";
    fontContext.font = font;
    font = fontContext.font;
  }
  return font.replace(
    /(\d*\.?\d+)px/,
    (_match, size: string) => `${Number(size) * scale}px`
  );
}

type BillboardImage = HTMLImageElement | HTMLCanvasElement;

/**
 * How long the images of a destroyed cache stay available to a new one. A style change
 * replaces a layer's data source, and with it the visualizer and its cache; the new one
 * picks up the old images instead of drawing a frame without icons while they reload.
 */
export const RELEASED_IMAGES_MS = 1000;

/** Images of destroyed caches, by key, kept for RELEASED_IMAGES_MS */
const releasedImages = new Map<string, Promise<BillboardImage>>();

/**
 * Billboard images (loaded, and tinted) for one data source, by URL and colour. They're kept
 * until the cache is destroyed with its data source's visualizer.
 */
export class BillboardImageCache {
  private readonly images = new Map<string, Promise<BillboardImage>>();

  /**
   * Loads a billboard image once per URL and colour. A colour other than white tints the
   * image by multiplying its pixels, as the DOM markers did. A failed load isn't kept, so the
   * next request for the image tries again.
   */
  load(url: string, color: Color): Promise<BillboardImage> {
    const tint = !color.equals(Color.WHITE);
    const key = tint ? `${color.toCssColorString()}|${url}` : url;
    const cached = this.images.get(key) ?? releasedImages.get(key);
    if (cached) {
      this.keep(key, cached);
      return cached;
    }
    const result = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      if (tint) img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    }).then((img) => (tint ? tintImage(img, color) : img));
    this.keep(key, result);
    return result;
  }

  /** Releases the images, after RELEASED_IMAGES_MS for a cache that replaces this one */
  destroy() {
    const images = [...this.images];
    this.images.clear();
    for (const [key, image] of images) releasedImages.set(key, image);
    setTimeout(() => {
      for (const [key, image] of images) {
        if (releasedImages.get(key) === image) releasedImages.delete(key);
      }
    }, RELEASED_IMAGES_MS);
  }

  private keep(key: string, image: Promise<BillboardImage>) {
    this.images.set(key, image);
    image.catch(() => {
      if (this.images.get(key) === image) this.images.delete(key);
      if (releasedImages.get(key) === image) releasedImages.delete(key);
    });
  }
}

function tintImage(img: HTMLImageElement, color: Color): BillboardImage {
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const context = canvas.getContext("2d");
  if (!context) return img;
  context.drawImage(img, 0, 0);
  const data = context.getImageData(0, 0, canvas.width, canvas.height);
  const normClr = [color.red, color.green, color.blue, color.alpha];
  for (let i = 0; i < data.data.length; i += 4) {
    for (let j = 0; j < 4; j++) {
      data.data[i + j] *= normClr[j];
    }
  }
  context.putImageData(data, 0, 0);
  return canvas;
}
