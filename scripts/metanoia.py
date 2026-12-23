#!/usr/bin/env python3
"""Entrada de provisionamento compatível com os lançadores da série 0.1."""
from pathlib import Path
import runpy

runpy.run_path(str(Path(__file__).resolve().parents[1] / "runtime/metanoia.py"), run_name="__main__")
