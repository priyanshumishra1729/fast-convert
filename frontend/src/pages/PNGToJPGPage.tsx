
import { useEffect, useRef, useState } from "react";
import {
  Image as ImageIcon,
  UploadCloud,
  FolderOpen,
  CheckCircle2,
  Download,
  LoaderCircle,
  Trash2,
  X,
  ArrowRight,
} from "lucide-react";

import { convertPNGToJPG } from "../services/imageService";
import "./PNGToJPGPage.css";

const MAX_FILE_SIZE = 25 * 1024 * 1024;

function PNGToJPGPage() {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [outputName, setOutputName] = useState("converted-image");
  const [quality, setQuality] = useState(90);

  const [processing, setProcessing] = useState(false);
  const [processingError, setProcessingError] = useState("");
  const [validationError, setValidationError] = useState("");

  const [convertedBlob, setConvertedBlob] = useState<Blob | null>(null);
  const [convertedURL, setConvertedURL] = useState("");

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!convertedBlob) {
      setConvertedURL("");
      return;
    }

    const url = URL.createObjectURL(convertedBlob);
    setConvertedURL(url);

    return () => URL.revokeObjectURL(url);
  }, [convertedBlob]);

  const invalidateResult = () => {
    setConvertedBlob(null);
    setProcessingError("");
  };

  const formatSize = (bytes: number) => {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const selectPNG = async (selectedFile?: File) => {
    if (!selectedFile || processing) return;

    setValidationError("");

    if (selectedFile.size === 0) {
      setValidationError("The selected image is empty.");
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setValidationError("The image exceeds the 25 MB limit.");
      return;
    }

    if (!selectedFile.name.toLowerCase().endsWith(".png")) {
      setValidationError("Please select a PNG image.");
      return;
    }

    try {
      const header = await selectedFile.slice(0, 8).arrayBuffer();
      const signature = new Uint8Array(header);

      const isPNG =
        signature.length === 8 &&
        signature[0] === 0x89 &&
        signature[1] === 0x50 &&
        signature[2] === 0x4e &&
        signature[3] === 0x47 &&
        signature[4] === 0x0d &&
        signature[5] === 0x0a &&
        signature[6] === 0x1a &&
        signature[7] === 0x0a;

      if (!isPNG) {
        setValidationError("The selected file is not a valid PNG image.");
        return;
      }

      invalidateResult();
      setFile(selectedFile);

      const nameWithoutExtension = selectedFile.name.replace(/\.png$/i, "");
      setOutputName(nameWithoutExtension || "converted-image");
    } catch {
      setValidationError("Unable to read the selected image.");
    }
  };

  const removeFile = () => {
    if (processing) return;

    setFile(null);
    setOutputName("converted-image");
    setQuality(90);
    setValidationError("");
    invalidateResult();

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);

    if (!processing && event.dataTransfer.files.length > 0) {
      void selectPNG(event.dataTransfer.files[0]);
    }
  };

  const handleConvert = async () => {
    if (!file || !outputName.trim() || processing) return;

    setProcessing(true);
    setProcessingError("");
    setConvertedBlob(null);

    try {
      const result = await convertPNGToJPG(
        file,
        outputName.trim(),
        quality
      );

      setConvertedBlob(result);
    } catch (error) {
      setProcessingError(
        error instanceof Error
          ? error.message
          : "Something went wrong while converting the image."
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!convertedURL) return;

    const link = document.createElement("a");
    link.href = convertedURL;
    link.download = `${outputName.trim()}.jpg`;

    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <main className="png-jpg-page">
      <section className="png-jpg-heading">
        <h1>PNG to JPG</h1>
        <p>
          Convert your PNG images into high-quality JPG images.
        </p>
      </section>

      <section className="png-jpg-workspace">
        {!file ? (
          <div
            className={`png-jpg-upload ${isDragging ? "drag-active" : ""}`}
            onDragOver={(event) => {
              event.preventDefault();
              if (!processing) setIsDragging(true);
            }}
            onDragLeave={(event) => {
              if (
                !event.currentTarget.contains(
                  event.relatedTarget as Node
                )
              ) {
                setIsDragging(false);
              }
            }}
            onDrop={handleDrop}
          >
            <UploadCloud size={64} strokeWidth={1.6} />

            <h2>Drag & drop your PNG image here</h2>
            <span className="png-jpg-or">or</span>

            <button
              type="button"
              className="png-jpg-select-button"
              onClick={() => inputRef.current?.click()}
            >
              <FolderOpen size={20} />
              Select PNG Image
            </button>

            <input
              ref={inputRef}
              type="file"
              accept=".png,image/png"
              hidden
              onChange={(event) => {
                if (event.target.files?.[0]) {
                  void selectPNG(event.target.files[0]);
                }
                event.target.value = "";
              }}
            />

            <p className="png-jpg-limits">
              PNG only <span>|</span> Maximum file size: 25 MB
            </p>
          </div>
        ) : (
          <div className="png-jpg-panel">
            <div className="png-jpg-panel-header">
              <h2>Selected PNG Image</h2>

              <button
                type="button"
                className="png-jpg-remove-button"
                onClick={removeFile}
                disabled={processing}
              >
                <Trash2 size={18} />
                Remove
              </button>
            </div>

            <div className="png-jpg-file-card">
              <ImageIcon size={38} className="png-jpg-file-icon" />

              <div className="png-jpg-file-details">
                <strong title={file.name}>{file.name}</strong>
                <span>{formatSize(file.size)}</span>
              </div>

              <CheckCircle2
                size={22}
                className="png-jpg-file-check"
              />
            </div>

            <button
              type="button"
              className="png-jpg-change-file"
              disabled={processing}
              onClick={() => inputRef.current?.click()}
            >
              Choose a different image
            </button>

            <input
              ref={inputRef}
              type="file"
              accept=".png,image/png"
              hidden
              disabled={processing}
              onChange={(event) => {
                if (event.target.files?.[0]) {
                  void selectPNG(event.target.files[0]);
                }
                event.target.value = "";
              }}
            />

            <div className="png-jpg-output-settings">
              <label htmlFor="png-jpg-output-name">
                Output filename
              </label>

              <div className="png-jpg-filename-input">
                <input
                  id="png-jpg-output-name"
                  type="text"
                  value={outputName}
                  maxLength={100}
                  disabled={processing}
                  onChange={(event) => {
                    setOutputName(event.target.value);
                    invalidateResult();
                  }}
                  placeholder="Enter filename"
                />
                <span>.jpg</span>
              </div>
            </div>

            <div className="png-jpg-quality-settings">
              <div className="png-jpg-quality-header">
                <label htmlFor="png-jpg-quality">
                  JPG Quality
                </label>
                <strong>{quality}%</strong>
              </div>

              <input
                id="png-jpg-quality"
                type="range"
                min="1"
                max="100"
                step="1"
                value={quality}
                disabled={processing}
                onChange={(event) => {
                  setQuality(Number(event.target.value));
                  invalidateResult();
                }}
              />

              <div className="png-jpg-quality-labels">
                <span>Smaller file</span>
                <span>Better quality</span>
              </div>
            </div>

            {!convertedBlob && (
              <button
                type="button"
                className="png-jpg-convert-button"
                disabled={!outputName.trim() || processing}
                onClick={handleConvert}
              >
                {processing ? (
                  <>
                    <LoaderCircle className="png-jpg-spin" size={20} />
                    Converting Image...
                  </>
                ) : (
                  <>
                    Convert to JPG
                    <ArrowRight size={19} />
                  </>
                )}
              </button>
            )}

            {processing && (
              <p className="png-jpg-processing-message" role="status">
                Please wait while we convert your image.
              </p>
            )}

            {processingError && (
              <div className="png-jpg-error" role="alert">
                <span>{processingError}</span>
                <button
                  type="button"
                  aria-label="Dismiss error"
                  onClick={() => setProcessingError("")}
                >
                  <X size={17} />
                </button>
              </div>
            )}

            {convertedBlob && (
              <div className="png-jpg-success">
                <div className="png-jpg-success-heading">
                  <CheckCircle2 size={24} />
                  <div>
                    <strong>Your JPG image is ready!</strong>
                    <span>PNG successfully converted to JPG.</span>
                  </div>
                </div>

                <div className="png-jpg-result-file">
                  <ImageIcon size={34} />
                  <div>
                    <strong>{outputName.trim()}.jpg</strong>
                    <span>{formatSize(convertedBlob.size)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  className="png-jpg-download-button"
                  onClick={handleDownload}
                >
                  <Download size={19} />
                  Download JPG
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {validationError && (
        <div className="png-jpg-validation-error" role="alert">
          <span>{validationError}</span>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setValidationError("")}
          >
            <X size={17} />
          </button>
        </div>
      )}

      <p className="png-jpg-note">
        Note: Transparent PNG backgrounds are converted to white in JPG.
      </p>
    </main>
  );
}

export default PNGToJPGPage;
