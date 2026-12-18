
from io import BytesIO
from pathlib import Path
from urllib.parse import quote
from zipfile import ZIP_DEFLATED, ZipFile

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse

from app.services.pdf_service import (
    PDFMergeError,
    PDFSplitError,
    PDFCompressError,
    PDFToDOCXError,
    merge_pdf_files,
    split_pdf_by_ranges,
    split_pdf_every_page,
    compress_pdf_file,
    convert_pdf_to_docx,
)

router = APIRouter(prefix="/api/pdf", tags=["PDF Tools"])

MAX_FILE_SIZE = 25 * 1024 * 1024
MAX_FILES = 10


def validate_output_name(name: str) -> str:
    """Sanitize a PDF output filename."""

    name = name.strip()

    if not name:
        raise HTTPException(
            status_code=400,
            detail="Output filename cannot be empty.",
        )

    if len(name) > 100:
        raise HTTPException(
            status_code=400,
            detail="Output filename is too long.",
        )

    if Path(name).name != name or name in {".", ".."}:
        raise HTTPException(
            status_code=400,
            detail="Invalid output filename.",
        )

    if "/" in name or "\\" in name:
        raise HTTPException(
            status_code=400,
            detail="Invalid output filename.",
        )

    if name.lower().endswith(".pdf"):
        name = name[:-4]

    if not name or name in {".", ".."}:
        raise HTTPException(
            status_code=400,
            detail="Invalid output filename.",
        )

    return f"{name}.pdf"


def validate_docx_output_name(name: str) -> str:
    """Sanitize a DOCX output filename."""

    name = name.strip()

    if not name:
        raise HTTPException(
            status_code=400,
            detail="Output filename cannot be empty.",
        )

    if len(name) > 100:
        raise HTTPException(
            status_code=400,
            detail="Output filename is too long.",
        )

    if Path(name).name != name or name in {".", ".."}:
        raise HTTPException(
            status_code=400,
            detail="Invalid output filename.",
        )

    if "/" in name or "\\" in name:
        raise HTTPException(
            status_code=400,
            detail="Invalid output filename.",
        )

    if name.lower().endswith(".docx"):
        name = name[:-5]

    if not name or name in {".", ".."}:
        raise HTTPException(
            status_code=400,
            detail="Invalid output filename.",
        )

    return f"{name}.docx"


async def read_and_validate_pdf(file: UploadFile) -> bytes:
    """Read an uploaded PDF and validate its size and signature."""

    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file has no filename.",
        )

    if file.size == 0:
        raise HTTPException(
            status_code=400,
            detail=f"{file.filename} is empty.",
        )

    if file.size is not None and file.size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail=f"{file.filename} exceeds the 25 MB limit.",
        )

    content = await file.read(MAX_FILE_SIZE + 1)

    if not content:
        raise HTTPException(
            status_code=400,
            detail=f"{file.filename} is empty.",
        )

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail=f"{file.filename} exceeds the 25 MB limit.",
        )

    if not content.startswith(b"%PDF-"):
        raise HTTPException(
            status_code=400,
            detail=f"{file.filename} is not a valid PDF file.",
        )

    return content


def create_pdf_zip(
    pdf_files: list[bytes],
    output_name: str,
) -> bytes:
    """Package generated PDFs into a ZIP archive."""

    safe_name = validate_output_name(output_name)
    filename_stem = safe_name[:-4]

    zip_buffer = BytesIO()

    with ZipFile(zip_buffer, "w", compression=ZIP_DEFLATED) as zip_file:
        for index, pdf_data in enumerate(pdf_files, start=1):
            pdf_filename = f"{filename_stem}-{index:02d}.pdf"
            zip_file.writestr(pdf_filename, pdf_data)

    return zip_buffer.getvalue()


def create_zip_response(
    zip_data: bytes,
    output_name: str,
) -> StreamingResponse:
    """Return a ZIP archive as a downloadable response."""

    safe_name = validate_output_name(output_name)
    zip_filename = safe_name[:-4] + ".zip"

    encoded_filename = quote(zip_filename)

    return StreamingResponse(
        BytesIO(zip_data),
        media_type="application/zip",
        headers={
            "Content-Disposition": (
                f"attachment; filename*=UTF-8''{encoded_filename}"
            ),
            "Content-Length": str(len(zip_data)),
        },
    )


