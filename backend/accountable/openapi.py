"""Writes the OpenAPI document the frontend's types are generated from."""

import json

from accountable.config import REPO_ROOT
from accountable.main import create_app

OPENAPI_PATH = REPO_ROOT / "frontend" / "src" / "api" / "openapi.json"


def document() -> str:
    return json.dumps(create_app().openapi(), indent=2, sort_keys=True) + "\n"


def main() -> None:
    OPENAPI_PATH.parent.mkdir(parents=True, exist_ok=True)
    OPENAPI_PATH.write_text(document())
    print(f"Wrote {OPENAPI_PATH.relative_to(REPO_ROOT)}")


if __name__ == "__main__":
    main()
