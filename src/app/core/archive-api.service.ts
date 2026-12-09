import { HttpClient } from "@angular/common/http";
import { Injectable, inject } from "@angular/core";
import { Observable, map } from "rxjs";
import {
  AnswerSource,
  ArchiveRequest,
  AskResponse,
  PassageLocation,
  SearchHit,
} from "./archive.models";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isLocation(
  value: Record<string, unknown>,
): value is Record<string, unknown> & PassageLocation {
  return (
    typeof value["documentId"] === "string" &&
    typeof value["documentName"] === "string" &&
    value["documentName"].trim().length > 0 &&
    Number.isInteger(value["pageNumber"]) &&
    Number(value["pageNumber"]) >= 1 &&
    Number.isInteger(value["chunkIndex"]) &&
    Number(value["chunkIndex"]) >= 1 &&
    (value["endPageNumber"] == null ||
      (Number.isInteger(value["endPageNumber"]) &&
        Number(value["endPageNumber"]) >= Number(value["pageNumber"])))
  );
}

function isSource(value: unknown): value is AnswerSource {
  return (
    isRecord(value) &&
    isLocation(value) &&
    typeof value["quote"] === "string" &&
    value["quote"].trim().length > 0
  );
}

function isAskResponse(value: unknown): value is AskResponse {
  if (!isRecord(value) || typeof value["answer"] !== "string") return false;
  // ASP.NET can omit null properties. Preserve that distinction in the JSON viewer.
  return (
    value["source"] == null ||
    (isSource(value["source"]) && value["answer"].trim().length > 0)
  );
}

function isSearchHit(value: unknown): value is SearchHit {
  return (
    isRecord(value) &&
    isLocation(value) &&
    typeof value["chunkText"] === "string" &&
    typeof value["cosineDistance"] === "number" &&
    Number.isFinite(value["cosineDistance"])
  );
}

export class InvalidArchiveResponse extends Error {}

@Injectable({ providedIn: "root" })
export class ArchiveApi {
  private readonly http = inject(HttpClient);

  ask(request: ArchiveRequest): Observable<AskResponse> {
    return this.http.post<unknown>("/api/ask", request).pipe(
      map((body) => {
        if (!isAskResponse(body)) throw new InvalidArchiveResponse();
        return body;
      }),
    );
  }

  search(request: ArchiveRequest): Observable<SearchHit[]> {
    return this.http.post<unknown>("/api/search", request).pipe(
      map((body) => {
        if (!Array.isArray(body) || !body.every(isSearchHit))
          throw new InvalidArchiveResponse();
        return body;
      }),
    );
  }
}
