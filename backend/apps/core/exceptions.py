from rest_framework.views import exception_handler


def custom_exception_handler(exc, context):
    """
    Normalizes DRF error responses into a consistent contract matching
    the frontend Axios ApiError interface: { status, code, message, field_errors }.
    """
    response = exception_handler(exc, context)
    if response is None:
        return None

    detail = response.data
    message = "Request could not be processed."
    field_errors = None

    if isinstance(detail, dict):
        if "detail" in detail:
            message = str(detail["detail"])
        else:
            message = "Validation failed."
            field_errors = {
                key: [str(item) for item in val] if isinstance(val, list) else [str(val)]
                for key, val in detail.items()
            }
    elif isinstance(detail, list) and detail:
        message = str(detail[0])

    response.data = {
        "status": response.status_code,
        "code": f"HTTP_{response.status_code}",
        "message": message,
    }
    if field_errors:
        response.data["field_errors"] = field_errors

    return response
