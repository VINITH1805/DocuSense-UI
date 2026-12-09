import {
  Component,
  inject,
  computed,
  effect,
  signal,
  DestroyRef,
} from "@angular/core";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import {
  canDelete,
  documentStatus,
  DocumentsService,
  IndexedDocument,
} from "../../core/documents.service";
import { CatalogueStatus } from "../../shared/catalogue-status/catalogue-status";
import { RouterLink } from "@angular/router";
import { DocumentCount } from "../../shared/document-count";

@Component({
  selector: "ds-documents-page",
  imports: [
    CatalogueStatus,
    RouterLink,
    MatIconModule,
    MatButtonModule,
    DocumentCount,
  ],
  templateUrl: "./documents-page.html",
  styleUrl: "./documents-page.scss",
})
export class DocumentsPage {
  readonly catalogue = inject(DocumentsService);
  readonly filter = signal("");
  readonly matches = computed(() =>
    this.catalogue
      .documents()
      .filter((doc) =>
        doc.documentName
          .toLowerCase()
          .includes(this.filter().trim().toLowerCase()),
      ),
  );

  readonly selectedFile = signal<File | null>(null);

  private readonly destroyRef = inject(DestroyRef);
  private readonly mobileQuery =
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(max-width: 620px)")
      : null;
  private hasUserToggledView = false;

  // Uses 'thumbnail' | 'list' to match your existing template
  readonly view = signal<"thumbnail" | "list">(
    this.mobileQuery?.matches ? "list" : "thumbnail",
  );
  readonly dragging = signal(false);
  readonly target = signal<IndexedDocument | null>(null);
  readonly status = documentStatus;

  constructor() {
    for (const [message, busy] of [
      [this.catalogue.uploadMessage, this.catalogue.uploading],
      [this.catalogue.deleteMessage, this.catalogue.deletingId],
    ] as const) {
      effect((onCleanup) => {
        if (!message() || busy()) return;
        const duration =
          message === this.catalogue.deleteMessage ? 4000 : 12000;
        const timer = window.setTimeout(() => message.set(""), duration);
        onCleanup(() => window.clearTimeout(timer));
      });
    }
    effect((onCleanup) => {
      const pending = this.catalogue
        .documents()
        .some((doc) =>
          ["Processing", "Uploading"].includes(documentStatus(doc)),
        );
      if (!pending) return;
      const timer = window.setInterval(() => this.catalogue.refresh(), 5000);
      onCleanup(() => window.clearInterval(timer));
    });

    const handleViewportChange = (event: MediaQueryListEvent) => {
      if (!this.hasUserToggledView) {
        this.view.set(event.matches ? "list" : "thumbnail");
      }
    };

    this.mobileQuery?.addEventListener("change", handleViewportChange);
    this.destroyRef.onDestroy(() =>
      this.mobileQuery?.removeEventListener("change", handleViewportChange),
    );
  }

  readonly canDelete = canDelete;

  requestDelete(doc: IndexedDocument, dialog: HTMLDialogElement): void {
    if (this.catalogue.deletingId() || !canDelete(doc)) return;
    this.target.set(doc);
    dialog.showModal();
  }

  deleteConfirmed(dialog: HTMLDialogElement): void {
    const doc = this.catalogue
      .documents()
      .find((row) => row.documentId === this.target()?.documentId);
    dialog.close();
    this.target.set(null);
    if (doc) this.catalogue.deleteDocument(doc);
  }

  drop(event: DragEvent, input: HTMLInputElement): void {
    event.preventDefault();
    this.dragging.set(false);
    if (this.catalogue.uploading()) return;
    input.value = "";
    const files = event.dataTransfer?.files;
    this.selectedFile.set(files?.length === 1 ? files.item(0) : null);
    this.catalogue.uploadMessage.set(
      files?.length === 1 ? "" : "Choose one PDF at a time.",
    );
  }

  choose(input: HTMLInputElement): void {
    this.selectedFile.set(input.files?.item(0) ?? null);
    this.catalogue.uploadMessage.set("");
  }

  submit(input: HTMLInputElement): void {
    const file = this.selectedFile();
    if (!file || this.catalogue.uploading()) return;
    this.filter.set("");
    this.catalogue.upload(file);
    input.value = "";
    this.selectedFile.set(null);
  }

  setView(mode: "thumbnail" | "list"): void {
    this.hasUserToggledView = true;
    this.view.set(mode);
  }
}
