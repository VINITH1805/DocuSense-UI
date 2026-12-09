import {
  Component,
  DestroyRef,
  effect,
  untracked,
  inject,
  input,
  output,
  signal,
} from "@angular/core";
import { HttpClient, HttpParams } from "@angular/common/http";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { Subscription } from "rxjs";
import { MatButtonModule } from "@angular/material/button";

interface ReaderResponse {
  total: number;
  passage?: {
    position: number;
    chunkIndex: number;
    pageNumber: number;
    endPageNumber: number;
    text: string;
  };
}

@Component({
  selector: "ds-source-reader",
  imports: [MatButtonModule],
  template: ` <section class="reader" aria-label="Document reader">
    <header>
      <h2>Document reader</h2>
      <button mat-button (click)="closed.emit()">Close</button>
    </header>
    <form (submit)="$event.preventDefault(); find(term.value)">
      <input
        #term
        type="search"
        aria-label="Find text in this document"
        placeholder="Find text in this document"
        maxlength="200"
        [value]="query()"
      />
      <button mat-stroked-button>Find</button>
    </form>
    @if (query()) {
      <button mat-button (click)="term.value = ''; find('')">
        Clear search
      </button>
    }
    @if (loading()) {
      <p role="status">Loading passage…</p>
    } @else if (error()) {
      <p role="alert">{{ error() }}</p>
      <button mat-button (click)="retry()">Retry</button>
    } @else if (result(); as r) {
      @if (r.passage; as p) {
        <div class="leaf">
          <small
            >Page {{ p.pageNumber }}
            @if (p.endPageNumber > p.pageNumber) {
              –{{ p.endPageNumber }}
            }
            · Chunk {{ p.chunkIndex }}</small
          >
          <p>{{ p.text }}</p>
        </div>
        <nav aria-label="Reader navigation">
          <button
            mat-button
            [disabled]="p.position <= 1"
            (click)="read(p.position - 1)"
          >
            Previous
          </button>
          <span>{{ p.position }} of {{ r.total }}</span>
          <button
            mat-button
            [disabled]="p.position >= r.total"
            (click)="read(p.position + 1)"
          >
            Next
          </button>
        </nav>
      } @else {
        <p role="status">
          {{
            query()
              ? "No passages contain that text."
              : "This passage is unavailable."
          }}
        </p>
        @if (r.total) {
          <button mat-button (click)="read(1)">Read from beginning</button>
        }
      }
    }
  </section>`,
  styles: `
    .reader {
      padding: 18px;
      border: 1px solid var(--line);
      border-radius: 14px;
      background: #f2f2e8;
    }
    header,
    form,
    nav {
      display: flex;
      gap: 8px;
      align-items: center;
      justify-content: space-between;
    }
    h2 {
      font-size: 1.5rem;
      margin: 0;
    }
    form {
      margin: 14px 0;
    }
    input {
      width: 100%;
      min-width: 0;
      border: 1px solid #a7b3a0;
      border-radius: 7px;
      padding: 10px;
      background: #fffef9;
    }
    .leaf {
      background: #fffef9;
      border: 1px solid #d5d9cb;
      border-left: 3px solid #af9960;
      padding: 18px;
      border-radius: 4px;
    }
    .leaf p {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      line-height: 1.6;
      max-height: 48dvh;
      overflow: auto;
    }
    small,
    nav span {
      color: var(--muted);
      font-size: 0.82rem;
    }
    nav {
      margin-top: 10px;
    }
  `,
})
export class SourceReader {
  readonly documentId = input.required<string>();
  readonly location = input.required<{ chunk?: number }>();
  readonly closed = output<void>();
  readonly query = signal("");
  readonly loading = signal(false);
  readonly error = signal("");
  readonly result = signal<ReaderResponse | null>(null);
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private pending?: Subscription;
  private lastPosition = 1;
  private lastChunk?: number;

  constructor() {
    effect(() => {
      const anchor = this.location();
      this.query.set("");
      const id = this.documentId();
      untracked(() => this.read(1, anchor.chunk, id));
    });
  }

  find(term: string): void {
    this.query.set(term.trim());
    this.read(1);
  }
  retry(): void {
    this.read(this.lastPosition, this.lastChunk);
  }

  read(position: number, chunk?: number, id = this.documentId()): void {
    this.pending?.unsubscribe();
    this.lastPosition = position;
    this.lastChunk = chunk;
    this.loading.set(true);
    this.error.set("");
    this.result.set(null);
    let params = new HttpParams()
      .set("position", position)
      .set("search", this.query());
    if (chunk !== undefined) params = params.set("chunk", chunk);
    this.pending = this.http
      .get<ReaderResponse>(
        "/api/documents/" + encodeURIComponent(id) + "/reader",
        { params },
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.result.set(result);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(
            err.status === 404
              ? "This document is unavailable."
              : "Couldn’t load the passage.",
          );
          this.loading.set(false);
        },
      });
  }
}
