import { toPng, toJpeg } from "html-to-image";
import jsPDF from "jspdf";
import { weekFileName } from "./week-utils";

const MAX_CANVAS_SIDE = 14_000;
const MAX_CANVAS_AREA = 42_000_000;
const PDF_PIXEL_RATIO = 2;
const IMAGE_PIXEL_RATIO = 2;
const PAGE_SAFE_GAP_PX = 10;

type PdfPageGroup = number[];

async function preloadImages(el: HTMLElement) {
  const imgs = Array.from(el.querySelectorAll("img"));
  await Promise.all(imgs.map(async (img) => {
    if (img.complete && img.naturalWidth > 0) {
      await img.decode?.().catch(() => undefined);
      return;
    }
    return new Promise<void>((resolve) => {
      img.addEventListener("load", () => resolve(), { once: true });
      img.addEventListener("error", () => resolve(), { once: true });
    });
  }));
}

function getBoardElement(el: HTMLElement): HTMLElement {
  return (el.classList.contains("qts-board") ? el : el.querySelector<HTMLElement>(".qts-board")) ?? el;
}

function elementSize(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  return {
    width: Math.ceil(Math.max(el.scrollWidth, rect.width)),
    height: Math.ceil(Math.max(el.scrollHeight, rect.height)),
  };
}

function safePixelRatio(width: number, height: number, requested: number) {
  const sideRatio = Math.min(MAX_CANVAS_SIDE / width, MAX_CANVAS_SIDE / height);
  const areaRatio = Math.sqrt(MAX_CANVAS_AREA / Math.max(width * height, 1));
  return Math.max(0.75, Math.min(requested, sideRatio, areaRatio));
}

function captureStyle(width: number, height: number): Partial<CSSStyleDeclaration> {
  return {
    width: `${width}px`,
    height: `${height}px`,
    maxWidth: "none",
    overflow: "visible",
    transform: "none",
  };
}

async function imageFromDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = dataUrl;
  await new Promise<void>((resolve) => {
    img.onload = () => resolve();
    img.onerror = () => resolve();
  });
  return img;
}

function exportFilter(node: HTMLElement | Node) {
  if (!(node instanceof HTMLElement)) return true;
  if (node.dataset?.html2canvasIgnore === "true") return false;
  if (node.dataset?.editOnly === "true") return false;
  return true;
}

async function renderFullImage(el: HTMLElement, format: "png" | "jpeg") {
  const board = getBoardElement(el);
  board.classList.add("qts-print");
  await preloadImages(board);
  const { width, height } = elementSize(board);
  const pixelRatio = safePixelRatio(width, height, IMAGE_PIXEL_RATIO);

  const options = {
    pixelRatio,
    backgroundColor: "#ffffff",
    cacheBust: false,
    skipFonts: false,
    width,
    height,
    style: captureStyle(width, height),
    filter: exportFilter,
  };

  try {
    return format === "jpeg"
      ? await toJpeg(board, { ...options, quality: 1 })
      : await toPng(board, options);
  } finally {
    board.classList.remove("qts-print");
  }
}


function buildBoardClone(board: HTMLElement, includedSections: PdfPageGroup, includeFooter: boolean, width: number) {
  const clone = board.cloneNode(true) as HTMLElement;
  clone.classList.add("qts-print");
  clone.style.width = `${width}px`;
  clone.style.maxWidth = "none";
  clone.style.margin = "0";
  clone.querySelectorAll('[data-html2canvas-ignore="true"],[data-edit-only="true"]').forEach((node) => node.remove());


  const keep = new Set(includedSections);
  Array.from(clone.querySelectorAll("table tbody")).forEach((tbody, index) => {
    if (!keep.has(index)) tbody.remove();
  });

  if (!includeFooter) {
    const table = clone.querySelector("table");
    const footer = table?.nextElementSibling;
    footer?.remove();
  }

  return clone;
}

function createExportHost(width: number, child: HTMLElement) {
  const host = document.createElement("div");
  host.style.position = "fixed";
  host.style.left = "-100000px";
  host.style.top = "0";
  host.style.width = `${width}px`;
  host.style.background = "#ffffff";
  host.style.pointerEvents = "none";
  host.style.zIndex = "-1";
  host.appendChild(child);
  document.body.appendChild(host);
  return host;
}

function measurePageClone(board: HTMLElement, sections: PdfPageGroup, includeFooter: boolean, width: number) {
  const clone = buildBoardClone(board, sections, includeFooter, width);
  const host = createExportHost(width, clone);
  const height = elementSize(clone).height;
  host.remove();
  return height;
}

