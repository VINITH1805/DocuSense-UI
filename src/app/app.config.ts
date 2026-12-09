import { SessionService, workspaceRequest } from "./core/session.service";
import { provideHttpClient, withInterceptors } from "@angular/common/http";
import {
  ApplicationConfig,
  effect,
  inject,
  Injectable,
  provideZonelessChangeDetection,
  signal,
} from "@angular/core";
import {
  provideRouter,
  RouterStateSnapshot,
  TitleStrategy,
  withInMemoryScrolling,
} from "@angular/router";
import { Title } from "@angular/platform-browser";
import { routes } from "./app.routes";

@Injectable()
class WorkspaceTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly session = inject(SessionService);
  private readonly routeTitle = signal("DocuSense");

  constructor() {
    super();
    effect(() =>
      this.title.setTitle(
        this.session.state() === "member"
          ? this.routeTitle()
          : "Sign in · DocuSense",
      ),
    );
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.routeTitle.set(this.buildTitle(snapshot) ?? "DocuSense");
  }
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    { provide: TitleStrategy, useClass: WorkspaceTitleStrategy },
    provideHttpClient(withInterceptors([workspaceRequest])),
    provideRouter(
      routes,
      withInMemoryScrolling({ scrollPositionRestoration: "top" }),
    ),
  ],
};
