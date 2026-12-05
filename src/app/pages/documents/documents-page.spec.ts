import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../../app.routes';
import { workspaceRequest } from '../../core/session.service';
import { DocumentsPage } from './documents-page';

const id = '1db04383-4628-42cb-a669-8ab0172cd88e';
const pending = { documentId: id, documentName: 'sample.pdf', status: 'Processing', chunkCount: 0, lastIndexedPage: 0 };
describe('Documents upload flow', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let page: DocumentsPage;
  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [
      provideRouter(routes), provideHttpClient(withInterceptors([workspaceRequest])), provideHttpClientTesting()
    ] });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
    page = await harness.navigateByUrl('/documents', DocumentsPage);
    http.expectOne('/api/documents').flush([]);
  });
  afterEach(() => { http.verify(); vi.useRealTimers(); });
  const pdf = () => new File(['%PDF-test'], 'sample.pdf', { type: 'application/pdf' });
  it('sends exactly one file, prevents duplicate submission and follows the catalogue to Ready', () => {
    vi.useFakeTimers();
    const input = harness.routeNativeElement!.querySelector('input[type=file]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: { item: () => pdf() } });
    input.dispatchEvent(new Event('change'));
    harness.detectChanges();
    const button = harness.routeNativeElement!.querySelector('.upload button') as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    button.click();
    button.click();
    const req = http.expectOne('/api/documents/upload');
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('X-DocuSense-Request')).toBe('1');
    expect(req.request.headers.has('Content-Type')).toBe(false);
    expect(Array.from(req.request.body.keys())).toEqual(['file']);
    expect(req.request.body.get('file').name).toBe('sample.pdf');
    req.flush({documentId: id, status: 'Processing'}, {status: 202, statusText: 'Accepted'});
    http.expectOne('/api/documents').flush([pending]);
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector('.document-card button:disabled')).toBeTruthy();
    vi.advanceTimersByTime(5000);
    http.expectOne('/api/documents').flush([{...pending, status:'Ready', chunkCount:1, lastIndexedPage:1}]);
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector('.document-card a')?.getAttribute('href')).toContain(id);
    vi.advanceTimersByTime(5000);
    http.expectNone('/api/documents');
  });
  it('rejects empty, wrong-type and oversized files locally', () => {
    for (const file of [new File([], 'empty.pdf'), new File(['hi'], 'notes.txt'),
      new File([new Uint8Array(5_000_001)], 'large.pdf')]) {
      page.catalogue.upload(file);
      expect(page.catalogue.uploadMessage()).toMatch(/Choose/);
    }
    http.expectNone('/api/documents/upload');
  });
  it('shows the saved indexing error and blocks a direct Ask link for a failed ID', async () => {
    page.catalogue.refresh();
    http.expectOne('/api/documents').flush([{...pending, status:'Failed', indexingError:'No extractable text.'}]);
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('No extractable text.');
    await harness.navigateByUrl('/ask?documentId=' + id);
    expect(harness.routeNativeElement!.querySelector('textarea')).toBeNull();
    http.expectNone('/api/ask');
  });
  it('handles an ambiguous upload response without repeating the POST', () => {
    page.catalogue.upload(pdf());
    http.expectOne('/api/documents/upload').flush({documentId:id},{status:503,statusText:'Unavailable'});
    expect(page.catalogue.uploadMessage()).toContain(id);
    expect(page.catalogue.uploading()).toBe(false);
    http.expectOne('/api/documents').flush([]);
    http.expectNone('/api/documents/upload');
  });
});
