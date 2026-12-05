import { Component, DestroyRef, computed, inject, signal, viewChild, ElementRef } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, Subscription, map, timeout } from 'rxjs';
import { ArchiveApi } from '../../core/archive-api.service';
import { ArchiveRequest, QueryMode, ResearchState } from '../../core/archive.models';
import { documentStatus, DocumentsService } from '../../core/documents.service';
import { CatalogueStatus } from '../../shared/catalogue-status/catalogue-status';
import { referenceDocument, suggestedQuestions } from '../../core/reference-document';
import { describeFailure } from '../../core/request-failure';
import { DocumentCard } from '../../shared/document-card/document-card';
import { ResearchResult } from '../../shared/research-result/research-result';

@Component({
  selector: 'ds-ask-page',
  imports: [CatalogueStatus, ReactiveFormsModule, RouterLink, MatIconModule, MatButtonModule, DocumentCard, ResearchResult],
  templateUrl: './ask-page.html',
  styleUrl: './ask-page.scss'
})
export class AskPage {
  private readonly api = inject(ArchiveApi);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private activeRequest?: Subscription;
  private readonly editor = viewChild<ElementRef<HTMLTextAreaElement>>('editor');

  readonly catalogue = inject(DocumentsService);
  readonly requestedId = signal<string | null>(null);
  readonly manualName = referenceDocument.fileName;
  readonly selectedDocument = computed(() => {
    const items = this.catalogue.documents().filter(doc => documentStatus(doc) === 'Ready');
    const id = this.requestedId();
    if (id !== null) return items.find(doc => doc.documentId === id);
    return items.find(doc => doc.documentName === this.manualName) ?? items[0];
  });

  readonly questions = suggestedQuestions;
  readonly mode = signal<QueryMode>('answer');
  readonly state = signal<ResearchState>({ kind: 'idle' });
  readonly busy = computed(() => this.state().kind === 'loading');
  readonly notice = signal('');
  readonly question = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(500)]
  });
  readonly form = new FormGroup({ question: this.question });
  readonly draft = toSignal(this.question.valueChanges, { initialValue: '' });

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const mode = params.get('mode') === 'passages' ? 'passages' : 'answer';
      const id = params.get('documentId') ?? params.get('document');
      if (this.mode() !== mode || this.requestedId() !== id) {
        this.activeRequest?.unsubscribe();
        this.state.set({ kind: 'idle' });
        this.notice.set('');
        this.mode.set(mode);
        this.requestedId.set(id);
      }
      const prompt = this.questions[Number(params.get('prompt')) - 1];
      if (prompt && id) this.question.setValue(prompt);
    });
  }

  choosePrompt(prompt: string): void {
    this.question.setValue(prompt);
    this.notice.set('');
    this.editor()?.nativeElement.focus();
  }

  submit(): void {
    this.question.markAsTouched();
    if (this.question.valid) this.send(this.question.value.trim());
  }

  retry(): void {
    const state = this.state();
    if (state.kind === 'error' && state.error.retryable) this.send(state.question);
  }

  cancel(): void {
    this.activeRequest?.unsubscribe();
    this.state.set({ kind: 'idle' });
    this.notice.set('Request canceled. Your draft is ready to edit.');
    this.editor()?.nativeElement.focus();
  }

  private send(question: string): void {
    const selected = this.selectedDocument();
    if (this.busy() || !selected) return;
    const request: ArchiveRequest = { question, documentId: selected.documentId, limit: 5 };
    this.notice.set('');
    this.state.set({ kind: 'loading', question });

    // Ask already performs retrieval. Each submission calls exactly one endpoint.
    const result$: Observable<ResearchState> = this.mode() === 'answer'
      ? this.api.ask(request).pipe(map(result => ({ kind: 'answer' as const, question, result })))
      : this.api.search(request).pipe(map(hits => ({ kind: 'passages' as const, question, hits })));

    this.activeRequest = result$.pipe(timeout(150_000), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => this.state.set(result),
      error: error => this.state.set({ kind: 'error', question, error: describeFailure(error) })
    });
  }
}
