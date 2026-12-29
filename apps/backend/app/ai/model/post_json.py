import httpx

TIMEOUT_SECONDS = 180  # a model on a laptop can need more than a minute

# One client for all requests. The tests replace it with a fake one.
http = httpx.Client(timeout=TIMEOUT_SECONDS)


class ModelUnavailableError(Exception):
    """The model could not be reached, was too slow, or refused the request."""


class WrongFormatError(ModelUnavailableError):
    """The model answered, but not in the shape we asked for."""


def post_json(url: str, body: dict, api_key: str | None = None) -> dict:
    headers = {"Authorization": f"Bearer {api_key}"} if api_key else {}
    try:
        response = http.post(url, json=body, headers=headers)
    except httpx.HTTPError as error:
        raise ModelUnavailableError("The AI model did not answer. Is Ollama running?") from error
    if not response.is_success:
        raise ModelUnavailableError(f"The AI model answered {response.status_code}: {response.text}")
    return response.json()
