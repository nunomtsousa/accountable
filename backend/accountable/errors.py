"""The errors services raise, and how the API answers them. Services know nothing about HTTP."""

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse


class NotFound(Exception):
    """An id in the path that doesn't exist. Answered with 404 and `{"detail": "Deal 9 not found"}`."""

    def __init__(self, kind: str, id: int):
        super().__init__(f"{kind} {id} not found")


class Invalid(Exception):
    """Input that passes the schema but breaks a rule, such as a link to a record that doesn't exist.
    Answered with 422 in FastAPI's own error-list shape, so a form shows it next to the field."""

    def __init__(self, field: str, message: str):
        super().__init__(message)
        self.field = field
        self.message = message


def install(app: FastAPI) -> None:
    @app.exception_handler(NotFound)
    async def not_found(_request: Request, error: NotFound) -> JSONResponse:
        return JSONResponse(status_code=404, content={"detail": str(error)})

    @app.exception_handler(Invalid)
    async def invalid(_request: Request, error: Invalid) -> JSONResponse:
        detail = [{"loc": ["body", error.field], "msg": error.message, "type": "value_error"}]
        return JSONResponse(status_code=422, content={"detail": detail})
