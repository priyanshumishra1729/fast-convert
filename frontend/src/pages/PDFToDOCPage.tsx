
import { useEffect, useRef, useState } from "react";
import {
  FileText,
  UploadCloud,
  FolderOpen,
  CheckCircle2,
  Download,
  LoaderCircle,
  Trash2,
  X,
  ArrowRight,
} from "lucide-react";

import { convertPDFToDOCX } from "../services/pdfService";
import "./PDFToDOCPage.css";

const MAX_FILE_SIZE = 25 * 1024 * 1024;

function PDFToDOCPage() {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [outputName, setOutputName] = useState("converted-document");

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

  const selectPDF = async (selectedFile?: File) => {
    if (!selectedFile || processing) return;

    setValidationError("");

    if (selectedFile.size === 0) {
      setValidationError("The selected file is empty.");
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setValidationError("The PDF file exceeds the 25 MB limit.");
      return;
    }

    if (!selectedFile.name.toLowerCase().endsWith(".pdf")) {
      setValidationError("Please select a PDF file.");
      return;
    }

    try {
      const header = await selectedFile.slice(0, 5).arrayBuffer();
      const signature = new TextDecoder().decode(header);

      if (signature !== "%PDF-") {
        setValidationError("The selected file is not a valid PDF.");
        return;
      }

      invalidateResult();
      setFile(selectedFile);

      const nameWithoutExtension = selectedFile.name.replace(/\.pdf$/i, "");
      setOutputName(nameWithoutExtension || "converted-document");
    } catch {
      setValidationError("Unable to read the selected file.");
    }
  };

  const removeFile = () => {
    if (processing) return;

    setFile(null);
    setOutputName("converted-document");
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
      void selectPDF(event.dataTransfer.files[0]);
    }
  };

  const handleConvert = async () => {
    if (!file || !outputName.trim() || processing) return;

    setProcessing(true);
    setProcessingError("");
    setConvertedBlob(null);

    try {
      const result = await convertPDFToDOCX(
        file,
        outputName.trim()
      );

      setConvertedBlob(result);
    } catch (error) {
      setProcessingError(
        error instanceof Error
          ? error.message
          : "Something went wrong while converting the PDF."
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!convertedURL) return;

    const link = document.createElement("a");
    link.href = convertedURL;
    link.download = `${outputName.trim()}.docx`;

    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <main className="pdf-doc-page">
      <section className="pdf-doc-heading">
        <h1>PDF to DOC</h1>
        <p>
          Convert your PDF documents into editable Word files.
        </p>
      </section>

      <section className={`pdf-doc-workspace ${file ? "has-file" : ""}`}>
        {!file ? (
          <div
            className={`pdf-doc-upload ${isDragging ? "drag-active" : ""}`}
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

            <h2>Drag & drop your PDF file here</h2>
            <span className="pdf-doc-or">or</span>

            <button
              type="button"
              className="pdf-doc-select-button"
              onClick={() => inputRef.current?.click()}
              disabled={processing}
            >
              <FolderOpen size={20} />
              Select PDF File
            </button>

            <input
              ref={inputRef}
              type="file"
              accept=".pdf,application/pdf"
              hidden
              onChange={(event) => {
                if (event.target.files?.[0]) {
                  void selectPDF(event.target.files[0]);
                }
                event.target.value = "";
              }}
            />

            <p className="pdf-doc-limits">
              PDF only <span>|</span> Maximum file size: 25 MB
            </p>
          </div>
        ) : (
          <div className="pdf-doc-panel">
            <div className="pdf-doc-panel-header">
              <h2>Selected PDF File</h2>

              <button
                type="button"
                className="pdf-doc-remove-button"
                onClick={removeFile}
                disabled={processing}
                aria-label="Remove selected PDF"
              >
                <Trash2 size={18} />
                Remove
              </button>
            </div>

            <div className="pdf-doc-file-card">
              <FileText size={38} className="pdf-doc-file-icon" />

              <div className="pdf-doc-file-details">
                <strong title={file.name}>{file.name}</strong>
                <span>{formatSize(file.size)}</span>
              </div>

              <CheckCircle2
                size={22}
                className="pdf-doc-file-check"
              />
            </div>

            <button
              type="button"
              className="pdf-doc-change-file"
              disabled={processing}
              onClick={() => inputRef.current?.click()}
            >
              Choose a different PDF
            </button>

            <input
              ref={inputRef}
              type="file"
              accept=".pdf,application/pdf"
              hidden
              disabled={processing}
              onChange={(event) => {
                if (event.target.files?.[0]) {
                  void selectPDF(event.target.files[0]);
                }
                event.target.value = "";
              }}
            />

            <div className="pdf-doc-output-settings">
              <label htmlFor="pdf-doc-output-name">
                Output filename
              </label>

              <div className="pdf-doc-filename-input">
                <input
                  id="pdf-doc-output-name"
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
                <span>.docx</span>
              </div>
            </div>

            {!convertedBlob && (
              <button
                type="button"
                className="pdf-doc-convert-button"
                disabled={!outputName.trim() || processing}
                onClick={handleConvert}
              >
                {processing ? (
                  <>
                    <LoaderCircle className="pdf-doc-spin" size={20} />
                    Converting PDF...
                  </>
                ) : (
                  <>
                    Convert to DOC
                    <ArrowRight size={19} />
                  </>
                )}
              </button>
            )}

            {processing && (
              <p className="pdf-doc-processing-message" role="status">
                Please wait while we convert your PDF into a Word document.
              </p>
            )}

            {processingError && (
              <div className="pdf-doc-error" role="alert">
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
              <div className="pdf-doc-success">
                <div className="pdf-doc-success-heading">
                  <CheckCircle2 size={24} />
                  <div>
                    <strong>Your Word document is ready!</strong>
                    <span>PDF successfully converted to DOCX.</span>
                  </div>
                </div>

                <div className="pdf-doc-result-file">
                  <FileText size={34} />
                  <div>
                    <strong>{outputName.trim()}.docx</strong>
                    <span>{formatSize(convertedBlob.size)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  className="pdf-doc-download-button"
                  onClick={handleDownload}
                >
                  <Download size={19} />
                  Download DOCX
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {validationError && (
        <div className="pdf-doc-validation-error" role="alert">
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

      <p className="pdf-doc-note">
        Note: Complex layouts and scanned PDFs may not convert perfectly.
        OCR is not currently supported.
      </p>
    </main>
  );
}

export default PDFToDOCPage;
