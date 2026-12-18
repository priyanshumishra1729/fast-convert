
import { useEffect, useRef, useState } from "react";
import {
  FileText,
  UploadCloud,
  FolderOpen,
  Plus,
  Trash2,
  GripVertical,
  ArrowRight,
  CheckCircle2,
  Download,
  Eye,
  LoaderCircle,
  X,
} from "lucide-react";

import { mergePDFs } from "../services/pdfService";

interface PDFFile {
  id: string;
  file: File;
}

const MAX_FILE_SIZE = 25 * 1024 * 1024;
const MAX_FILES = 10;

function MergePDFPage() {
  const [files, setFiles] = useState<PDFFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [outputName, setOutputName] = useState("merge-doc");

  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [processing, setProcessing] = useState(false);
  const [processingError, setProcessingError] = useState("");

  const [mergedBlob, setMergedBlob] = useState<Blob | null>(null);
  const [mergedURL, setMergedURL] = useState("");
  const [showPreview, setShowPreview] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const draggedIndex = useRef<number | null>(null);

  // Manage merged PDF object URL.
  useEffect(() => {
    if (!mergedBlob) {
      setMergedURL("");
      return;
    }

    const url = URL.createObjectURL(mergedBlob);
    setMergedURL(url);

    return () => URL.revokeObjectURL(url);
  }, [mergedBlob]);

  // Invalidate previous result when inputs change.
  const invalidateResult = () => {
    setMergedBlob(null);
    setShowPreview(false);
    setProcessingError("");
  };

  // Validate and add files.
  const addFiles = async (selectedFiles: FileList | File[]) => {
    if (processing) return;

    const incomingFiles = Array.from(selectedFiles);
    const validFiles: File[] = [];
    const errors: string[] = [];

    for (const file of incomingFiles) {
      if (file.size === 0) {
        errors.push(`${file.name}: File is empty.`);
        continue;
      }

      if (file.size > MAX_FILE_SIZE) {
        errors.push(`${file.name}: File exceeds the 25 MB limit.`);
        continue;
      }

      try {
        const header = await file.slice(0, 5).arrayBuffer();
        const signature = new TextDecoder().decode(header);

        if (signature !== "%PDF-") {
          errors.push(`${file.name}: Invalid PDF file.`);
          continue;
        }

        validFiles.push(file);
      } catch {
        errors.push(`${file.name}: Unable to read file.`);
      }
    }

    const availableSlots = Math.max(0, MAX_FILES - files.length);
    const acceptedFiles = validFiles.slice(0, availableSlots);

    validFiles.slice(availableSlots).forEach((file) => {
      errors.push(`${file.name}: Maximum ${MAX_FILES} PDF files allowed.`);
    });

    if (acceptedFiles.length > 0) {
      invalidateResult();

      setFiles((previous) => [
        ...previous,
        ...acceptedFiles.map((file) => ({
          id: crypto.randomUUID(),
          file,
        })),
      ]);
    }

    setValidationErrors(errors);
  };

  // Remove a file.
  const removeFile = (id: string) => {
    if (processing) return;

    invalidateResult();

    setFiles((previous) =>
      previous.filter((item) => item.id !== id)
    );
  };

  // Reorder files.
  const reorderFiles = (targetIndex: number) => {
    const sourceIndex = draggedIndex.current;

    if (
      processing ||
      sourceIndex === null ||
      sourceIndex === targetIndex
    ) {
      return;
    }

    invalidateResult();

    setFiles((previous) => {
      const updated = [...previous];
      const [movedFile] = updated.splice(sourceIndex, 1);

      updated.splice(targetIndex, 0, movedFile);

      return updated;
    });

    draggedIndex.current = null;
  };

  // Format file size.
  const formatSize = (bytes: number) => {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  // Handle file dropping.
  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);

    if (!processing && event.dataTransfer.files.length > 0) {
      void addFiles(event.dataTransfer.files);
    }
  };

  // Merge PDFs through FastAPI.
  const handleMerge = async () => {
    if (files.length < 2 || !outputName.trim() || processing) {
      return;
    }

    setProcessing(true);
    setProcessingError("");
    setMergedBlob(null);
    setShowPreview(false);

    try {
      const orderedFiles = files.map((item) => item.file);

      const result = await mergePDFs(
        orderedFiles,
        outputName.trim()
      );

      setMergedBlob(result);
    } catch (error) {
      setProcessingError(
        error instanceof Error
          ? error.message
          : "Something went wrong while merging PDFs."
      );
    } finally {
      setProcessing(false);
    }
  };

  // Download merged PDF.
  const handleDownload = () => {
    if (!mergedURL) return;

    const link = document.createElement("a");
    link.href = mergedURL;
    link.download = `${outputName.trim()}.pdf`;

    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <main className="merge-page">

      {/* Page Heading */}
      <section className="merge-heading">
        <h1>Merge PDF Files</h1>
        <p>
          Combine multiple PDF files into one PDF in the order you want.
        </p>
      </section>

      {/* Main Workspace */}
      <section
        className={`workspace ${files.length > 0 ? "has-files" : ""}`}
      >

        {/* Upload Panel */}
        <div
          className={`upload-panel ${isDragging ? "drag-active" : ""}`}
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

          <h2>Drag & drop your PDF files here</h2>

          <span className="or-text">or</span>

          <button
            type="button"
            className="primary-button"
            disabled={processing}
            onClick={() => inputRef.current?.click()}
          >
            <FolderOpen size={21} />
            Select PDF Files
          </button>

          <input
            ref={inputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            hidden
            disabled={processing}
            onChange={(event) => {
              if (event.target.files) {
                void addFiles(event.target.files);
              }
              event.target.value = "";
            }}
          />

          <p className="file-limits">
            PDF only <span>|</span>
            Up to 25 MB per file <span>|</span>
            Max 10 files
          </p>
        </div>

        {/* Right Panel */}
        {files.length > 0 && (
          <aside className="preview-panel">

            <div className="preview-header">
              <h2>Selected PDF Files</h2>
              <span>{files.length}/{MAX_FILES}</span>
            </div>

            <p className="preview-hint">
              Drag files to change their merging order.
            </p>

            {/* Selected File List */}
            <div className="file-list">
              {files.map((item, index) => (
                <div
                  key={item.id}
                  className="file-card"
                  draggable={!processing}
                  onDragStart={(event) => {
                    if (processing) return;

                    draggedIndex.current = index;
                    event.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    reorderFiles(index);
                  }}
                  onDragEnd={() => {
                    draggedIndex.current = null;
                  }}
                >
                  <GripVertical
                    className="drag-handle"
                    size={20}
                  />

                  <FileText className="pdf-icon" size={34} />

                  <div className="file-details">
                    <strong>{item.file.name}</strong>
                    <span>{formatSize(item.file.size)}</span>
                  </div>

                  <span className="file-order">{index + 1}</span>

                  <button
                    type="button"
                    className="icon-button"
                    disabled={processing}
                    aria-label={`Remove ${item.file.name}`}
                    onClick={() => removeFile(item.id)}
                  >
                    <Trash2 size={19} />
                  </button>
                </div>
              ))}
            </div>

            {/* Add More Files */}
            {files.length < MAX_FILES && (
              <button
                type="button"
                className="add-files-button"
                disabled={processing}
                onClick={() => inputRef.current?.click()}
              >
                <Plus size={18} />
                Add more PDFs
              </button>
            )}

            {/* Output Filename */}
            <div className="output-settings">
              <label htmlFor="output-name">Output filename</label>

              <div className="filename-input">
                <input
                  id="output-name"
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

            {/* Merge Button */}
            <button
              type="button"
              className="merge-button"
              disabled={
                files.length < 2 ||
                !outputName.trim() ||
                processing
              }
              onClick={handleMerge}
            >
              {processing ? (
                <>
                  <LoaderCircle className="spin-icon" size={20} />
                  Merging PDFs...
                </>
              ) : mergedBlob ? (
                <>
                  Merge Again
                  <ArrowRight size={19} />
                </>
              ) : (
                <>
                  Merge PDF
                  <ArrowRight size={19} />
                </>
              )}
            </button>

            {processing && (
              <p className="processing-message" role="status">
                Please wait while we merge your documents.
              </p>
            )}

            {/* Processing Error */}
            {processingError && (
              <div className="processing-error" role="alert">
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

            {/* Success Result: INSIDE RIGHT PANEL */}
            {mergedBlob && mergedURL && (
              <div className="inline-merge-result">

                <div className="inline-result-heading">
                  <CheckCircle2 size={23} />
                  <div>
                    <strong>Your merged PDF is ready!</strong>
                    <span>Successfully merged.</span>
                  </div>
                </div>

                <div className="inline-result-file">
                  <FileText size={32} />
                  <div>
                    <strong>{outputName.trim()}.pdf</strong>
                    <span>{formatSize(mergedBlob.size)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  className="inline-preview-button"
                  onClick={() => setShowPreview(true)}
                >
                  <Eye size={18} />
                  Preview PDF
                </button>

                <button
                  type="button"
                  className="inline-download-button"
                  onClick={handleDownload}
                >
                  <Download size={18} />
                  Download PDF
                </button>

              </div>
            )}

          </aside>
        )}
      </section>

      {/* Validation Errors */}
      {validationErrors.length > 0 && (
        <div className="validation-errors" role="alert">
          <strong>Some files could not be added:</strong>

          <ul>
            {validationErrors.map((error, index) => (
              <li key={index}>{error}</li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => setValidationErrors([])}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* PDF Preview Modal */}
      {showPreview && mergedURL && (
        <div
          className="pdf-preview-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowPreview(false);
            }
          }}
        >
          <div
            className="pdf-preview-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Merged PDF preview"
          >
            <div className="pdf-preview-header">
              <strong>{outputName.trim()}.pdf</strong>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setShowPreview(false)}
              >
                <X size={22} />
              </button>
            </div>

            <iframe
              src={mergedURL}
              title="Merged PDF preview"
              className="pdf-preview-frame"
            />
          </div>
        </div>
      )}

    </main>
  );
}

export default MergePDFPage;
