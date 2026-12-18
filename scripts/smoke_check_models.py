#!/usr/bin/env python3
"""
O.M.N.I.S. APEX v4.5.0-GA — Bezklíčový read-only Smoke Check kanonické 6-modelové kaskády a sond.

Rozlišuje stavové kódy HTTP 200, 404, 429 a 503 bez ukládání či logování tajemství.
Použití:
  python3 scripts/smoke_check_models.py --offline-registry-check
  python3 scripts/smoke_check_models.py --base-url https://omnisbysuseto.duckdns.org
"""

from __future__ import annotations

import argparse
import ast
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path
from typing import Dict, List, Optional, Tuple

CANONICAL_MODEL_IDS: Tuple[str, ...] = (
    "gemini-3.5-flash",
    "gemini-2.5-flash",
    "gemini-flash-latest",
    "gemini-3.1-pro-preview",
    "llama-3.3-70b-versatile",
    "openrouter/free",
)


def verify_local_model_registry(repo_root: Path) -> Tuple[bool, List[str]]:
    """Ověří shodu 6 kanonických modelů v backend/vault_config_service.py a backend/app/llm_cascade.py."""
    errors: List[str] = []
    vault_svc_path = repo_root / "backend" / "vault_config_service.py"
    cascade_path = repo_root / "backend" / "app" / "llm_cascade.py"

    if not vault_svc_path.is_file():
        return False, [f"Chybí {vault_svc_path}"]
    if not cascade_path.is_file():
        return False, [f"Chybí {cascade_path}"]

    tree = ast.parse(vault_svc_path.read_text(encoding="utf-8"), filename=str(vault_svc_path))
    found_models: Optional[List[str]] = None
    for node in ast.walk(tree):
        if isinstance(node, ast.AnnAssign) and isinstance(node.target, ast.Name):
            if node.target.id == "DEFAULT_MODELS" and node.value is not None:
                raw_list = ast.literal_eval(node.value)
                found_models = [item["model_id"] for item in raw_list if isinstance(item, dict) and "model_id" in item]
                break
        elif isinstance(node, ast.Assign):
            for tgt in node.targets:
                if isinstance(tgt, ast.Name) and tgt.id == "DEFAULT_MODELS":
                    raw_list = ast.literal_eval(node.value)
                    found_models = [item["model_id"] for item in raw_list if isinstance(item, dict) and "model_id" in item]
                    break

    if found_models is None:
        errors.append("Nepodařilo se načíst DEFAULT_MODELS z backend/vault_config_service.py.")
    elif tuple(found_models) != CANONICAL_MODEL_IDS:
        errors.append(
            f"Seznam DEFAULT_MODELS nesouhlasí s kanonickými 6 modely: expected={list(CANONICAL_MODEL_IDS)}, actual={found_models}"
        )

    cascade_text = cascade_path.read_text(encoding="utf-8")
    for required_fallback in ("llama-3.3-70b-versatile", "openrouter/free"):
        if required_fallback not in cascade_text:
            errors.append(f"V backend/app/llm_cascade.py chybí kanonický fallback model: {required_fallback}")

    return len(errors) == 0, errors


def _http_get_status(url: str, headers: Optional[Dict[str, str]] = None, timeout: float = 10.0) -> Tuple[int, str]:
    req = urllib.request.Request(url, method="GET", headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            body = resp.read(4096).decode("utf-8", errors="replace")
            return int(resp.status), body
    except urllib.error.HTTPError as err:
        body = err.read(4096).decode("utf-8", errors="replace")
        return int(err.code), body
    except Exception as exc:
        return 0, str(exc)


def _classify_http_status(code: int) -> str:
    if code == 200:
        return "OK (HTTP 200)"
    if code == 404:
        return "MISSING_ENDPOINT (HTTP 404)"
    if code == 429:
        return "RATE_LIMITED (HTTP 429)"
    if code == 503:
        return "UNAVAILABLE_FAIL_CLOSED (HTTP 503)"
    if code == 0:
        return "NETWORK_UNREACHABLE"
    return f"HTTP_{code}"


def run_remote_smoke(base_url: str, bearer_token: Optional[str], timeout: float) -> int:
    clean_base = base_url.rstrip("/")
    headers = {"Accept": "application/json"}
    if bearer_token:
        headers["Authorization"] = f"Bearer {bearer_token}"

    live_code, _ = _http_get_status(f"{clean_base}/livez", headers=headers, timeout=timeout)
    ready_code, ready_body = _http_get_status(f"{clean_base}/readyz", headers=headers, timeout=timeout)
    print(f"/livez  -> {_classify_http_status(live_code)}")
    print(f"/readyz -> {_classify_http_status(ready_code)}")

    if live_code != 200 or ready_code != 200:
        if ready_body:
            print(f"/readyz detail: {ready_body[:300]}")
        return 1

    # Read-only kontrola veřejného / pre-auth bootstrap endpointu nebo model registry
    boot_code, boot_body = _http_get_status(f"{clean_base}/api/v1/config/bootstrap", headers=headers, timeout=timeout)
    print(f"/api/v1/config/bootstrap -> {_classify_http_status(boot_code)}")
    if boot_code == 404:
        return 1
    if boot_code in (429, 503):
        return 2
    if boot_code == 200:
        try:
            payload = json.loads(boot_body)
            models = payload.get("models") or payload.get("model_registry") or []
            if isinstance(models, list) and models:
                ids = [m.get("model_id") if isinstance(m, dict) else str(m) for m in models]
                missing = [m for m in CANONICAL_MODEL_IDS if m not in ids]
                if missing:
                    print(f"ERROR: Vzdálený bootstrap postrádá kanonické modely: {missing}")
                    return 1
                print(f"PASS: Vzdálený bootstrap obsahuje všech {len(CANONICAL_MODEL_IDS)} kanonických modelů.")
        except json.JSONDecodeError:
            print("WARNING: Bootstrap nevrátil validní JSON.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="O.M.N.I.S. v4.5.0-GA Read-Only Model & Probe Smoke Check")
    parser.add_argument("--base-url", default="", help="URL běžícího backendu (např. https://omnisbysuseto.duckdns.org)")
    parser.add_argument("--token-env", default="OMNIS_SMOKE_TOKEN", help="Název env proměnné s volitelným Bearer tokenem")
    parser.add_argument("--timeout", type=float, default=10.0, help="HTTP timeout v sekundách")
    parser.add_argument(
        "--offline-registry-check",
        action="store_true",
        help="Ověří shodu 6 kanonických modelů přímo nad zdrojovým kódem bez síťového volání",
    )
    args = parser.parse_args()

    repo_root = Path(__file__).resolve().parents[1]
    reg_ok, reg_errors = verify_local_model_registry(repo_root)
    if not reg_ok:
        for err in reg_errors:
            print(f"ERROR: {err}", file=sys.stderr)
        return 1
    print(f"PASS: Kanonický registr 6 modelů ověřen: {', '.join(CANONICAL_MODEL_IDS)}")

    if args.offline_registry_check or not args.base_url.strip():
        return 0

    token = os.getenv(args.token_env, "").strip() or None
    return run_remote_smoke(args.base_url.strip(), token, args.timeout)


if __name__ == "__main__":
    raise SystemExit(main())