function planPdfPages(board: HTMLElement, pageCssHeight: number, width: number): PdfPageGroup[] {
  const sections = Array.from(board.querySelectorAll<HTMLElement>("table tbody"));
  if (sections.length === 0) return [[]];

  const sectionHeights = sections.map((section, index) => ({
    index,
    height: Math.ceil(section.getBoundingClientRect().height),
  }));
  const fixedHeight = measurePageClone(board, [], false, width);
  const fixedHeightWithFooter = measurePageClone(board, [], true, width);
  const sectionCapacity = Math.max(1, pageCssHeight - fixedHeight - PAGE_SAFE_GAP_PX);
  const finalSectionCapacity = Math.max(1, pageCssHeight - fixedHeightWithFooter - PAGE_SAFE_GAP_PX);

  const groups: PdfPageGroup[] = [];
  let current: PdfPageGroup = [];
  let currentHeight = 0;

  for (const section of sectionHeights) {
    if (current.length > 0 && currentHeight + section.height > sectionCapacity) {
      groups.push(current);
      current = [];
      currentHeight = 0;
    }

    current.push(section.index);
    currentHeight += section.height;
  }

  if (current.length > 0) groups.push(current);

  const groupHeight = (group: PdfPageGroup) => group.reduce((sum, index) => sum + sectionHeights[index].height, 0);
  let last = groups.at(-1);
  while (last && last.length > 1 && groupHeight(last) > finalSectionCapacity) {
    const moved = last.pop();
    if (moved === undefined) break;
    groups.push([moved]);
    last = groups.at(-1);
  }

  return groups;
}

async function renderPdfPage(board: HTMLElement, sections: PdfPageGroup, includeFooter: boolean, width: number) {
  const clone = buildBoardClone(board, sections, includeFooter, width);
  const host = createExportHost(width, clone);

  try {
    await preloadImages(clone);
    const { height } = elementSize(clone);
    const dataUrl = await toPng(clone, {
      pixelRatio: safePixelRatio(width, height, PDF_PIXEL_RATIO),
      backgroundColor: "#ffffff",
      cacheBust: false,
      skipFonts: false,
      width,
      height,
      style: captureStyle(width, height),
    });
    return imageFromDataUrl(dataUrl);
  } finally {
    host.remove();
  }
}

function imageSliceDataUrl(img: HTMLImageElement, sourceY: number, sourceHeight: number) {
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth || img.width;
  canvas.height = sourceHeight;

  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, sourceY, canvas.width, sourceHeight, 0, 0, canvas.width, sourceHeight);
  return canvas.toDataURL("image/png");
}

function addImageAcrossPdfPages(pdf: jsPDF, img: HTMLImageElement, pageW: number, pageH: number, hasContent: boolean) {
  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;
  const fullHeightMm = (imgH / imgW) * pageW;

  if (fullHeightMm <= pageH + 0.1) {
    if (hasContent) pdf.addPage();
    pdf.addImage(img, "PNG", 0, 0, pageW, fullHeightMm, undefined, "FAST");
    return true;
  }

  const sliceHeightPx = Math.floor(imgW * (pageH / pageW));
  for (let y = 0; y < imgH; y += sliceHeightPx) {
    if (hasContent || y > 0) pdf.addPage();
    const sourceHeight = Math.min(sliceHeightPx, imgH - y);
    const sliceUrl = imageSliceDataUrl(img, y, sourceHeight);
    const sliceHeightMm = (sourceHeight / imgW) * pageW;
    pdf.addImage(sliceUrl, "PNG", 0, 0, pageW, sliceHeightMm, undefined, "FAST");
    hasContent = true;
  }

  return true;
}

function downloadDataUrl(dataUrl: string, name: string) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function exportPng(el: HTMLElement, monday: Date) {
  const dataUrl = await renderFullImage(el, "png");
  downloadDataUrl(dataUrl, weekFileName(monday, "png"));
}

export async function exportJpg(el: HTMLElement, monday: Date) {
  const dataUrl = await renderFullImage(el, "jpeg");
  downloadDataUrl(dataUrl, weekFileName(monday, "jpg"));
}

export async function exportPdf(el: HTMLElement, monday: Date) {
  const board = getBoardElement(el);
  await preloadImages(board);

  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
  const pageW = pdf.internal.pageSize.getWidth();   // 297
  const pageH = pdf.internal.pageSize.getHeight();  // 210
  const { width } = elementSize(board);
  const pageCssHeight = Math.floor(width * (pageH / pageW));
  const groups = planPdfPages(board, pageCssHeight, width);

  let hasContent = false;
  for (let i = 0; i < groups.length; i += 1) {
    const img = await renderPdfPage(board, groups[i], i === groups.length - 1, width);
    hasContent = addImageAcrossPdfPages(pdf, img, pageW, pageH, hasContent);
  }

  pdf.save(weekFileName(monday, "pdf"));
}
