import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { DocumentsService } from '../../core/documents.service';

@Component({
  selector: 'ds-catalogue-status',
  imports: [MatButtonModule],
  template: `
    @let state = catalogue.state();
    @if (state.kind === 'loading') {
      <p role="status">Loading indexed documents…</p>
    } @else if (state.kind === 'error') {
      <p role="alert">Couldn’t load the document list. {{ state.detail }}</p>
      <button mat-stroked-button (click)="catalogue.refresh()">Retry document list</button>
    } @else if (!state.documents.length) {
      <p role="status">No indexed documents yet. Index a document and refresh the list.</p>
      <button mat-stroked-button (click)="catalogue.refresh()">Refresh list</button>
    }
  `
})
export class CatalogueStatus {
  readonly catalogue = inject(DocumentsService);
}
