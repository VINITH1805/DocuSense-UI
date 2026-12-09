import { HttpErrorResponse } from "@angular/common/http";
import { TimeoutError } from "rxjs";
import { InvalidArchiveResponse } from "./archive-api.service";
import { RequestFailure } from "./archive.models";

export function describeFailure(error: unknown): RequestFailure {
  const failure = (
    title: string,
    detail: string,
    retryable = true,
  ): RequestFailure => ({ title, detail, retryable });

  if (error instanceof TimeoutError) {
    return failure(
      "This took longer than expected",
      "Please try again in a moment.",
    );
  }
  if (
    error instanceof InvalidArchiveResponse ||
    (error instanceof HttpErrorResponse && error.status === 200)
  ) {
    return failure(
      "Unexpected API response",
      "DocuSense couldn’t read the result. Please try again later.",
      false,
    );
  }
  if (!(error instanceof HttpErrorResponse)) {
    return failure("Something went wrong", "Please try again in a moment.");
  }
  switch (error.status) {
    case 0:
      return failure(
        "Couldn’t reach DocuSense",
        "Check your connection and try again.",
      );
    case 400:
    case 422:
      if (
        [error.error?.errors?.Question, error.error?.errors?.question].some(
          (issues) =>
            Array.isArray(issues) &&
            issues.some(
              (issue) =>
                typeof issue === "string" &&
                /shorten|maximum length|maximum of|too long|500/i.test(issue),
            ),
        )
      ) {
        return failure(
          "Check your question",
          "Please shorten the question. Use between 1 and 500 characters.",
          false,
        );
      }
      return failure(
        "Check your request",
        "Review your input and try again.",
        false,
      );
    case 401:
      return failure("Sign in required", "Sign in again to continue.", false);
    case 403:
      return failure(
        "Access unavailable",
        "Check that you’re signed in with the correct account.",
        false,
      );
    case 404:
      return failure(
        "Document unavailable",
        "Refresh your documents and choose an available file.",
        false,
      );
    case 408:
    case 504:
      return failure(
        "This took longer than expected",
        "Please try again in a moment.",
      );
    case 429:
      if (
        error.error === "Daily question allowance reached (30 per UTC day)."
      ) {
        return failure(
          "Daily question limit reached",
          "You can ask again after midnight UTC.",
          false,
        );
      }
      return failure("DocuSense is busy", "Wait a moment and try again.");
    default:
      if (error.status >= 500 && /\/api\/ask(?:[?#]|$)/.test(error.url ?? "")) {
        return failure(
          "Couldn’t generate an answer",
          "Please retry your question in a moment.",
        );
      }
      return failure(
        "DocuSense couldn’t complete the request",
        "Please try again in a moment.",
      );
  }
}
