import { provideHttpClient } from "@angular/common/http";
import {
  HttpTestingController,
  provideHttpClientTesting,
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { RouterTestingHarness } from "@angular/router/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { routes } from "../../app.routes";
import {
  referenceDocument,
  suggestedQuestions,
} from "../../core/reference-document";
import { DocumentsPage } from "../documents/documents-page";
import { AskPage } from "./ask-page";

const file = referenceDocument.fileName;
const docId = "cb00e166-308c-4146-a603-32a42f8cbba5";
const otherId = "fb1d803d-5eda-4390-a455-0d8c8531562c";
const source = {
  documentId: docId,
  documentName: file,
  pageNumber: 1,
  endPageNumber: 1,
  chunkIndex: 2,
  quote: "Backup Sync Service 8043 UDP",
};
const result = { answer: "The service uses UDP port 8043.", source };

describe("DocuSense research flow", () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let page: AskPage;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
    page = await harness.navigateByUrl("/ask", AskPage);
    http.expectOne("/api/documents").flush([
      {
        documentId: docId,
        documentName: file,
        chunkCount: 2,
        lastIndexedPage: 1,
      },
      {
        documentId: otherId,
        documentName: "Second.pdf",
        chunkCount: 1,
        lastIndexedPage: 3,
      },
    ]);
  });
  afterEach(() => http.verify());

  function visible(): HTMLElement {
    harness.detectChanges();
    return harness.routeNativeElement!;
  }

  function submit(text: string): void {
    const editor = visible().querySelector("textarea")!;
    editor.value = text;
    editor.dispatchEvent(new Event("input"));
    visible()
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  }

  it("returns keyboard focus to Open document when the reader emits Close", () => {
    const toggle = visible().querySelector<HTMLButtonElement>(
      "button[aria-expanded]",
    )!;
    toggle.click();
    const reader = visible().querySelector("ds-source-reader")!;
    http.expectOne((r) => r.url.endsWith("/reader")).flush({ total: 0 });
    reader.querySelector<HTMLButtonElement>("header button")!.click();
    expect(visible().querySelector("ds-source-reader")).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });

  it("clears previous answers and cancels a pending reply", () => {
    submit("First question");
    http.expectOne("/api/ask").flush(result);
    submit("Another question");
    const pending = http.expectOne("/api/ask");
    visible().querySelector<HTMLButtonElement>(".chat-tools button")!.click();
    expect(pending.cancelled).toBe(true);
    expect(visible().querySelector(".result")).toBeNull();
    expect(page.previous()).toEqual([]);
    expect(page.question.value).toBe("");
    expect(page.canClear()).toBe(false);
    expect(page.selectedDocument()?.documentId).toBe(docId);
    expect(document.body.textContent).toContain("Conversation cleared.");
  });

  it("keeps empty and whitespace-only questions local", () => {
    expect(
      visible().querySelector<HTMLButtonElement>("button[type=submit]")!
        .disabled,
    ).toBe(true);
    submit("   ");
    http.expectNone("/api/ask");
    expect(visible().textContent).toContain("Enter a question.");
  });

  it("prefills a suggested question and leaves submission to the user", () => {
    visible().querySelector<HTMLButtonElement>(".prompts button")!.click();
    expect(visible().querySelector("textarea")!.value).toBe(
      suggestedQuestions[0],
    );
    http.expectNone("/api/ask");
  });

  it("sends one trimmed POST and renders the answer, exact quote and location", () => {
    submit("  Which port?  ");
    const req = http.expectOne("/api/ask");
    expect(req.request.method).toBe("POST");
    expect(req.request.body).toEqual({
      question: "Which port?",
      documentId: docId,
      limit: 5,
    });
    expect(visible().textContent).toContain("Waiting for DocuSense");
    page.submit();
    http.expectNone("/api/ask");
    http.expectNone("/api/search");
    req.flush(result);
    expect(visible().textContent).toContain(result.answer);
    expect(visible().querySelector("blockquote")!.textContent).toBe(
      source.quote,
    );
    expect(visible().textContent).toContain("Page 1 · Chunk 2");
    expect(visible().textContent).toContain("Read cited passage");
  });

  it.each([
    { answer: "The manual does not specify a time.", source: null },
    { answer: "Insufficient evidence." },
  ])(
    "renders insufficient evidence without a fabricated citation",
    (response) => {
      submit("What time?");
      http.expectOne("/api/ask").flush(response);
      expect(visible().textContent).toContain("Insufficient evidence");
      expect(visible().textContent).toContain(response.answer);
      expect(visible().querySelector("ds-citation")).toBeNull();
    },
  );

  it("honors a different source for a different question", () => {
    submit(suggestedQuestions[1]);
    http
      .expectOne("/api/ask")
      .flush({
        answer: "IT Infrastructure",
        source: {
          ...source,
          chunkIndex: 1,
          quote: "Department: IT Infrastructure",
        },
      });
    expect(visible().textContent).toContain("Page 1 · Chunk 1");
    expect(visible().querySelector("blockquote")!.textContent).toBe(
      "Department: IT Infrastructure",
    );
  });

  it("opens the cited chunk, searches stored text, and reads the next match", () => {
    submit("Which port?");
    http.expectOne("/api/ask").flush(result);
    visible().querySelector<HTMLButtonElement>(".result button")!.click();
    visible();
    const readerUrl = "/api/documents/" + docId + "/reader";
    const request = http.expectOne(
      (r) => r.url === readerUrl && r.params.get("chunk") === "2",
    );
    const passage = {
      position: 2,
      chunkIndex: 2,
      pageNumber: 1,
      endPageNumber: 1,
      text: "<em>UDP</em>",
    };
    request.flush({ total: 2, passage });
    expect(visible().querySelector(".leaf p")!.textContent).toBe(
      "<em>UDP</em>",
    );
    expect(visible().querySelector(".leaf em")).toBeNull();
    const reader = visible().querySelector("ds-source-reader")!;
    reader.querySelector("input")!.value = "UDP";
    reader
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { cancelable: true }));
    http
      .expectOne((r) => r.url === readerUrl && r.params.get("search") === "UDP")
      .flush({ total: 2, passage: { ...passage, position: 1 } });
    visible();
    reader
      .querySelectorAll("nav button")
      .item(1)
      .dispatchEvent(new Event("click"));
    http
      .expectOne((r) => r.url === readerUrl && r.params.get("position") === "2")
      .flush({ total: 2, passage });
    http.expectNone("/api/search");
  });

  it("retries the submitted question after a 503 and clears the error on success", () => {
    submit("Which port?");
    http
      .expectOne("/api/ask")
      .flush(
        {
          title: "Unavailable",
          detail: "Please retry your question in a moment.",
        },
        { status: 503, statusText: "Unavailable" },
      );
    expect(visible().textContent).toContain(
      "Please retry your question in a moment.",
    );
    page.question.setValue("A different draft");
    visible().querySelector<HTMLButtonElement>(".error button")!.click();
    const retry = http.expectOne("/api/ask");
    expect(retry.request.body.question).toBe("Which port?");
    retry.flush(result);
    expect(visible().querySelector(".error")).toBeNull();
    expect(visible().querySelector("blockquote")!.textContent).toBe(
      source.quote,
    );
  });

  it("shows field validation feedback with no automatic retry", () => {
    submit("Question");
    http
      .expectOne("/api/ask")
      .flush(
        { errors: { Question: ["Please shorten the question."] } },
        { status: 400, statusText: "Bad Request" },
      );
    expect(visible().textContent).toContain("Please shorten the question.");
    expect(visible().querySelector(".error button")).toBeNull();
  });

  it("recognizes an offline API", () => {
    submit("Which port?");
    http.expectOne("/api/ask").error(new ProgressEvent("error"));
    expect(visible().textContent).toContain("Couldn’t reach DocuSense");
  });

  it("rejects a malformed success payload", () => {
    submit("Which port?");
    http
      .expectOne("/api/ask")
      .flush({ answer: "8043", source: { quote: "8043" } });
    expect(visible().textContent).toContain("Unexpected API response");
    expect(visible().querySelector("ds-citation")).toBeNull();
  });

  it("cancels the pending HTTP subscription and preserves the draft", () => {
    submit("Which port?");
    const req = http.expectOne("/api/ask");
    visible()
      .querySelector<HTMLButtonElement>(".form-actions button[type=button]")!
      .click();
    expect(req.cancelled).toBe(true);
    expect(visible().textContent).toContain("Request canceled");
    expect(visible().querySelector("textarea")!.value).toBe("Which port?");
  });

  it("cancels an Ask request when the selected document changes", async () => {
    submit("Which port?");
    const req = http.expectOne("/api/ask");
    await harness.navigateByUrl("/ask?documentId=" + otherId, AskPage);
    expect(req.cancelled).toBe(true);
    submit("Which document?");
    const next = http.expectOne("/api/ask");
    expect(next.request.body.documentId).toBe(otherId);
    next.flush({ answer: "Insufficient evidence.", source: null });
  });

  it("keeps answered questions together and clears them on document change", async () => {
    submit("First question");
    http.expectOne("/api/ask").flush(result);
    submit("Second question");
    http.expectOne("/api/ask").flush(result);
    expect(visible().querySelectorAll(".result").length).toBe(2);
    await harness.navigateByUrl("/ask?documentId=" + otherId, AskPage);
    expect(visible().querySelector(".result")).toBeNull();
  });

  it("prevents an unknown filename from falling back to another document", async () => {
    await harness.navigateByUrl("/ask?document=Missing.pdf", AskPage);
    expect(visible().querySelector("form")).toBeNull();
    expect(visible().textContent).toContain("This document is unavailable");
  });

  it("offers refresh for an empty catalogue and recovers after a failed refresh", async () => {
    await harness.navigateByUrl("/documents", DocumentsPage);
    Array.from(visible().querySelectorAll("button"))
      .find((button) =>
        /refresh list|retry document list|refresh documents/i.test(
          button.getAttribute("aria-label") || button.textContent,
        ),
      )!
      .click();
    http.expectOne("/api/documents").flush([]);
    expect(visible().textContent).toContain("No documents yet");
    Array.from(visible().querySelectorAll("button"))
      .find((button) =>
        /refresh list|retry document list|refresh documents/i.test(
          button.getAttribute("aria-label") || button.textContent,
        ),
      )!
      .click();
    http
      .expectOne("/api/documents")
      .flush(null, { status: 503, statusText: "Unavailable" });
    expect(visible().textContent).toContain("Retry document list");
    Array.from(visible().querySelectorAll("button"))
      .find((button) =>
        /refresh list|retry document list|refresh documents/i.test(
          button.getAttribute("aria-label") || button.textContent,
        ),
      )!
      .click();
    http
      .expectOne("/api/documents")
      .flush([
        {
          documentId: docId,
          documentName: file,
          chunkCount: 2,
          lastIndexedPage: 1,
        },
      ]);
    expect(visible().querySelector(".document-card")).not.toBeNull();
  });

  it("filters the catalogue and restores the document from the empty state", async () => {
    await harness.navigateByUrl("/documents", DocumentsPage);
    const filter =
      visible().querySelector<HTMLInputElement>("input[type=search]")!;
    filter.value = "missing title";
    filter.dispatchEvent(new Event("input"));
    expect(visible().textContent).toContain("No matching document");
    visible().querySelector<HTMLButtonElement>(".empty button")!.click();
    expect(visible().querySelector(".document-card")).not.toBeNull();
  });
});
