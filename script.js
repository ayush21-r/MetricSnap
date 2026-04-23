const PHOTO_WIDTH_MM = 35;
const PHOTO_HEIGHT_MM = 45;
const PAGE_PADDING_MM = 5;
const EXPORT_DPI = 300;

const PAGE_SIZES = {
  a4: { label: "A4", widthMm: 210, heightMm: 297, printRule: "A4 portrait" },
  letter: { label: "Letter", widthMm: 215.9, heightMm: 279.4, printRule: "Letter portrait" },
};

const imageInput = document.getElementById("imageInput");
const pageSizeSelect = document.getElementById("pageSize");
const spacingRange = document.getElementById("spacingRange");
const spacingValue = document.getElementById("spacingValue");
const borderToggle = document.getElementById("borderToggle");
const guidesToggle = document.getElementById("guidesToggle");
const previewImage = document.getElementById("previewImage");
const previewPlaceholder = document.getElementById("previewPlaceholder");
const photoCount = document.getElementById("photoCount");
const gridInfo = document.getElementById("gridInfo");
const sheet = document.getElementById("sheet");
const sheetGrid = document.getElementById("sheetGrid");
const sheetEmpty = document.getElementById("sheetEmpty");
const printButtons = document.querySelectorAll("#printButton, #mobilePrintButton");
const pngButtons = document.querySelectorAll("#downloadPngButton, #mobileDownloadPngButton");
const pdfButtons = document.querySelectorAll("#downloadPdfButton, #mobileDownloadPdfButton");

let uploadedImageUrl = "";
let pageStyleTag = null;

function mmToCm(mm) {
  return `${mm / 10}cm`;
}

function getPageSettings() {
  return PAGE_SIZES[pageSizeSelect.value];
}

function setSheetDimensions() {
  const page = getPageSettings();

  document.documentElement.style.setProperty("--sheet-width", mmToCm(page.widthMm));
  document.documentElement.style.setProperty("--sheet-height", mmToCm(page.heightMm));
  document.documentElement.style.setProperty("--photo-width", mmToCm(PHOTO_WIDTH_MM));
  document.documentElement.style.setProperty("--photo-height", mmToCm(PHOTO_HEIGHT_MM));
  document.documentElement.style.setProperty("--page-padding", mmToCm(PAGE_PADDING_MM));
}

function updatePrintPageRule() {
  const page = getPageSettings();

  if (!pageStyleTag) {
    pageStyleTag = document.createElement("style");
    document.head.appendChild(pageStyleTag);
  }

  pageStyleTag.textContent = `@page { size: ${page.printRule}; margin: 0; }`;
}

function calculateGrid() {
  const page = getPageSettings();
  const spacingMm = Number(spacingRange.value);
  const usableWidth = page.widthMm - PAGE_PADDING_MM * 2;
  const usableHeight = page.heightMm - PAGE_PADDING_MM * 2;

  // Use the real printable area and current spacing to determine the
  // maximum number of fixed-size passport photos that fit on the page.
  const columns = Math.max(1, Math.floor((usableWidth + spacingMm) / (PHOTO_WIDTH_MM + spacingMm)));
  const rows = Math.max(1, Math.floor((usableHeight + spacingMm) / (PHOTO_HEIGHT_MM + spacingMm)));
  const usedWidth = columns * PHOTO_WIDTH_MM + (columns - 1) * spacingMm;
  const usedHeight = rows * PHOTO_HEIGHT_MM + (rows - 1) * spacingMm;
  const remainingWidth = Math.max(0, usableWidth - usedWidth);
  const remainingHeight = Math.max(0, usableHeight - usedHeight);

  return {
    columns,
    rows,
    total: columns * rows,
    spacingMm,
    remainingWidth,
    remainingHeight,
    page,
  };
}

