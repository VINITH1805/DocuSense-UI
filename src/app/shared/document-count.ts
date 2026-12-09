import { Component, inject } from "@angular/core";
import { DocumentsService } from "../core/documents.service";

@Component({
  selector: "ds-document-count",
  template: `@if (catalogue.state().kind === "ready") {
    <span
      >{{ catalogue.documents().length }}
      {{ catalogue.documents().length === 1 ? "document" : "documents" }}</span
    >
  }`,
  styles:
    ":host { white-space: nowrap; color: var(--muted); font-size: .85rem; }",
})
export class DocumentCount {
  readonly catalogue = inject(DocumentsService);
}
