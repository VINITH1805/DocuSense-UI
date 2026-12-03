import { HttpErrorResponse } from '@angular/common/http';
import { TimeoutError } from 'rxjs';
import { InvalidArchiveResponse } from './archive-api.service';
import { RequestFailure } from './archive.models';

export function describeFailure(error: unknown): RequestFailure {
  if (error instanceof TimeoutError) {
    return { title: 'The request timed out', detail: 'DocuSense did not receive a response within 150 seconds. You can retry this question.', retryable: true };
  }
  if (error instanceof InvalidArchiveResponse || (error instanceof HttpErrorResponse && error.status === 200)) {
    return { title: 'Unexpected API response', detail: 'Inspect the response body in the Network tab and compare it with the API contract.', retryable: false };
  }
  if (!(error instanceof HttpErrorResponse)) {
    return { title: 'Request failed', detail: 'An unexpected error interrupted this request.', retryable: true };
  }

  switch (error.status) {
    case 0:
    case 502:
      return { title: 'Couldn’t reach DocuSense', detail: 'Check your connection and that the API and Angular dev server are running on the configured ports.', retryable: true };
    case 400:
    case 422: {
      const messages = Object.values(error.error?.errors ?? {}).flat();
      const firstMessage = messages.find(value => typeof value === 'string');
      return { title: 'Check your question', detail: firstMessage ?? 'Edit the question and submit it again.', retryable: false };
    }
    case 401:
    case 403:
      return { title: 'Access unavailable', detail: 'The API restricted access to this request.', retryable: false };
    case 404:
      return { title: 'Resource unavailable', detail: 'Choose a document from your current catalogue.', retryable: false };
    case 408:
    case 504:
      return { title: 'The request timed out', detail: 'The server took too long to respond. You can try the question again.', retryable: true };
    case 429:
      return { title: 'Too many requests', detail: 'Wait a moment before trying again.', retryable: true };
    case 503:
      return { title: 'Service temporarily unavailable', detail: typeof error.error?.detail === 'string'
        ? error.error.detail : 'Please retry your question in a moment.', retryable: true };
    default:
      return { title: 'Request failed', detail: `The API returned HTTP ${error.status}. Check the API output in Visual Studio.`, retryable: error.status >= 500 };
  }
}