function renderSheet() {
  const { columns, rows, total, spacingMm, remainingWidth, remainingHeight, page } = calculateGrid();
  const showBorder = borderToggle.checked;
  const showGuides = guidesToggle.checked;

  spacingValue.textContent = spacingMm;
  photoCount.textContent = uploadedImageUrl ? total : 0;
  gridInfo.textContent = `${columns} columns × ${rows} rows on ${page.label}`;

  document.documentElement.style.setProperty("--photo-gap", mmToCm(spacingMm));
  sheetGrid.style.gridTemplateColumns = `repeat(${columns}, ${mmToCm(PHOTO_WIDTH_MM)})`;
  sheetGrid.style.paddingInline = mmToCm(remainingWidth / 2);
  sheetGrid.style.paddingBlock = mmToCm(remainingHeight / 2);
  sheetGrid.classList.toggle("show-guides", showGuides);

  sheetGrid.innerHTML = "";

  // The upload helper message should only appear when there is no image.
  // We toggle a class explicitly so the behavior stays reliable after upload,
  // page changes, spacing changes, or a manual input reset.
  if (!uploadedImageUrl) {
    sheetEmpty.classList.remove("is-hidden");
    return;
  }

  sheetEmpty.classList.add("is-hidden");

  for (let index = 0; index < total; index += 1) {
    const columnIndex = index % columns;
    const rowIndex = Math.floor(index / columns);
    const isFirstColumn = columnIndex === 0;
    const isLastColumn = columnIndex === columns - 1;
    const isFirstRow = rowIndex === 0;
    const isLastRow = rowIndex === rows - 1;
    const photoFrame = document.createElement("div");
    photoFrame.className = `sheet-photo${showBorder ? " with-border" : ""}`;

    // Cutting guides are applied per tile so every photo can get
    // matching inner and outer dashed edges without affecting spacing.
    if (showGuides && isFirstColumn) {
      photoFrame.classList.add("first-col");
    }

    if (showGuides && isLastColumn) {
      photoFrame.classList.add("last-col");
    }

    if (showGuides && isFirstRow) {
      photoFrame.classList.add("first-row");
    }

    if (showGuides && isLastRow) {
      photoFrame.classList.add("last-row");
    }

    if (showGuides && !isLastColumn) {
      photoFrame.classList.add("cut-right");
    }

    if (showGuides && !isLastRow) {
      photoFrame.classList.add("cut-bottom");
    }

    const image = document.createElement("img");
    image.src = uploadedImageUrl;
    image.alt = `Passport photo ${index + 1}`;
    image.draggable = false;

    const photoBox = document.createElement("div");
    photoBox.className = "photo-box";
    photoBox.appendChild(image);

    const topGuide = document.createElement("span");
    topGuide.className = "guide-top";
    topGuide.setAttribute("aria-hidden", "true");

    const leftGuide = document.createElement("span");
    leftGuide.className = "guide-left";
    leftGuide.setAttribute("aria-hidden", "true");

    const rightGuide = document.createElement("span");
    rightGuide.className = "guide-right";
    rightGuide.setAttribute("aria-hidden", "true");

    const bottomGuide = document.createElement("span");
    bottomGuide.className = "guide-bottom";
    bottomGuide.setAttribute("aria-hidden", "true");

    photoFrame.appendChild(topGuide);
    photoFrame.appendChild(leftGuide);
    photoFrame.appendChild(rightGuide);
    photoFrame.appendChild(bottomGuide);
    photoFrame.appendChild(photoBox);
    sheetGrid.appendChild(photoFrame);
  }
}

function updatePreview() {
  if (!uploadedImageUrl) {
    previewImage.hidden = true;
    previewPlaceholder.hidden = false;
    return;
  }

  previewImage.src = uploadedImageUrl;
  previewImage.hidden = false;
  previewPlaceholder.hidden = true;
}

