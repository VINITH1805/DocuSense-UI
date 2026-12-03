import { Routes } from '@angular/router';
import { AskPage } from './pages/ask/ask-page';
import { DocumentsPage } from './pages/documents/documents-page';
import { OverviewPage } from './pages/overview/overview-page';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'ask' },
  { path: 'overview', component: OverviewPage, title: 'Overview · DocuSense' },
  { path: 'documents', component: DocumentsPage, title: 'Documents · DocuSense' },
  { path: 'ask', component: AskPage, title: 'Ask archive · DocuSense' },
  { path: '**', redirectTo: 'ask' }
];
