import { Component, computed, inject } from "@angular/core";
import { MatIconModule } from "@angular/material/icon";
import { RouterLink } from "@angular/router";
import { documentStatus, DocumentsService } from "../../core/documents.service";
import {
  referenceDocument,
  suggestedQuestions,
} from "../../core/reference-document";
import { CatalogueStatus } from "../../shared/catalogue-status/catalogue-status";

@Component({
  selector: "ds-overview-page",
  imports: [CatalogueStatus, RouterLink, MatIconModule],
  templateUrl: "./overview-page.html",
  styleUrl: "./overview-page.scss",
})
export class OverviewPage {
  readonly catalogue = inject(DocumentsService);
  readonly documents = this.catalogue.documents;
  readonly preview = computed(() => this.documents().slice(0, 3));
  readonly readyCount = computed(
    () =>
      this.documents().filter((doc) => documentStatus(doc) === "Ready").length,
  );
  readonly manual = computed(() =>
    this.documents().find(
      (doc) =>
        doc.documentName === referenceDocument.fileName &&
        documentStatus(doc) === "Ready",
    ),
  );
  readonly questions = suggestedQuestions;
  readonly status = documentStatus;
}
