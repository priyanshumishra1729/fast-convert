import JSZip from "jszip";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

export interface SplitPDFResult {
  name: string;
  blob: Blob;
  size: number;
}

async function extractPDFsFromZip(
  response: Response,
): Promise<SplitPDFResult[]> {
  if (!response.ok) {
    let message = "Unable to split the PDF.";

    try {
      const errorData = await response.json();
      message = errorData.detail || message;
    } catch {
      // Keep the default message.
    }

    throw new Error(message);
  }

  const zipBlob = await response.blob();
  const zip = await JSZip.loadAsync(zipBlob);

  const pdfEntries = Object.values(zip.files)
    .filter((entry) => !entry.dir && entry.name.toLowerCase().endsWith(".pdf"))
    .sort((a, b) =>
      a.name.localeCompare(b.name, undefined, {
        numeric: true,
      }),
    );

  if (pdfEntries.length === 0) {
    throw new Error("The server returned an empty ZIP archive.");
  }

  const results: SplitPDFResult[] = [];

  for (const entry of pdfEntries) {
    const content = await entry.async("uint8array");

    if (
      content.length < 5 ||
      new TextDecoder().decode(content.slice(0, 5)) !== "%PDF-"
    ) {
      throw new Error(`Invalid PDF received: ${entry.name}`);
    }

    const pdfBuffer = new ArrayBuffer(content.byteLength);
    new Uint8Array(pdfBuffer).set(content);

    const blob = new Blob([pdfBuffer], {
      type: "application/pdf",
    });

    results.push({
      name: entry.name,
      blob,
      size: blob.size,
    });
  }

  return results;
}

export async function splitPDFByRanges(
  file: File,
  pageRanges: string,
  outputName: string,
): Promise<SplitPDFResult[]> {
  const formData = new FormData();

  formData.append("file", file);
  formData.append("page_ranges", pageRanges);
  formData.append("output_name", outputName);

  const response = await fetch(`${API_BASE_URL}/api/pdf/split/ranges`, {
    method: "POST",
    body: formData,
  });

  return extractPDFsFromZip(response);
}

export async function splitPDFEveryPage(
  file: File,
  outputName: string,
): Promise<SplitPDFResult[]> {
  const formData = new FormData();

  formData.append("file", file);
  formData.append("output_name", outputName);

  const response = await fetch(`${API_BASE_URL}/api/pdf/split/every-page`, {
    method: "POST",
    body: formData,
  });

  return extractPDFsFromZip(response);
}
