import {
  HttpClient,
  HttpErrorResponse,
  HttpInterceptorFn,
} from "@angular/common/http";
import { Injectable, inject, signal } from "@angular/core";
import { tap } from "rxjs";

const sessionUrl = "/api/auth/session";

export const workspaceRequest: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith("/api/")) return next(request);
  const outbound =
    request.method === "GET"
      ? request
      : request.clone({ setHeaders: { "X-DocuSense-Request": "1" } });
  return next(outbound).pipe(
    tap({
      error: (err) => {
        if (
          err instanceof HttpErrorResponse &&
          err.status === 401 &&
          request.url !== sessionUrl &&
          request.url !== "/api/auth/me"
        ) {
          window.location.reload();
        }
      },
    }),
  );
};

@Injectable({ providedIn: "root" })
export class SessionService {
  private readonly http = inject(HttpClient);
  readonly state = signal<"loading" | "guest" | "member" | "error">("loading");
  readonly name = signal("");
  readonly message = signal("");

  constructor() {
    this.load();
    window.addEventListener("storage", (event) => {
      if (event.key === "docusense-signout") window.location.reload();
    });
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) window.location.reload();
    });
  }

  load(): void {
    this.state.set("loading");
    this.http
      .get<{ authenticated: boolean; name?: string | null }>(sessionUrl)
      .subscribe({
        next: (session) => {
          if (session?.authenticated === true) {
            this.name.set(session.name || "My account");
            this.state.set("member");
          } else if (session?.authenticated === false) {
            this.name.set("");
            this.state.set("guest");
          } else {
            this.state.set("error");
          }
        },
        error: () => this.state.set("error"),
      });
  }

  logout(): void {
    this.http.post<void>("/api/auth/logout", {}).subscribe({
      next: () => {
        try {
          localStorage.setItem("docusense-signout", String(Date.now()));
        } finally {
          window.location.replace("/");
        }
      },
      error: () => this.message.set("Sign-out failed. Please try again."),
    });
  }
}
