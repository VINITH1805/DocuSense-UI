import { Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { SessionService } from '../../core/session.service';

@Component({
  selector: 'ds-sign-in-page',
  imports: [MatIconModule],
  templateUrl: './sign-in-page.html',
  styleUrl: './sign-in-page.scss'
})
export class SignInPage {
  readonly session = inject(SessionService);

  showExample(passage: HTMLDetailsElement, heading: HTMLElement): void {
    passage.open = true;
    heading.focus({ preventScroll: true });
    const bounds = passage.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > document.documentElement.clientHeight) {
      passage.scrollIntoView({
  behavior: 'smooth',
  block: 'center',
  inline: 'nearest'
});
    }
  }
}
