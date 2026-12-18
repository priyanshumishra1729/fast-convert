
import { useEffect, useRef, useState } from "react";
import {
  GlobalWorkerOptions,
  getDocument,
} from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import JSZip from "jszip";
import {
  FileText,
  UploadCloud,
  FolderOpen,
  CheckCircle2,
  Download,
  Eye,
  LoaderCircle,
  X,
  Scissors,
  Trash2,
  FileArchive,
} from "lucide-react";

import {
  splitPDFByRanges,
  splitPDFEveryPage,
  type SplitPDFResult,
} from "../services/splitPdfService";

import "./SplitPDFPage.css";

GlobalWorkerOptions.workerSrc = pdfWorker;

const MAX_FILE_SIZE = 25 * 1024 * 1024;

type SplitMode = "ranges" | "every-page";

interface PDFInfo {
  file: File;
  pageCount: number;
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function SplitPDFPage() {
  const [pdfInfo, setPdfInfo] = useState<PDFInfo | null>(null);
  const [mode, setMode] = useState<SplitMode>("ranges");
  const [pageRanges, setPageRanges] = useState("");
  const [outputName, setOutputName] = useState("split-document");

  const [isDragging, setIsDragging] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [processing, setProcessing] = useState(false);

  const [validationError, setValidationError] = useState("");
  const [processingError, setProcessingError] = useState("");

  const [results, setResults] = useState<SplitPDFResult[]>([]);
  const [previewResult, setPreviewResult] =
    useState<SplitPDFResult | null>(null);
  const [previewURL, setPreviewURL] = useState("");

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!previewResult) {
      setPreviewURL("");
      return;
    }

    const url = URL.createObjectURL(previewResult.blob);
    setPreviewURL(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [previewResult]);

  const invalidateResult = () => {
    setResults([]);
    setPreviewResult(null);
    setProcessingError("");
  };

  const loadPDF = async (file: File) => {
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
    setPdfInfo(null);
    invalidateResult();

    let loadingTask: ReturnType<typeof getDocument> | null = null;

    try {
      const header = await file.slice(0, 5).arrayBuffer();
      const signature = new TextDecoder().decode(header);

      if (signature !== "%PDF-") {
        throw new Error("Please select a valid PDF file.");
      }

      const data = new Uint8Array(await file.arrayBuffer());

      loadingTask = getDocument({ data });

      const pdf = await loadingTask.promise;
      const pageCount = pdf.numPages;

      pdf.cleanup();

      if (pageCount < 1) {
        throw new Error("The PDF does not contain any pages.");
      }

      setPdfInfo({ file, pageCount });
      setPageRanges(`1-${pageCount}`);

      const defaultName = file.name.replace(/\.pdf$/i, "");
      setOutputName(`${defaultName}-split`);
    } catch (error) {
      setPdfInfo(null);

      setValidationError(
        error instanceof Error
          ? error.message
          : "Unable to read the selected PDF."
      );

      if (loadingTask) {
        await loadingTask.destroy().catch(() => undefined);
      }
    } finally {
      setIsReading(false);
    }
  };

  const handleFileChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (file) {
      void loadPDF(file);
    }

