import { Component, inject, computed, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { DocumentsService } from '../../core/documents.service';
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
}
