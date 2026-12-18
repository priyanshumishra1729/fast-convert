
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

/**
 * Merge multiple PDF files in the order selected by the user.
 */
export async function mergePDFs(
  files: File[],
  outputName: string
): Promise<Blob> {
  const formData = new FormData();

  files.forEach((file) => {
    formData.append("files", file);
  });

  formData.append("output_name", outputName);

  const response = await fetch(
    `${API_BASE_URL}/api/pdf/merge`,
    {
      method: "POST",
      body: formData,
    }
  );

  if (!response.ok) {
    let message = "Unable to merge PDF files.";

    try {
      const errorData = await response.json();
      message = errorData.detail || message;
    } catch {
      // Keep the default error message.
    }

    throw new Error(message);
  }

  const blob = await response.blob();

  if (blob.size === 0 || blob.type !== "application/pdf") {
    throw new Error("The server returned an invalid PDF file.");
  }

  return blob;
}

/**
 * Convert a PDF file into an editable Word DOCX document.
 */
export async function convertPDFToDOCX(
  file: File,
  outputName: string
): Promise<Blob> {
  const formData = new FormData();

  formData.append("file", file);
  formData.append("output_name", outputName);

  const response = await fetch(
    `${API_BASE_URL}/api/pdf/to-docx`,
    {
      method: "POST",
      body: formData,
    }
  );

  if (!response.ok) {
    let message = "Unable to convert PDF to Word.";

    try {
      const errorData = await response.json();
      message = errorData.detail || message;
    } catch {
      // Keep the default error message.
    }

    throw new Error(message);
  }

  const blob = await response.blob();

  const expectedMimeType =
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  if (blob.size === 0) {
    throw new Error("The server returned an empty Word document.");
  }

  if (
    blob.type !== expectedMimeType &&
    blob.type !== "application/octet-stream"
  ) {
    throw new Error("The server returned an invalid Word document.");
  }

  return blob;
}
