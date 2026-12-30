import pytest

from accountable import openapi


def test_the_checked_in_openapi_document_matches_the_app():
    checked_in = openapi.OPENAPI_PATH.read_text() if openapi.OPENAPI_PATH.exists() else ""
    if checked_in != openapi.document():
        pytest.fail(
            "frontend/src/api/openapi.json is out of date with the API. "
            "Run `npm run api-types` and check in the regenerated openapi.json and schema.d.ts."
        )
