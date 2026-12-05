import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { documentStatus, DocumentsService } from '../../core/documents.service';
import { CatalogueStatus } from '../../shared/catalogue-status/catalogue-status';
import { referenceDocument, suggestedQuestions } from '../../core/reference-document';
import { DocumentCard } from '../../shared/document-card/document-card';

@Component({
  selector: 'ds-overview-page',
  imports: [CatalogueStatus, RouterLink, MatButtonModule, MatIconModule, DocumentCard],
  templateUrl: './overview-page.html',
  styleUrl: './overview-page.scss'
})
export class OverviewPage {
  readonly catalogue = inject(DocumentsService);
  readonly manualName = referenceDocument.fileName;
  readonly manual = computed(() => this.catalogue.documents().find(doc => doc.documentName === this.manualName && documentStatus(doc) === 'Ready'));
  readonly questions = suggestedQuestions;
}