    event.target.value = "";
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);

    const file = event.dataTransfer.files[0];

    if (file && !processing && !isReading) {
      void loadPDF(file);
    }
  };

  const validateRanges = (): boolean => {
    if (!pdfInfo) return false;

    if (!pageRanges.trim()) {
      setProcessingError("Enter at least one page range.");
      return false;
    }

    const parts = pageRanges.split(",");
    const usedPages = new Set<number>();

    for (const part of parts) {
      const match = part.trim().match(/^(\d+)\s*-\s*(\d+)$/);

      if (!match) {
        setProcessingError(
          "Invalid format. Use ranges such as 1-5, 6-10."
        );
        return false;
      }

      const start = Number(match[1]);
      const end = Number(match[2]);

      if (
        start < 1 ||
        end < 1 ||
        start > end ||
        end > pdfInfo.pageCount
      ) {
        setProcessingError(
          `Enter valid page ranges between 1 and ${pdfInfo.pageCount}.`
        );
        return false;
      }

      for (let page = start; page <= end; page++) {
        if (usedPages.has(page)) {
          setProcessingError("Page ranges must not overlap.");
          return false;
        }

        usedPages.add(page);
      }
    }

    return true;
  };

  const handleSplit = async () => {
    if (!pdfInfo || !outputName.trim() || processing) {
      return;
    }

    setProcessingError("");

    if (mode === "ranges" && !validateRanges()) {
      return;
    }

    setProcessing(true);
    setResults([]);
    setPreviewResult(null);

    try {
      const splitResults =
        mode === "ranges"
          ? await splitPDFByRanges(
              pdfInfo.file,
              pageRanges,
              outputName.trim()
            )
          : await splitPDFEveryPage(
              pdfInfo.file,
              outputName.trim()
            );

      setResults(splitResults);
    } catch (error) {
      setProcessingError(
        error instanceof Error
          ? error.message
          : "Something went wrong while splitting the PDF."
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleDownload = (result: SplitPDFResult) => {
    const url = URL.createObjectURL(result.blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = result.name;

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadAll = async () => {
    if (results.length === 0) return;

    try {
      const zip = new JSZip();

      results.forEach((result) => {
        zip.file(result.name, result.blob);
      });

      const zipBlob = await zip.generateAsync({
        type: "blob",
        compression: "DEFLATE",
        compressionOptions: { level: 5 },
      });

      const url = URL.createObjectURL(zipBlob);

      const link = document.createElement("a");
      link.href = url;
      link.download = `${outputName.trim()}.zip`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setProcessingError("Unable to create the ZIP archive.");
    }
  };

  const removePDF = () => {
    setPdfInfo(null);
    setPageRanges("");
    setOutputName("split-document");
    setValidationError("");
    invalidateResult();
  };

  return (
    <main className="split-page">
      <section className="split-heading">
        <div className="split-heading-icon">
          <Scissors size={27} />
        </div>

        <h1>Split PDF Files</h1>

        <p>
          Split a PDF into multiple documents using custom page
          ranges or extract every page separately.
        </p>
      </section>

      <section
        className={`split-workspace ${pdfInfo ? "has-pdf" : ""}`}
      >
        <div
          className={`split-upload-panel ${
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
              <LoaderCircle className="split-spin" size={54} />
              <h2>Reading your PDF...</h2>
              <p>Detecting the number of pages.</p>
            </>
          ) : (
            <>
              <UploadCloud size={62} strokeWidth={1.6} />

              <h2>
                {pdfInfo
                  ? "Choose another PDF"
                  : "Drag & drop your PDF here"}
              </h2>

              <span className="split-or-text">or</span>

              <button
                type="button"
                className="split-primary-button"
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

              <p className="split-file-limits">
                PDF only <span>|</span> Maximum file size: 25 MB
              </p>
            </>
          )}
        </div>

        {pdfInfo && (
          <aside className="split-settings-panel">
            <div className="split-panel-header">
              <h2>Split Settings</h2>

              <button
                type="button"
                className="split-remove-button"
                aria-label="Remove selected PDF"
                disabled={processing}
                onClick={removePDF}
              >
                <Trash2 size={18} />
              </button>
            </div>

            <div className="split-source-file">
              <FileText size={34} />

              <div className="split-source-details">
                <strong title={pdfInfo.file.name}>
                  {pdfInfo.file.name}
                </strong>

                <span>
                  {pdfInfo.pageCount} pages · {formatSize(pdfInfo.file.size)}
                </span>
              </div>

              <CheckCircle2 size={21} className="split-file-check" />
            </div>

            <div className="split-mode-section">
              <label>Choose splitting method</label>

              <div className="split-mode-options">
                <button
                  type="button"
                  className={`split-mode-card ${
                    mode === "ranges" ? "active" : ""
                  }`}
                  disabled={processing}
                  onClick={() => {
                    setMode("ranges");
                    invalidateResult();
                  }}
                >
                  <Scissors size={21} />
                  <strong>Custom ranges</strong>
                  <span>Choose which pages go into each PDF.</span>
                </button>

                <button
                  type="button"
                  className={`split-mode-card ${
                    mode === "every-page" ? "active" : ""
                  }`}
                  disabled={processing}
                  onClick={() => {
                    setMode("every-page");
                    invalidateResult();
                  }}
                >
                  <FileText size={21} />
                  <strong>Every page</strong>
                  <span>Create a separate PDF for each page.</span>
                </button>
              </div>
            </div>

            {mode === "ranges" && (
              <div className="split-range-section">
                <label htmlFor="split-page-ranges">Page ranges</label>

                <input
                  id="split-page-ranges"
                  type="text"
                  value={pageRanges}
                  disabled={processing}
                  onChange={(event) => {
                    setPageRanges(event.target.value);
                    invalidateResult();
                  }}
                  placeholder="Example: 1-5, 6-10, 11-15"
                />

                <p>
                  Separate ranges with commas. Page numbers are inclusive.
                </p>

                <span className="split-page-count">
                  Available pages: 1–{pdfInfo.pageCount}
                </span>
              </div>
            )}

            <div className="split-output-settings">
              <label htmlFor="split-output-name">Output filename</label>

              <div className="split-filename-input">
                <input
                  id="split-output-name"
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

                <span>-01.pdf</span>
              </div>
            </div>

            {processingError && (
              <div className="split-error" role="alert">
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

            {/* Show the action button only before successful splitting. */}
            {results.length === 0 && (
              <button
                type="button"
                className="split-action-button"
                disabled={!outputName.trim() || processing}
                onClick={handleSplit}
              >
                {processing ? (
                  <>
                    <LoaderCircle className="split-spin" size={20} />
                    Splitting PDF...
                  </>
                ) : (
                  <>
                    <Scissors size={19} />
                    Split PDF
                  </>
                )}
              </button>
            )}

            {processing && (
              <p className="split-processing-message" role="status">
                Please wait while we process your PDF.
              </p>
            )}

            {results.length > 0 && (
              <div className="split-results">
                <div className="split-success-heading">
                  <CheckCircle2 size={23} />

                  <div>
                    <strong>Your PDFs are ready!</strong>
                    <span>
                      {results.length} PDF files created successfully.
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  className="split-download-all"
                  onClick={() => void handleDownloadAll()}
                >
                  <FileArchive size={19} />
                  Download All as ZIP
                </button>

                <div className="split-result-list">
                  {results.map((result, index) => (
                    <div
                      className="split-result-item"
                      key={`${result.name}-${index}`}
                    >
                      <FileText size={28} />

                      <div className="split-result-details">
                        <strong title={result.name}>{result.name}</strong>
                        <span>{formatSize(result.size)}</span>
                      </div>

                      <button
                        type="button"
                        aria-label={`Preview ${result.name}`}
                        title="Preview PDF"
                        onClick={() => setPreviewResult(result)}
                      >
                        <Eye size={18} />
                      </button>

                      <button
                        type="button"
                        aria-label={`Download ${result.name}`}
                        title="Download PDF"
                        onClick={() => handleDownload(result)}
                      >
                        <Download size={18} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        )}
      </section>

      {validationError && (
        <div className="split-validation-error" role="alert">
          <span>{validationError}</span>

          <button
            type="button"
            onClick={() => setValidationError("")}
          >
            <X size={17} />
          </button>
        </div>
      )}

      {previewResult && previewURL && (
        <div
          className="split-preview-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setPreviewResult(null);
            }
          }}
        >
          <div
            className="split-preview-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Split PDF preview"
          >
            <div className="split-preview-header">
              <strong>{previewResult.name}</strong>

              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setPreviewResult(null)}
              >
                <X size={22} />
              </button>
            </div>

            <iframe
              src={previewURL}
              title={`${previewResult.name} preview`}
              className="split-preview-frame"
            />
          </div>
        </div>
      )}
    </main>
  );
}

export default SplitPDFPage;
