from __future__ import annotations

from app.support_attachments import _safe_filename


def test_safe_filename_strips_path_and_weird_chars():
    assert _safe_filename("../../Captura tela.png") == "Captura tela.png"
    assert _safe_filename("") == "imagem.jpg"
    assert _safe_filename("bug<script>.png") == "bug_script_.png"