@router.post("/merge")
async def merge_pdf_endpoint(
    files: list[UploadFile] = File(...),
    output_name: str = Form("merged-document"),
):
    """Merge uploaded PDF files in the received order."""

    if len(files) < 2:
        raise HTTPException(
            status_code=400,
            detail="Please upload at least two PDF files.",
        )

    if len(files) > MAX_FILES:
        raise HTTPException(
            status_code=400,
            detail=f"A maximum of {MAX_FILES} files is allowed.",
        )

    pdf_contents: list[bytes] = []

    try:
        for file in files:
            content = await read_and_validate_pdf(file)
            pdf_contents.append(content)

        safe_filename = validate_output_name(output_name)
        merged_pdf = merge_pdf_files(pdf_contents)

        encoded_filename = quote(safe_filename)

        return StreamingResponse(
            BytesIO(merged_pdf),
            media_type="application/pdf",
            headers={
                "Content-Disposition": (
                    f"attachment; filename*=UTF-8''{encoded_filename}"
                ),
                "Content-Length": str(len(merged_pdf)),
            },
        )

    except PDFMergeError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    finally:
        for file in files:
            await file.close()


@router.post("/split/ranges")
async def split_pdf_ranges_endpoint(
    file: UploadFile = File(...),
    page_ranges: str = Form(...),
    output_name: str = Form("split-document"),
):
    """Split a PDF using custom page ranges."""

    try:
        pdf_content = await read_and_validate_pdf(file)

        parsed_ranges: list[tuple[int, int]] = []

        try:
            for part in page_ranges.split(","):
                part = part.strip()

                if "-" not in part:
                    raise ValueError

                start, end = part.split("-", 1)

                parsed_ranges.append(
                    (int(start.strip()), int(end.strip()))
                )

        except ValueError as error:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Invalid page ranges. Use the format "
                    "'1-5,6-12,13-20'."
                ),
            ) from error

        split_files = split_pdf_by_ranges(
            pdf_content,
            parsed_ranges,
        )

        zip_data = create_pdf_zip(
            split_files,
            output_name,
        )

        return create_zip_response(zip_data, output_name)

    except PDFSplitError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    finally:
        await file.close()


@router.post("/split/every-page")
async def split_pdf_every_page_endpoint(
    file: UploadFile = File(...),
    output_name: str = Form("split-document"),
):
    """Extract every page into an individual PDF inside a ZIP."""

    try:
        pdf_content = await read_and_validate_pdf(file)

        split_files = split_pdf_every_page(pdf_content)

        zip_data = create_pdf_zip(
            split_files,
            output_name,
        )

        return create_zip_response(zip_data, output_name)

    except PDFSplitError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    finally:
        await file.close()


@router.post("/compress")
async def compress_pdf_endpoint(
    file: UploadFile = File(...),
    compression_level: int = Form(6),
    output_name: str = Form("compressed-document"),
):
    """
    Optimize a PDF using content-stream compression.

    Levels:
        1 = Low
        6 = Medium
        9 = High
    """

    try:
        if compression_level not in (1, 6, 9):
            raise HTTPException(
                status_code=400,
                detail="Compression level must be 1, 6, or 9.",
            )

        pdf_content = await read_and_validate_pdf(file)
        safe_filename = validate_output_name(output_name)

        compressed_pdf = compress_pdf_file(
            pdf_content,
            compression_level,
        )

        original_size = len(pdf_content)
        compressed_size = len(compressed_pdf)

        if original_size > 0:
            saved_percentage = round(
                (original_size - compressed_size)
                / original_size
                * 100,
                2,
            )
        else:
            saved_percentage = 0.0

        encoded_filename = quote(safe_filename)

        return StreamingResponse(
            BytesIO(compressed_pdf),
            media_type="application/pdf",
            headers={
                "Content-Disposition": (
                    f"attachment; filename*=UTF-8''{encoded_filename}"
                ),
                "Content-Length": str(compressed_size),
                "X-Original-Size": str(original_size),
                "X-Compressed-Size": str(compressed_size),
                "X-Saved-Percentage": str(saved_percentage),
            },
        )

    except PDFCompressError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    finally:
        await file.close()


@router.post("/to-docx")
async def convert_pdf_to_docx_endpoint(
    file: UploadFile = File(...),
    output_name: str = Form("converted-document"),
):
    """Convert an uploaded PDF into an editable DOCX document."""

    try:
        pdf_content = await read_and_validate_pdf(file)

        safe_filename = validate_docx_output_name(output_name)

        docx_data = convert_pdf_to_docx(pdf_content)

        encoded_filename = quote(safe_filename)

        return StreamingResponse(
            BytesIO(docx_data),
            media_type=(
                "application/vnd.openxmlformats-officedocument."
                "wordprocessingml.document"
            ),
            headers={
                "Content-Disposition": (
                    f"attachment; filename*=UTF-8''{encoded_filename}"
                ),
                "Content-Length": str(len(docx_data)),
            },
        )

    except PDFToDOCXError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    finally:
        await file.close()
