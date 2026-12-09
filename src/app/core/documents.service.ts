import { HttpClient, HttpErrorResponse } from "@angular/common/http";
import { Injectable, computed, inject, signal } from "@angular/core";
import { InvalidArchiveResponse } from "./archive-api.service";
import { describeFailure } from "./request-failure";

export interface IndexedDocument {
  documentId: string;
  documentName: string;
  // Optional for responses from the preceding API version during a local upgrade.
  status?: "Uploading" | "Processing" | "Ready" | "Failed" | "Deleting";
  hasOriginal?: boolean;
  indexingError?: string | null;
  chunkCount: number;
  lastIndexedPage: number;
}

export function documentStatus(
  doc: IndexedDocument,
): NonNullable<IndexedDocument["status"]> {
  return doc.status ?? (doc.chunkCount > 0 ? "Ready" : "Processing");
}

export function canDelete(doc: IndexedDocument): boolean {
  return (
    doc.hasOriginal === true &&
    ["Ready", "Failed", "Deleting"].includes(documentStatus(doc))
  );
}

type CatalogueState =
  | { kind: "loading" }
  | { kind: "ready"; documents: IndexedDocument[] }
  | { kind: "error"; detail: string };

function isDocument(row: unknown): row is IndexedDocument {
  if (!row || typeof row !== "object") return false;
  return (
    "documentId" in row &&
    typeof row.documentId === "string" &&
    !!row.documentId &&
    "documentName" in row &&
    typeof row.documentName === "string" &&
    !!row.documentName.trim() &&
    (!("status" in row) ||
      ["Uploading", "Processing", "Ready", "Failed", "Deleting"].some(
        (s) => s === row.status,
      )) &&
    (!("hasOriginal" in row) || typeof row.hasOriginal === "boolean") &&
    (!("indexingError" in row) ||
      row.indexingError === null ||
      typeof row.indexingError === "string") &&
    "chunkCount" in row &&
    Number.isInteger(row.chunkCount) &&
    Number(row.chunkCount) >= 0 &&
    "lastIndexedPage" in row &&
    Number.isInteger(row.lastIndexedPage) &&
    Number(row.lastIndexedPage) >= 0
  );
}

@Injectable({ providedIn: "root" })
export class DocumentsService {
  private readonly http = inject(HttpClient);
  private readonly current = signal<CatalogueState>({ kind: "loading" });
  readonly state = this.current.asReadonly();
  readonly documents = computed(() => {
    const value = this.state();
    return value.kind === "ready" ? value.documents : [];
  });

  readonly uploading = signal(false);
  readonly uploadMessage = signal("");
  readonly deletingId = signal<string | null>(null);
  readonly deleteMessage = signal("");
  private fetching = false;
  private refreshQueued = false;

  constructor() {
    this.refresh();
  }

  upload(file: File): void {
    if (this.uploading()) return;
    if (
      !file.name.toLowerCase().endsWith(".pdf") ||
      (file.type && file.type !== "application/pdf")
    ) {
      this.uploadMessage.set("Choose a PDF file.");
      return;
    }
    if (!file.size || file.size > 5_000_000) {
      this.uploadMessage.set("Choose a nonempty PDF of up to 5,000,000 bytes.");
      return;
    }
    const form = new FormData();
    form.append(
      "file",
      file.type ? file : file.slice(0, file.size, "application/pdf"),
      file.name,
    );
    this.uploading.set(true);
    this.uploadMessage.set("Uploading " + file.name + "…");
    this.http
      .post<{
        documentId?: string;
        status?: string;
      }>("/api/documents/upload", form, { observe: "response" })
      .subscribe({
        next: (response) => {
          const receipt = response.body;
          this.uploadMessage.set(
            response.status === 202 &&
              receipt?.status === "Processing" &&
              receipt.documentId
              ? file.name +
                  " accepted for indexing. Document ID: " +
                  receipt.documentId
              : "Upload response was unexpected. Check the list before submitting again.",
          );
          this.uploading.set(false);
          this.refresh();
        },
        error: (error: HttpErrorResponse) => {
          const messages: Record<number, string> = {
            400: "The API rejected this PDF. Check that the file opens and has PDF content.",
            401: "Sign in to upload a PDF.",
            403: "Upload denied. Reload DocuSense and check your session.",
            413: "The upload exceeds the 5 MB limit.",
            415: "Choose a file in PDF format.",
          };
          const id = error.error?.documentId;
          this.uploadMessage.set(
            messages[error.status] ??
              "Upload could not be confirmed. Check the list before submitting again." +
                (typeof id === "string" ? " Document ID: " + id : ""),
          );
          this.uploading.set(false);
          this.refresh();
        },
      });
  }

  deleteDocument(doc: IndexedDocument): void {
    if (this.deletingId() || !canDelete(doc)) return;
    this.deletingId.set(doc.documentId);
    this.deleteMessage.set("Deleting " + doc.documentName + "…");
    const finish = (message: string) => {
      this.deleteMessage.set(message);
      this.deletingId.set(null);
      this.refresh();
    };
    this.http
      .delete<void>("/api/documents/" + encodeURIComponent(doc.documentId))
      .subscribe({
        next: () => finish("Deleted " + doc.documentName + "."),
        error: (error: HttpErrorResponse) => {
          const messages: Record<number, string> = {
            401: "Sign in to delete this upload.",
            403: "Delete denied. Reload DocuSense and check your session.",
            404: "This document is no longer available in your workspace.",
            409: "This upload cannot be deleted yet. Wait for indexing to finish.",
          };
          finish(
            messages[error.status] ??
              "Deletion could not be confirmed. Check the refreshed list and retry if the document remains.",
          );
        },
      });
  }

  refresh(): void {
    if (this.fetching) {
      this.refreshQueued = true;
      return;
    }
    this.fetching = true;
    const finish = () => {
      this.fetching = false;
      if (this.refreshQueued) {
        this.refreshQueued = false;
        this.refresh();
      }
    };
    this.http.get<unknown>("/api/documents").subscribe({
      next: (rows) => {
        if (Array.isArray(rows) && rows.every(isDocument)) {
          this.current.set({ kind: "ready", documents: rows });
        } else {
          this.current.set({
            kind: "error",
            detail: describeFailure(new InvalidArchiveResponse()).detail,
          });
        }
        finish();
      },
      error: (error) => {
        this.current.set({
          kind: "error",
          detail: describeFailure(error).detail,
        });
        finish();
      },
    });
  }
}
