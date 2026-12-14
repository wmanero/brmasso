from __future__ import annotations

import re
from dataclasses import dataclass

from fastapi import HTTPException, UploadFile, status

MAX_SUPPORT_ATTACHMENTS = 5
MAX_SUPPORT_ATTACHMENT_BYTES = 5 * 1024 * 1024

ALLOWED_IMAGE_TYPES: dict[str, tuple[str, str]] = {
    "image/jpeg": ("image", "jpeg"),
    "image/png": ("image", "png"),
    "image/webp": ("image", "webp"),
    "image/gif": ("image", "gif"),
}


@dataclass(frozen=True)
class SupportAttachment:
    filename: str
    data: bytes
    maintype: str
    subtype: str


def _safe_filename(name: str) -> str:
    base = name.replace("\\", "/").split("/")[-1].strip()
    base = re.sub(r"[^\w.\- ]", "_", base).strip("._ ")
    if not base:
        return "imagem.jpg"
    return base[:120]


async def read_support_attachments(files: list[UploadFile]) -> list[SupportAttachment]:
    if len(files) > MAX_SUPPORT_ATTACHMENTS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Máximo de {MAX_SUPPORT_ATTACHMENTS} imagens por envio.",
        )

    result: list[SupportAttachment] = []
    for upload in files:
        if not upload.filename and upload.size in (None, 0):
            continue
        content_type = (upload.content_type or "").split(";")[0].strip().lower()
        if content_type not in ALLOWED_IMAGE_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Só é permitido anexar imagens (JPEG, PNG, WebP ou GIF).",
            )
        data = await upload.read()
        if not data:
            continue
        if len(data) > MAX_SUPPORT_ATTACHMENT_BYTES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cada imagem pode ter no máximo {MAX_SUPPORT_ATTACHMENT_BYTES // (1024 * 1024)} MB.",
            )
        maintype, subtype = ALLOWED_IMAGE_TYPES[content_type]
        result.append(
            SupportAttachment(
                filename=_safe_filename(upload.filename or "imagem"),
                data=data,
                maintype=maintype,
                subtype=subtype,
            )
        )
    return result