import { DocumentCount } from "./shared/document-count";
import { SignInPage } from "./pages/sign-in/sign-in-page";
import { SessionService } from "./core/session.service";
import { Component, computed, inject } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { MatMenuModule } from "@angular/material/menu";
import { MatIconModule } from "@angular/material/icon";
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from "@angular/router";
import { filter, map } from "rxjs";

@Component({
  selector: "ds-root",
  imports: [
    SignInPage,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatIconModule,
    MatMenuModule,
  ],
  templateUrl: "./app.html",
  styleUrl: "./app.scss",
})
export class App {
  readonly session = inject(SessionService);
  readonly initials = computed(() => {
    const words = this.session.name().trim().split(/\s+/);
    const first = Array.from(words[0])[0] ?? "";
    const last = words.length > 1 ? Array.from(words[words.length - 1])[0] : "";
    return (first + last).toLocaleUpperCase() || "•";
  });
  readonly navigation = [
    { path: "/overview", label: "Overview", icon: "space_dashboard" },
    { path: "/documents", label: "Documents", icon: "folder_open" },
    { path: "/ask", label: "Ask archive", icon: "forum" },
  ];
  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects.split("?")[0]),
    ),
    { initialValue: this.router.url },
  );
  readonly page = computed(
    () =>
      this.navigation.find((item) => item.path === this.url())?.label ??
      "Ask archive",
  );
}
