/**
 * Client-side export helpers: render the hidden result sheet node to a PNG or
 * a multi-page A4 PDF. Heavy libraries (html-to-image, jsPDF) are loaded lazily
 * so the calculator's initial bundle stays small.
 */

function triggerDownload(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

async function waitForFonts(): Promise<void> {
  try {
    if (typeof document !== 'undefined' && 'fonts' in document) {
      await document.fonts.ready;
    }
  } catch {
    // Font loading API unavailable — proceed with system fonts.
  }
}

async function renderNodeToPng(node: HTMLElement): Promise<string> {
  const { toPng } = await import('html-to-image');
  await waitForFonts();
  return toPng(node, {
    pixelRatio: 2,
    backgroundColor: '#ffffff',
    cacheBust: true,
    width: node.scrollWidth,
    height: node.scrollHeight,
    // The live node is parked off-screen; the cloned node rendered inside the
    // export SVG must sit at the origin so it is not clipped out of the image.
    style: {
      position: 'static',
      left: 'auto',
      top: 'auto',
      zIndex: 'auto',
      pointerEvents: 'auto',
      margin: '0',
    },
  });
}

export async function exportReportAsImage(node: HTMLElement, filename: string): Promise<void> {
  const dataUrl = await renderNodeToPng(node);
  triggerDownload(dataUrl, filename);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not render the report image.'));
    image.src = src;
  });
}

/**
 * Convert the rendered report node into an A4 PDF. The PNG is sliced into page
 * sized canvases so long result sheets flow across multiple pages without being
 * shrunk to unreadable text.
 */
export async function exportReportAsPdf(node: HTMLElement, filename: string): Promise<void> {
  const [{ jsPDF }, dataUrl] = await Promise.all([import('jspdf'), renderNodeToPng(node)]);
  const image = await loadImage(dataUrl);

  const pdf = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 24;
  const contentWidth = pageWidth - margin * 2;
  const contentHeight = pageHeight - margin * 2;

  const scale = contentWidth / image.naturalWidth; // pt per source pixel
  const pageSlicePx = Math.max(1, Math.floor(contentHeight / scale));

  const sliceCanvas = document.createElement('canvas');
  const sliceCtx = sliceCanvas.getContext('2d');
  if (!sliceCtx) throw new Error('Canvas is not available in this browser.');

  let offsetY = 0;
  let pageIndex = 0;
  while (offsetY < image.naturalHeight) {
    const sliceHeightPx = Math.min(pageSlicePx, image.naturalHeight - offsetY);
    sliceCanvas.width = image.naturalWidth;
    sliceCanvas.height = sliceHeightPx;
    sliceCtx.fillStyle = '#ffffff';
    sliceCtx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
    sliceCtx.drawImage(
      image,
      0,
      offsetY,
      image.naturalWidth,
      sliceHeightPx,
      0,
      0,
      image.naturalWidth,
      sliceHeightPx,
    );
    const pageImage = sliceCanvas.toDataURL('image/png');
    if (pageIndex > 0) pdf.addPage();
    pdf.addImage(pageImage, 'PNG', margin, margin, contentWidth, sliceHeightPx * scale, undefined, 'FAST');
    offsetY += sliceHeightPx;
    pageIndex += 1;
  }

  pdf.save(filename);
}