function handleImageUpload(event) {
  const file = event.target.files[0];

  if (!file) {
    if (uploadedImageUrl) {
      URL.revokeObjectURL(uploadedImageUrl);
    }

    uploadedImageUrl = "";
    updatePreview();
    renderSheet();
    return;
  }

  if (uploadedImageUrl) {
    URL.revokeObjectURL(uploadedImageUrl);
  }

  uploadedImageUrl = URL.createObjectURL(file);
  updatePreview();
  renderSheet();
}

function createExportSheet() {
  const exportSheet = sheet.cloneNode(true);

  exportSheet.style.position = "fixed";
  exportSheet.style.left = "-10000px";
  exportSheet.style.top = "0";
  exportSheet.style.margin = "0";
  exportSheet.style.border = "0";
  exportSheet.style.borderRadius = "0";
  exportSheet.style.boxShadow = "none";
  exportSheet.style.background = "#ffffff";
  exportSheet.style.backdropFilter = "none";
  exportSheet.style.webkitBackdropFilter = "none";

  return exportSheet;
}

async function renderSheetToCanvas() {
  if (!uploadedImageUrl) {
    window.alert("Please upload a photo before downloading the sheet.");
    return null;
  }

  if (typeof window.html2canvas !== "function") {
    window.alert("Download tools are still loading. Please try again in a moment.");
    return null;
  }

  const page = getPageSettings();
  const exportSheet = createExportSheet();
  document.body.appendChild(exportSheet);

  try {
    // Capture the same sheet layout at 300 DPI equivalent so PNG and PDF
    // downloads stay crisp and match the print-ready preview.
    const scale = EXPORT_DPI / 96;

    return await window.html2canvas(exportSheet, {
      backgroundColor: "#ffffff",
      scale,
      useCORS: true,
      logging: false,
      width: Math.round((page.widthMm / 25.4) * 96),
      height: Math.round((page.heightMm / 25.4) * 96),
      windowWidth: Math.round((page.widthMm / 25.4) * 96),
      windowHeight: Math.round((page.heightMm / 25.4) * 96),
    });
  } finally {
    exportSheet.remove();
  }
}

function downloadDataUrl(dataUrl, fileName) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = fileName;
  link.click();
}

async function handlePngDownload() {
  const canvas = await renderSheetToCanvas();

  if (!canvas) {
    return;
  }

  downloadDataUrl(canvas.toDataURL("image/png", 1), "passport-photo-sheet.png");
}

async function handlePdfDownload() {
  const canvas = await renderSheetToCanvas();

  if (!canvas) {
    return;
  }

  if (!window.jspdf || !window.jspdf.jsPDF) {
    window.alert("PDF tools are still loading. Please try again in a moment.");
    return;
  }

  const page = getPageSettings();
  const pdf = new window.jspdf.jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [page.widthMm, page.heightMm],
    compress: false,
  });

  pdf.addImage(
    canvas.toDataURL("image/png", 1),
    "PNG",
    0,
    0,
    page.widthMm,
    page.heightMm,
    undefined,
    "FAST"
  );
  pdf.save("passport-photo-sheet.pdf");
}

function setupEventListeners() {
  imageInput.addEventListener("change", handleImageUpload);
  pageSizeSelect.addEventListener("change", () => {
    setSheetDimensions();
    updatePrintPageRule();
    renderSheet();
  });
  spacingRange.addEventListener("input", renderSheet);
  borderToggle.addEventListener("change", renderSheet);
  guidesToggle.addEventListener("change", renderSheet);

  printButtons.forEach((button) => {
    button.addEventListener("click", () => window.print());
  });

  pngButtons.forEach((button) => {
    button.addEventListener("click", handlePngDownload);
  });

  pdfButtons.forEach((button) => {
    button.addEventListener("click", handlePdfDownload);
  });
}

function initializeApp() {
  setSheetDimensions();
  updatePrintPageRule();
  updatePreview();
  renderSheet();
  setupEventListeners();
}

initializeApp();
