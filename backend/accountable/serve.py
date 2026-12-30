"""Runs the API with reload for `npm run dev`, on the port from the settings."""

from pathlib import Path

import uvicorn

from accountable.config import get_settings


def main() -> None:
    settings = get_settings()
    uvicorn.run(
        "accountable.main:app",
        host="127.0.0.1",
        port=settings.api_port,
        reload=True,
        reload_dirs=[str(Path(__file__).resolve().parent)],
    )


if __name__ == "__main__":
    main()
