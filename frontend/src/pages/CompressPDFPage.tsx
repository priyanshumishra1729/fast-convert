
import { useEffect, useRef, useState } from "react";
import {
  FileText,
  UploadCloud,
  FolderOpen,
  CheckCircle2,
  Download,
  Eye,
  LoaderCircle,
  X,
  Trash2,
  Minimize2,
} from "lucide-react";

import {
  compressPDF,
  type CompressionLevel,
  type CompressPDFResponse,
} from "../services/compressPdfService";

import "./CompressPDFPage.css";

const MAX_FILE_SIZE = 25 * 1024 * 1024;

interface SelectedPDF {
  file: File;
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function CompressPDFPage() {
  const [selectedPDF, setSelectedPDF] = useState<SelectedPDF | null>(null);
  const [compressionLevel, setCompressionLevel] =
    useState<CompressionLevel>(6);
  const [outputName, setOutputName] = useState("compressed-document");

  const [isDragging, setIsDragging] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [processing, setProcessing] = useState(false);

  const [validationError, setValidationError] = useState("");
  const [processingError, setProcessingError] = useState("");

  const [result, setResult] = useState<CompressPDFResponse | null>(null);
  const [previewURL, setPreviewURL] = useState("");
  const [showPreview, setShowPreview] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!result) {
      setPreviewURL("");
      return;
    }

    const url = URL.createObjectURL(result.blob);
    setPreviewURL(url);

