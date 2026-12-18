# from docx.shared import Pt
import tempfile
from pathlib import Path

from pdf2docx import Converter
from io import BytesIO
# import fitz
from docx import Document
from pypdf import PdfReader, PdfWriter
from pypdf.errors import PdfReadError


class PDFMergeError(Exception):
    """Raised when PDF merging fails."""


class PDFSplitError(Exception):
    """Raised when PDF splitting fails."""


class PDFCompressError(Exception):
    """Raised when PDF compression fails."""


class PDFToDOCXError(Exception):
    """Raised when PDF to DOCX conversion fails."""


def merge_pdf_files(pdf_files: list[bytes]) -> bytes:
    """Merge multiple PDF files in the order received."""

    if len(pdf_files) < 2:
        raise PDFMergeError("At least two PDF files are required.")

    writer = PdfWriter()

    try:
        for pdf_data in pdf_files:
            reader = PdfReader(BytesIO(pdf_data), strict=True)

            if reader.is_encrypted:
                raise PDFMergeError(
                    "Password-protected PDFs are not supported yet."
                )

            if len(reader.pages) == 0:
                raise PDFMergeError(
                    "One of the PDF files contains no pages."
                )

            writer.append(reader)

        output_stream = BytesIO()
        writer.write(output_stream)

        return output_stream.getvalue()

    except PDFMergeError:
        raise

    except (PdfReadError, ValueError, OSError) as error:
        raise PDFMergeError(
            "Unable to process one or more PDF files."
        ) from error

    finally:
        writer.close()


def split_pdf_by_ranges(
    pdf_data: bytes,
    page_ranges: list[tuple[int, int]]
) -> list[bytes]:
    """Split a PDF into multiple PDFs using inclusive, 1-indexed ranges."""

    if not page_ranges:
        raise PDFSplitError("At least one page range is required.")

    try:
        reader = PdfReader(BytesIO(pdf_data), strict=True)

        if reader.is_encrypted:
            raise PDFSplitError(
                "Password-protected PDFs are not supported yet."
            )

        total_pages = len(reader.pages)

        if total_pages == 0:
            raise PDFSplitError("The PDF contains no pages.")

        results = []
        used_pages = set()

        for start_page, end_page in page_ranges:
            if start_page < 1 or end_page < 1:
                raise PDFSplitError("Page numbers must start from 1.")

            if start_page > end_page:
                raise PDFSplitError(
                    "Invalid page range: start page exceeds end page."
                )

            if end_page > total_pages:
                raise PDFSplitError(
                    f"Page {end_page} exceeds the total page count "
                    f"of {total_pages}."
                )

            current_pages = set(range(start_page, end_page + 1))

            if used_pages.intersection(current_pages):
                raise PDFSplitError("Page ranges must not overlap.")

            used_pages.update(current_pages)

            writer = PdfWriter()

            try:
                for page_number in range(start_page - 1, end_page):
                    writer.add_page(reader.pages[page_number])

                output_stream = BytesIO()
                writer.write(output_stream)
                results.append(output_stream.getvalue())

            finally:
                writer.close()

        return results

    except PDFSplitError:
        raise

    except (PdfReadError, ValueError, OSError) as error:
        raise PDFSplitError("Unable to split the PDF file.") from error


def split_pdf_every_page(pdf_data: bytes) -> list[bytes]:
    """Extract every page of a PDF into a separate PDF."""

    try:
        reader = PdfReader(BytesIO(pdf_data), strict=True)

        if reader.is_encrypted:
            raise PDFSplitError(
                "Password-protected PDFs are not supported yet."
            )

        total_pages = len(reader.pages)

        if total_pages == 0:
            raise PDFSplitError("The PDF contains no pages.")

        results = []

        for page_number in range(total_pages):
            writer = PdfWriter()

            try:
                writer.add_page(reader.pages[page_number])

                output_stream = BytesIO()
                writer.write(output_stream)
                results.append(output_stream.getvalue())

            finally:
                writer.close()

        return results

    except PDFSplitError:
        raise

    except (PdfReadError, ValueError, OSError) as error:
        raise PDFSplitError("Unable to split the PDF file.") from error


def compress_pdf_file(
    pdf_data: bytes,
    compression_level: int = 6,
) -> bytes:
    """Optimize PDF content streams without returning a larger file."""

    if compression_level not in (1, 6, 9):
        raise PDFCompressError(
            "Invalid compression level. Choose 1, 6, or 9."
        )

    if not pdf_data:
        raise PDFCompressError("The PDF file is empty.")

    writer = PdfWriter()

    try:
        reader = PdfReader(BytesIO(pdf_data), strict=True)

        if reader.is_encrypted:
            raise PDFCompressError(
                "Password-protected PDFs are not supported yet."
            )

        if len(reader.pages) == 0:
            raise PDFCompressError("The PDF contains no pages.")

        for page in reader.pages:
            writer.add_page(page)

        for page in writer.pages:
            page.compress_content_streams(level=compression_level)

        output_stream = BytesIO()
        writer.write(output_stream)

        optimized_pdf = output_stream.getvalue()

        if len(optimized_pdf) >= len(pdf_data):
            return pdf_data

        return optimized_pdf

    except PDFCompressError:
        raise

    except (PdfReadError, ValueError, OSError, TypeError) as error:
        raise PDFCompressError(
            "Unable to compress the PDF file."
        ) from error

    finally:
        writer.close()



def convert_pdf_to_docx(pdf_data: bytes) -> bytes:
    """
    Convert PDF to DOCX using pdf2docx layout reconstruction.

    Attempts to preserve paragraphs, formatting, columns,
    tables, and page layout.
    """

    if not pdf_data:
        raise PDFToDOCXError("The PDF file is empty.")

    converter = None

    try:
        with tempfile.TemporaryDirectory() as temp_dir:
            temp_path = Path(temp_dir)

            input_pdf = temp_path / "input.pdf"
            output_docx = temp_path / "converted-document.docx"

            # Save uploaded PDF temporarily.
            input_pdf.write_bytes(pdf_data)

            # Convert PDF into DOCX.
            converter = Converter(str(input_pdf))

            converter.convert(
                str(output_docx),
                multi_processing=False,
            )

            converter.close()
            converter = None

            if not output_docx.exists():
                raise PDFToDOCXError(
                    "The conversion did not generate a Word document."
                )

            docx_data = output_docx.read_bytes()

            if not docx_data:
                raise PDFToDOCXError(
                    "The generated Word document is empty."
                )

            return docx_data

    except PDFToDOCXError:
        raise

    except Exception as error:
        raise PDFToDOCXError(
            "Unable to convert this PDF into a Word document. "
            "Please try another PDF file."
        ) from error

    finally:
        if converter is not None:
            converter.close()
