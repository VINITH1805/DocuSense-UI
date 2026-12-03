export type QueryMode = 'answer' | 'passages';

export interface ArchiveRequest {
  question: string;
  documentId: string;
  limit: number;
}

export interface PassageLocation {
  documentId: string;
  documentName: string;
  pageNumber: number;
  endPageNumber?: number | null;
  chunkIndex: number;
}

export interface AnswerSource extends PassageLocation {
  quote: string;
}

export interface AskResponse {
  answer: string;
  source?: AnswerSource | null;
}

export interface SearchHit extends PassageLocation {
  chunkText: string;
  cosineDistance: number;
}

export interface RequestFailure {
  title: string;
  detail: string;
  retryable: boolean;
}

export type ResearchState =
  | { kind: 'idle' }
  | { kind: 'loading'; question: string }
  | { kind: 'answer'; question: string; result: AskResponse }
  | { kind: 'passages'; question: string; hits: SearchHit[] }
  | { kind: 'error'; question: string; error: RequestFailure };

export function pageLabel(location: PassageLocation): string {
  if (location.endPageNumber && location.endPageNumber > location.pageNumber) {
    return `Pages ${location.pageNumber}–${location.endPageNumber}`;
  }
  return `Page ${location.pageNumber}`;
}
