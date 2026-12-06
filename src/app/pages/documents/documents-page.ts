import { Component, inject, computed, effect, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { canDelete, documentStatus, DocumentsService, IndexedDocument } from '../../core/documents.service';
import { CatalogueStatus } from '../../shared/catalogue-status/catalogue-status';
import { DocumentCard } from '../../shared/document-card/document-card';

@Component({
  selector: 'ds-documents-page',
  imports: [CatalogueStatus, DocumentCard, MatIconModule, MatButtonModule],
  templateUrl: './documents-page.html',
  styleUrl: './documents-page.scss'
})
export class DocumentsPage {
  readonly catalogue = inject(DocumentsService);
  readonly filter = signal('');
  readonly matches = computed(() => this.catalogue.documents().filter(doc =>
    doc.documentName.toLowerCase().includes(this.filter().trim().toLowerCase())));

  readonly selectedFile = signal<File | null>(null);

  constructor() {
    effect(onCleanup => {
      const pending = this.catalogue.documents().some(doc =>
        ['Processing', 'Uploading'].includes(documentStatus(doc)));
      if (!pending) return;
      const timer = window.setInterval(() => this.catalogue.refresh(), 5000);
      onCleanup(() => window.clearInterval(timer));
    });
  }

  readonly canDelete = canDelete;

  confirmDelete(doc: IndexedDocument): void {
    if (this.catalogue.deletingId() || !canDelete(doc)) return;
    const message = 'Permanently delete "' + doc.documentName + '" and its indexed passages?'
      + '\n\nDocument ID: ' + doc.documentId;
    if (window.confirm(message)) this.catalogue.deleteDocument(doc);
  }

  choose(input: HTMLInputElement): void {
    this.selectedFile.set(input.files?.item(0) ?? null);
    this.catalogue.uploadMessage.set('');
  }

  submit(input: HTMLInputElement): void {
    const file = this.selectedFile();
    if (!file || this.catalogue.uploading()) return;
    this.filter.set('');
    this.catalogue.upload(file);
    input.value = '';
    this.selectedFile.set(null);
  }
}
