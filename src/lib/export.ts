import jsPDF from "jspdf";
import { domToCanvas } from "modern-screenshot";

async function snapshot(el: HTMLElement) {
  return domToCanvas(el, {
    scale: 3,
    backgroundColor: "#ffffff",
    width: el.offsetWidth,
    height: el.offsetHeight,
  });
}

export async function exportPDF(el: HTMLElement, filename: string) {
  const canvas = await snapshot(el);
  const img = canvas.toDataURL("image/jpeg", 0.95);
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const w = pdf.internal.pageSize.getWidth();
  const h = pdf.internal.pageSize.getHeight();
  pdf.addImage(img, "JPEG", 0, 0, w, h);
  pdf.save(`${filename}.pdf`);
}

export async function exportImage(el: HTMLElement, filename: string, type: "png" | "jpg") {
  const canvas = await snapshot(el);
  const mime = type === "png" ? "image/png" : "image/jpeg";
  const url = canvas.toDataURL(mime, 0.97);
  
  // Abrir em nova aba
  const win = window.open();
  if (win) {
    win.document.write(`<img src="${url}" alt="${filename}" style="max-width: 100%; height: auto;" />`);
    win.document.title = filename;
    win.document.close();
  }

  // Manter o download também para conveniência
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}.${type}`;
  a.click();
}
