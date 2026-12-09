import {
  Component,
  DestroyRef,
  effect,
  computed,
  inject,
  signal,
  viewChild,
  ElementRef,
} from "@angular/core";
import { takeUntilDestroyed, toSignal } from "@angular/core/rxjs-interop";
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { MatButtonModule } from "@angular/material/button";
import { MatSnackBar } from "@angular/material/snack-bar";
import { MatIconModule } from "@angular/material/icon";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { Subscription, timeout } from "rxjs";
import { ArchiveApi } from "../../core/archive-api.service";
import { ArchiveRequest, ResearchState } from "../../core/archive.models";
import { documentStatus, DocumentsService } from "../../core/documents.service";
import { CatalogueStatus } from "../../shared/catalogue-status/catalogue-status";
import {
  referenceDocument,
  suggestedQuestions,
} from "../../core/reference-document";
import { describeFailure } from "../../core/request-failure";
import { SourceReader } from "./source-reader";
import { ResearchResult } from "../../shared/research-result/research-result";

@Component({
  selector: "ds-ask-page",
  imports: [
    CatalogueStatus,
    ReactiveFormsModule,
    RouterLink,
    MatIconModule,
    MatButtonModule,
    SourceReader,
    ResearchResult,
  ],
  templateUrl: "./ask-page.html",
  styleUrl: "./ask-page.scss",
})
export class AskPage {
  private readonly snackBar = inject(MatSnackBar);
  private readonly api = inject(ArchiveApi);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private activeRequest?: Subscription;
  private readonly editor =
    viewChild<ElementRef<HTMLTextAreaElement>>("editor");

  readonly catalogue = inject(DocumentsService);
  readonly requestedId = signal<string | null>(null);
  readonly manualName = referenceDocument.fileName;
  readonly selectedDocument = computed(() => {
    const items = this.catalogue
      .documents()
      .filter((doc) => documentStatus(doc) === "Ready");
    const id = this.requestedId();
    if (id !== null) return items.find((doc) => doc.documentId === id);
    return (
      items.find((doc) => doc.documentName === this.manualName) ?? items[0]
    );
  });

  readonly questions = suggestedQuestions;
  readonly reader = signal<{ chunk?: number } | null>(null);
  readonly previous = signal<Extract<ResearchState, { kind: "answer" }>[]>([]);
  private scope?: string;

  openReader(chunk?: number): void {
    this.reader.set({ chunk });
    requestAnimationFrame(() => this.readerHeading()?.nativeElement.focus());
  }
  private readonly readerHeading =
    viewChild<ElementRef<HTMLHeadingElement>>("readerHeading");
  private readonly openButton = viewChild("openButton", {
    read: ElementRef<HTMLButtonElement>,
  });
  closeReader(): void {
    this.reader.set(null);
    this.openButton()?.nativeElement.focus({ preventScroll: true });
  }
  readonly state = signal<ResearchState>({ kind: "idle" });
  readonly busy = computed(() => this.state().kind === "loading");
  readonly notice = signal("");
  readonly question = new FormControl("", {
    nonNullable: true,
    validators: [
      Validators.required,
      Validators.pattern(/\S/),
      Validators.maxLength(500),
    ],
  });
  readonly form = new FormGroup({ question: this.question });
  readonly draft = toSignal(this.question.valueChanges, { initialValue: "" });

  readonly canClear = computed(
    () =>
      this.previous().length > 0 ||
      this.state().kind !== "idle" ||
      !!this.draft(),
  );

  clearChat(): void {
    if (!this.canClear()) return;
    this.activeRequest?.unsubscribe();
    this.previous.set([]);
    this.state.set({ kind: "idle" });
    this.question.reset("");
    this.notice.set("");
    this.editor()?.nativeElement.focus({ preventScroll: true });
    this.snackBar.open("Conversation cleared.", "Dismiss", {
      panelClass: "docusense-chat-toast",
      duration: 4000,
      horizontalPosition: "end",
      verticalPosition: "bottom",
    });
  }

  constructor() {
    effect(() => {
      const id = this.selectedDocument()?.documentId;
      if (id !== this.scope) {
        this.scope = id;
        this.activeRequest?.unsubscribe();
        this.state.set({ kind: "idle" });
        this.previous.set([]);
        this.reader.set(
          this.route.snapshot.queryParamMap.get("mode") === "passages"
            ? {}
            : null,
        );
        this.notice.set("");
      }
    });
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const id = params.get("documentId") ?? params.get("document");
      if (this.requestedId() !== id) this.question.reset("");
      this.requestedId.set(id);
      if (params.get("mode") === "passages") this.reader.set({});
      const prompt = this.questions[Number(params.get("prompt")) - 1];
      if (prompt && id) this.question.setValue(prompt);
    });
  }

  choosePrompt(prompt: string): void {
    this.question.setValue(prompt);
    this.notice.set("");
    this.editor()?.nativeElement.focus();
  }

  submit(): void {
    this.question.markAsTouched();
    if (this.question.valid) this.send(this.question.value.trim());
  }

  retry(): void {
    const state = this.state();
    if (state.kind === "error" && state.error.retryable)
      this.send(state.question);
  }

  cancel(): void {
    this.activeRequest?.unsubscribe();
    this.state.set({ kind: "idle" });
    this.notice.set("Request canceled. Your draft is ready to edit.");
    this.editor()?.nativeElement.focus();
  }

  private send(question: string): void {
    const selected = this.selectedDocument();
    if (this.busy() || !selected) return;
    const request: ArchiveRequest = {
      question,
      documentId: selected.documentId,
      limit: 5,
    };
    this.notice.set("");
    const last = this.state();
    if (last.kind === "answer")
      this.previous.update((turns) => [...turns, last]);
    this.state.set({ kind: "loading", question });

    this.activeRequest = this.api
      .ask(request)
      .pipe(timeout(150_000), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.state.set({ kind: "answer", question, result });
          if (this.question.value.trim() === question) this.question.reset("");
        },
        error: (error) =>
          this.state.set({
            kind: "error",
            question,
            error: describeFailure(error),
          }),
      });
  }
}
