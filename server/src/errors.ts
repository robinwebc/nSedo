export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code = "error",
  ) {
    super(message);
  }
}

export function badRequest(message: string, code = "invalid_input") {
  return new HttpError(400, message, code);
}
