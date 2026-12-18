
from io import BytesIO
from pathlib import Path
from urllib.parse import quote

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from PIL import Image, UnidentifiedImageError

router = APIRouter(
    prefix="/api/image",
    tags=["Image Tools"],
)

MAX_FILE_SIZE = 25 * 1024 * 1024


def validate_output_name(name: str) -> str:
    """Validate and sanitize the output filename."""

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

    if name.lower().endswith(".jpg"):
        name = name[:-4]
    elif name.lower().endswith(".jpeg"):
        name = name[:-5]

    if not name or name in {".", ".."}:
        raise HTTPException(
            status_code=400,
            detail="Invalid output filename.",
        )

    return f"{name}.jpg"


async def read_and_validate_png(file: UploadFile) -> bytes:
    """Read and validate an uploaded PNG file."""

    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file has no filename.",
        )

    if not file.filename.lower().endswith(".png"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a PNG image.",
        )

    if file.size == 0:
        raise HTTPException(
            status_code=400,
            detail="The uploaded image is empty.",
        )

    if file.size is not None and file.size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Image exceeds the 25 MB limit.",
        )

    content = await file.read(MAX_FILE_SIZE + 1)

    if not content:
        raise HTTPException(
            status_code=400,
            detail="The uploaded image is empty.",
        )

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Image exceeds the 25 MB limit.",
        )

    # PNG file signature.
    if not content.startswith(b"\x89PNG\r\n\x1a\n"):
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is not a valid PNG image.",
        )

    return content


def convert_png_to_jpg(
    image_data: bytes,
    quality: int = 90,
) -> bytes:
    """Convert a PNG image into JPEG format."""

    if not 1 <= quality <= 100:
        raise ValueError("JPEG quality must be between 1 and 100.")

    try:
        with Image.open(BytesIO(image_data)) as image:
            if image.format != "PNG":
                raise ValueError("The uploaded image is not a PNG.")

            image.load()

            # JPEG does not support transparency.
            if image.mode in ("RGBA", "LA") or "transparency" in image.info:
                rgba_image = image.convert("RGBA")

                background = Image.new(
                    "RGB",
                    rgba_image.size,
                    (255, 255, 255),
                )

                background.paste(
                    rgba_image,
                    mask=rgba_image.getchannel("A"),
                )

                rgb_image = background

            else:
                rgb_image = image.convert("RGB")

            output = BytesIO()

            rgb_image.save(
                output,
                format="JPEG",
                quality=quality,
                optimize=True,
            )

            return output.getvalue()

    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as error:
        raise ValueError(
            "Unable to process this PNG image."
        ) from error


@router.post("/png-to-jpg")
async def png_to_jpg_endpoint(
    file: UploadFile = File(...),
    output_name: str = Form("converted-image"),
    quality: int = Form(90),
):
    """Convert an uploaded PNG image into a downloadable JPG."""

    try:
        if not 1 <= quality <= 100:
            raise HTTPException(
                status_code=400,
                detail="Image quality must be between 1 and 100.",
            )

        image_data = await read_and_validate_png(file)
        safe_filename = validate_output_name(output_name)

        try:
            jpg_data = convert_png_to_jpg(
                image_data,
                quality,
            )
        except ValueError as error:
            raise HTTPException(
                status_code=422,
                detail=str(error),
            ) from error

        encoded_filename = quote(safe_filename)

        return StreamingResponse(
            BytesIO(jpg_data),
            media_type="image/jpeg",
            headers={
                "Content-Disposition": (
                    f"attachment; filename*=UTF-8''{encoded_filename}"
                ),
                "Content-Length": str(len(jpg_data)),
            },
        )

    finally:
        await file.close()
