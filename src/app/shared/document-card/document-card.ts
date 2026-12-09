import { Component, computed, input } from "@angular/core";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { RouterLink } from "@angular/router";
import { documentStatus, IndexedDocument } from "../../core/documents.service";
import { referenceDocument } from "../../core/reference-document";

@Component({
  selector: "ds-document-card",
  imports: [RouterLink, MatButtonModule, MatIconModule],
  templateUrl: "./document-card.html",
  styleUrl: "./document-card.scss",
})
export class DocumentCard {
  readonly selected = input(false);
  readonly document = input.required<IndexedDocument>();
  readonly status = computed(() => documentStatus(this.document()));
  readonly manual = referenceDocument;
}
