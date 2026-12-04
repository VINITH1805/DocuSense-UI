import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { InvalidArchiveResponse } from './archive-api.service';
import { describeFailure } from './request-failure';

export interface IndexedDocument {
  documentId: string;
  documentName: string;
  // Optional for responses from the preceding API version during a local upgrade.
  status?: 'Uploading' | 'Processing' | 'Ready' | 'Failed';
  indexingError?: string | null;
  chunkCount: number;
  lastIndexedPage: number;
}

type CatalogueState =
  | { kind: 'loading' }
  | { kind: 'ready'; documents: IndexedDocument[] }
  | { kind: 'error'; detail: string };

function isDocument(row: unknown): row is IndexedDocument {
  if (!row || typeof row !== 'object') return false;
  return 'documentId' in row && typeof row.documentId === 'string' && !!row.documentId
    && 'documentName' in row && typeof row.documentName === 'string' && !!row.documentName.trim()
    && (!('status' in row) || ['Uploading', 'Processing', 'Ready', 'Failed'].some(s => s === row.status))
    && (!('indexingError' in row) || row.indexingError === null || typeof row.indexingError === 'string')
    && 'chunkCount' in row && Number.isInteger(row.chunkCount) && Number(row.chunkCount) >= 0
    && 'lastIndexedPage' in row && Number.isInteger(row.lastIndexedPage) && Number(row.lastIndexedPage) >= 0;
}

@Injectable({ providedIn: 'root' })
export class DocumentsService {
  private readonly http = inject(HttpClient);
  private readonly current = signal<CatalogueState>({ kind: 'loading' });
  readonly state = this.current.asReadonly();
  readonly documents = computed(() => {
    const value = this.state();
    return value.kind === 'ready' ? value.documents : [];
  });

  constructor() { this.load(); }

  refresh(): void {
    if (this.state().kind !== 'loading') this.load();
  }

  private load(): void {
    this.current.set({ kind: 'loading' });
    this.http.get<unknown>('/api/documents').subscribe({
      next: rows => {
        if (Array.isArray(rows) && rows.every(isDocument)) {
          this.current.set({ kind: 'ready', documents: rows });
        } else {
          this.current.set({ kind: 'error', detail: describeFailure(new InvalidArchiveResponse()).detail });
        }
      },
      error: error => this.current.set({ kind: 'error', detail: describeFailure(error).detail })
    });
  }
}
