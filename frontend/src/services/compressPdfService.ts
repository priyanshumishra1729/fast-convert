
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

export type CompressionLevel = 1 | 6 | 9;

export interface CompressPDFResponse {
  blob: Blob;
  originalSize: number;
  compressedSize: number;
  savedPercentage: number;
}

export async function compressPDF(
  file: File,
  compressionLevel: CompressionLevel,
  outputName: string
): Promise<CompressPDFResponse> {
  const formData = new FormData();

  formData.append("file", file);
  formData.append("compression_level", String(compressionLevel));
  formData.append("output_name", outputName);

  const response = await fetch(`${API_BASE_URL}/api/pdf/compress`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    let message = "Unable to compress the PDF.";

    try {
      const errorData = await response.json();
      message = errorData.detail || message;
    } catch {
      // Keep the default error message.
    }

    throw new Error(message);
  }

  const blob = await response.blob();

  if (
    blob.size === 0 ||
    blob.type !== "application/pdf"
  ) {
    throw new Error("The server returned an invalid PDF file.");
  }

  return {
    blob,
    originalSize: Number(response.headers.get("X-Original-Size") || file.size),
    compressedSize: Number(response.headers.get("X-Compressed-Size") || blob.size),
    savedPercentage: Number(response.headers.get("X-Saved-Percentage") || 0),
  };
}
