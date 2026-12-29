import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  /** Changing this value (e.g. the current pathname) resets the boundary. */
  resetKey?: string;
}

interface State {
  hasError: boolean;
}

/**
 * Contains render errors of a single page so the whole app never falls back to
 * the root "This page didn't load" screen. Shows a friendly, localized message
 * and lets the user retry without a full reload.
 */
export class PageErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidUpdate(prev: Props) {
    if (prev.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(error: unknown) {
    console.error("[PageErrorBoundary]", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center text-center">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Não foi possível carregar esta página
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Ocorreu um problema ao exibir estes dados. Tente novamente ou volte
            para a Dashboard.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button
              onClick={() => this.setState({ hasError: false })}
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Tentar novamente
            </button>
            <a
              href="/dashboard"
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
            >
              Ir para a Dashboard
            </a>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
