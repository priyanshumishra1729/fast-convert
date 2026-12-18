
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

export async function convertPNGToJPG(
  file: File,
  outputName: string,
  quality: number
): Promise<Blob> {
  const formData = new FormData();

  formData.append("file", file);
  formData.append("output_name", outputName);
  formData.append("quality", String(quality));

  const response = await fetch(
    `${API_BASE_URL}/api/image/png-to-jpg`,
    {
      method: "POST",
      body: formData,
    }
  );

  if (!response.ok) {
    let message = "Unable to convert PNG to JPG.";

    try {
      const errorData = await response.json();
      message = errorData.detail || message;
    } catch {
      // Keep default error message.
    }

    throw new Error(message);
  }

  const blob = await response.blob();

  if (blob.size === 0 || blob.type !== "image/jpeg") {
    throw new Error("The server returned an invalid JPG image.");
  }

  return blob;
}