    return () => URL.revokeObjectURL(url);
  }, [result]);

  const invalidateResult = () => {
    setResult(null);
    setShowPreview(false);
    setProcessingError("");
  };

  const loadPDF = (file: File) => {
    setValidationError("");

    if (file.size === 0) {
      setValidationError("The selected PDF is empty.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setValidationError("The PDF exceeds the 25 MB file size limit.");
      return;
    }

    setIsReading(true);
    setSelectedPDF(null);
    invalidateResult();

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setValidationError("Please select a PDF file.");
      setIsReading(false);
      return;
    }

    setSelectedPDF({ file });

    const defaultName = file.name.replace(/\.pdf$/i, "");
    setOutputName(`${defaultName}-compressed`);

    setIsReading(false);
  };

  const handleFileChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (file) {
      loadPDF(file);
    }

    event.target.value = "";
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);

    const file = event.dataTransfer.files[0];

    if (file && !processing && !isReading) {
      loadPDF(file);
    }
  };

  const handleCompress = async () => {
    if (!selectedPDF || !outputName.trim() || processing) {
      return;
    }

    setProcessingError("");
    setProcessing(true);
    setResult(null);

    try {
      const compressedResult = await compressPDF(
        selectedPDF.file,
        compressionLevel,
        outputName.trim()
      );

      setResult(compressedResult);
    } catch (error) {
      setProcessingError(
        error instanceof Error
          ? error.message
          : "Something went wrong while compressing the PDF."
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!result) return;

    const url = URL.createObjectURL(result.blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `${outputName.trim()}.pdf`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const removePDF = () => {
    setSelectedPDF(null);
    setOutputName("compressed-document");
    setValidationError("");
    invalidateResult();
  };

  const compressionOptions = [
    {
      level: 1 as CompressionLevel,
      title: "Low",
      description: "Prioritize preserving quality.",
    },
    {
      level: 6 as CompressionLevel,
      title: "Medium",
      description: "Balanced compression.",
    },
    {
      level: 9 as CompressionLevel,
      title: "High",
      description: "Stronger content compression.",
    },
  ];

  return (
    <main className="compress-page">
      <section className="compress-heading">
        <div className="compress-heading-icon">
          <Minimize2 size={27} />
        </div>

        <h1>Compress PDF</h1>

        <p>
          Reduce your PDF file size while preserving its content and readability.
        </p>
      </section>

      <section
        className={`compress-workspace ${selectedPDF ? "has-pdf" : ""}`}
      >
        <div
          className={`compress-upload-panel ${
            isDragging ? "drag-active" : ""
          }`}
          onDragOver={(event) => {
            event.preventDefault();
            if (!processing && !isReading) setIsDragging(true);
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
          {isReading ? (
            <>
              <LoaderCircle className="compress-spin" size={54} />
              <h2>Reading your PDF...</h2>
            </>
          ) : (
            <>
              <UploadCloud size={62} strokeWidth={1.6} />

              <h2>
                {selectedPDF
                  ? "Choose another PDF"
                  : "Drag & drop your PDF here"}
              </h2>

              <span className="compress-or-text">or</span>

              <button
                type="button"
                className="compress-primary-button"
                disabled={processing || isReading}
                onClick={() => inputRef.current?.click()}
              >
                <FolderOpen size={20} />
                Select PDF File
              </button>

              <input
                ref={inputRef}
                type="file"
                accept=".pdf,application/pdf"
                hidden
                disabled={processing || isReading}
                onChange={handleFileChange}
              />

              <p className="compress-file-limits">
                PDF only <span>|</span> Maximum file size: 25 MB
              </p>
            </>
          )}
        </div>

        {selectedPDF && (
          <aside className="compress-settings-panel">
            <div className="compress-panel-header">
              <h2>Compression Settings</h2>

              <button
                type="button"
                className="compress-remove-button"
                aria-label="Remove selected PDF"
                disabled={processing}
                onClick={removePDF}
              >
                <Trash2 size={18} />
              </button>
            </div>

            <div className="compress-source-file">
              <FileText size={34} />

              <div className="compress-source-details">
                <strong title={selectedPDF.file.name}>
                  {selectedPDF.file.name}
                </strong>

                <span>{formatSize(selectedPDF.file.size)}</span>
              </div>

              <CheckCircle2 size={21} className="compress-file-check" />
            </div>

            <div className="compress-level-section">
              <label>Choose compression level</label>

              <div className="compress-level-options">
                {compressionOptions.map((option) => (
                  <button
                    key={option.level}
                    type="button"
                    className={`compress-level-card ${
                      compressionLevel === option.level ? "active" : ""
                    }`}
                    disabled={processing}
                    onClick={() => {
                      setCompressionLevel(option.level);
                      invalidateResult();
                    }}
                  >
                    <strong>{option.title}</strong>
                    <span>{option.description}</span>
                    {option.level === 6 && (
                      <small>Recommended</small>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="compress-output-settings">
              <label htmlFor="compress-output-name">Output filename</label>

              <div className="compress-filename-input">
                <input
                  id="compress-output-name"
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

                <span>.pdf</span>
              </div>
            </div>

            {processingError && (
              <div className="compress-error" role="alert">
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

            {!result && (
              <button
                type="button"
                className="compress-action-button"
                disabled={!outputName.trim() || processing}
                onClick={handleCompress}
              >
                {processing ? (
                  <>
                    <LoaderCircle className="compress-spin" size={20} />
                    Compressing PDF...
                  </>
                ) : (
                  <>
                    <Minimize2 size={19} />
                    Compress PDF
                  </>
                )}
              </button>
            )}

            {processing && (
              <p className="compress-processing-message" role="status">
                Please wait while we optimize your PDF.
              </p>
            )}

            {result && (
              <div className="compress-results">
                <div className="compress-success-heading">
                  <CheckCircle2 size={23} />

                  <div>
                    <strong>Your PDF is ready!</strong>
                    <span>
                      {result.savedPercentage > 0
                        ? `${result.savedPercentage}% smaller than the original.`
                        : "The optimized PDF is ready. No size reduction was achieved."}
                    </span>
                  </div>
                </div>

                <div className="compress-size-comparison">
                  <div>
                    <span>Original size</span>
                    <strong>{formatSize(result.originalSize)}</strong>
                  </div>

                  <div>
                    <span>Compressed size</span>
                    <strong>{formatSize(result.compressedSize)}</strong>
                  </div>

                  <div>
                    <span>Space saved</span>
                    <strong>
                      {formatSize(
                        Math.max(
                          0,
                          result.originalSize - result.compressedSize
                        )
                      )}
                    </strong>
                  </div>
                </div>

                <div className="compress-savings">
                  <strong>{result.savedPercentage}%</strong>
                  <span>File size reduction</span>
                </div>

                <div className="compress-result-actions">
                  <button
                    type="button"
                    className="compress-preview-button"
                    onClick={() => setShowPreview(true)}
                  >
                    <Eye size={19} />
                    Preview PDF
                  </button>

                  <button
                    type="button"
                    className="compress-download-button"
                    onClick={handleDownload}
                  >
                    <Download size={19} />
                    Download PDF
                  </button>
                </div>
              </div>
            )}
          </aside>
        )}
      </section>

      {validationError && (
        <div className="compress-validation-error" role="alert">
          <span>{validationError}</span>

          <button
            type="button"
            onClick={() => setValidationError("")}
          >
            <X size={17} />
          </button>
        </div>
      )}

      {showPreview && previewURL && result && (
        <div
          className="compress-preview-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowPreview(false);
            }
          }}
        >
          <div
            className="compress-preview-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Compressed PDF preview"
          >
            <div className="compress-preview-header">
              <strong>{outputName}.pdf</strong>

              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setShowPreview(false)}
              >
                <X size={22} />
              </button>
            </div>

            <iframe
              src={previewURL}
              title="Compressed PDF preview"
              className="compress-preview-frame"
            />
          </div>
        </div>
      )}
    </main>
  );
}

export default CompressPDFPage;
