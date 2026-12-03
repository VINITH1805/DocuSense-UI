import { SessionService } from './core/session.service';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';

@Component({
  selector: 'ds-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatIconModule],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  readonly session = inject(SessionService);
  readonly navigation = [
    { path: '/overview', label: 'Overview', icon: 'space_dashboard' },
    { path: '/documents', label: 'Documents', icon: 'folder_open' },
    { path: '/ask', label: 'Ask archive', icon: 'forum' }
  ];
  private readonly router = inject(Router);
  private readonly url = toSignal(this.router.events.pipe(
    filter(event => event instanceof NavigationEnd),
    map(event => event.urlAfterRedirects.split('?')[0])
  ), { initialValue: this.router.url });
  readonly page = computed(() => this.navigation.find(item => item.path === this.url())?.label ?? 'Ask archive');
}
