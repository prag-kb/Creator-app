const TIMEOUT_MS = 180_000; // a model on a laptop can need more than a minute

// The model could not be reached, was too slow, or refused the request.
export class ModelUnavailableError extends Error {
  override name = "ModelUnavailableError";
}

// The model answered, but not in the shape we asked for.
export class WrongFormatError extends ModelUnavailableError {}

export async function postJson<Answer>(url: string, body: object, apiKey?: string): Promise<Answer> {
  let response: Response;
  let text: string;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(apiKey && { Authorization: `Bearer ${apiKey}` }) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    text = await response.text();
  } catch (err) {
    throw new ModelUnavailableError("The AI model did not answer. Is Ollama running?", { cause: err });
  }
  if (!response.ok) throw new ModelUnavailableError(`The AI model answered ${response.status}: ${text}`);
  return JSON.parse(text) as Answer;
}
