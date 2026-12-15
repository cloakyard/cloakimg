// ErrorBoundary.tsx — Unified render-error catch surface.
//
// One component covers the three distinct recovery shapes the app
// needs, selected via the `variant` prop:
//
//   • "modal" (default) — fixed full-screen sheet with error details,
//     Copy button, GitHub issue link, and a "Go to home" primary
//     action. The app-level catch-all in `main.tsx` uses this — it's
//     for unrecoverable failures where the safest option is to bounce
//     the user back to landing.
//
//   • "card" — absolute-inset card inside a positioned parent with up
//     to two configurable action buttons. UnifiedEditor wraps the
//     editor subtree in this so a render error inside a tool panel /
//     fabric internal / AI worker callback recovers in place ("Try
//     again" remounts the children) without dropping the user back
//     to landing. The retry-via-key-bump is built in: when the user
//     taps the primary action and no `onClick` is provided, the
//     boundary defaults to `defaultRetry` which bumps the children's
//     key.
//
//   • "silent" — renders null on error. Used for non-essential
//     subtrees (e.g. the AI consent host). A failure there shouldn't
//     blank out the rest of the editor; the next user-driven AI
//     interaction remounts the boundary's children with fresh state.
//
// Logging routes through `aiLog.error(subsystem, …)` so the
// `[ai] <subsystem>` prefix in the console groups failures by area
// (panel, consent, runtime, …). The "modal" variant also keeps the
// legacy `[CloakIMG] Unhandled render error` prefix that older bug
// reports may grep for.
//
// Built standalone (not via ModalFrame) because the boundary must
// keep working even if shared infrastructure is what threw.

import {
  Component,
  createRef,
  Fragment,
  type ErrorInfo,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { I } from "./icons";
import { GITHUB_NEW_ISSUE_URL } from "../constants/links";
import { aiLog } from "../editor/ai/log";

/** Subsystem tag for log routing. Mirrors the tag list in
 *  `editor/ai/log.ts` so each render-error log lands under the same
 *  console filter as the manual `aiLog.*` calls in that area. */
type Subsystem = "panel" | "consent" | "runtime" | "worker" | "segment" | "subjectMask" | "preview";

interface ActionConfig {
  label: string;
  icon?: ReactNode;
  /** Click handler. Omitted in card variant means "use the default
   *  retry behaviour" (bumps the retry key, remounts children). */
  onClick?: () => void;
}

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Presentation mode. Defaults to "modal" for back-compat with the
   *  app-level usage in main.tsx. */
  variant?: "modal" | "card" | "silent";
  /** Override for the surface title. */
  title?: string;
  /** Override for the body description. Falls back to a variant-
   *  appropriate default when omitted. */
  description?: string;
  /** Primary action button. In modal variant, omitting falls back to
   *  the legacy "Go to home" + window.location.assign('/'). In card
   *  variant, omitting falls back to a key-bump retry. Silent ignores
   *  this entirely. */
  primaryAction?: ActionConfig;
  /** Optional secondary action. Renders below primary in card variant
   *  and is ignored in modal (which already exposes Copy + GitHub).
   *  Silent ignores this entirely. */
  secondaryAction?: ActionConfig;
  /** Subsystem tag for aiLog routing. Defaults to "panel" — most
   *  editor render failures originate in a tool panel. */
  subsystem?: Subsystem;
}

interface ErrorBoundaryState {
  error: Error | null;
  componentStack: string;
  copied: boolean;
  /** Bumped on retry so React tears down + remounts the children
   *  fresh. Wrapped in a keyed Fragment in render() so toggling this
   *  is enough to re-run mount effects in the recovered subtree. */
  retryKey: number;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    error: null,
    componentStack: "",
    copied: false,
    retryKey: 0,
  };
  private primaryRef = createRef<HTMLButtonElement>();

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const subsystem = this.props.subsystem ?? "panel";
    const variant = this.props.variant ?? "modal";
    this.setState({ componentStack: info.componentStack ?? "" }, () => {
      window.requestAnimationFrame(() => this.primaryRef.current?.focus());
    });
    aiLog.error(subsystem, `${variant} boundary caught render error`, error, {
      componentStack: info.componentStack ?? "",
      variant,
    });
    // Preserve the legacy console prefix for the app-level catch so
    // existing bug reports referencing `[CloakIMG] Unhandled render
    // error` still grep-match.
    if (variant === "modal") {
      console.error("[CloakIMG] Unhandled render error:", error, info);
    }
  }

  componentDidUpdate(_: ErrorBoundaryProps, prev: ErrorBoundaryState) {
    if (!prev.error && this.state.error) {
      this.primaryRef.current?.focus();
    }
  }

  defaultGoHome = () => {
    this.setState({ error: null, componentStack: "", copied: false });
    // Navigate to the app root rather than reloading — if the error
    // was triggered by a route or query state, a plain reload would
    // re-throw.
    window.location.assign(`${window.location.origin}/`);
  };

  defaultRetry = () => {
    // Reset the error state and bump retryKey so the keyed Fragment
    // around children remounts the entire subtree. Most transient
    // render errors (a stale ref, a fabric race, an AI callback that
    // resolved against an unmounted tree) clear on remount.
    this.setState((prev) => ({
      error: null,
      componentStack: "",
      copied: false,
      retryKey: prev.retryKey + 1,
    }));
  };

  private handleRecoveryKey(event: KeyboardEvent<HTMLDivElement>, recover: () => void) {
    if (event.key === "Escape") {
      event.preventDefault();
      recover();
    } else if (event.key === "Tab") {
      const controls = event.currentTarget.querySelectorAll<HTMLElement>(
        'button:not(:disabled), a[href], [tabindex="0"]',
      );
      if (controls.length) {
        event.preventDefault();
        const current = Array.from(controls).indexOf(document.activeElement as HTMLElement);
        const next = (current + (event.shiftKey ? -1 : 1) + controls.length) % controls.length;
        controls[next]?.focus();
      }
    }
  }

  handleCopy = async () => {
    const payload = buildDetailsText(this.state.error, this.state.componentStack);
    try {
      await navigator.clipboard.writeText(payload);
      this.setState({ copied: true });
      window.setTimeout(() => this.setState({ copied: false }), 1800);
    } catch {
      // Clipboard denied — select the <pre> so the user can copy manually.
      const pre = document.getElementById("ci-error-details");
      if (pre) {
        const range = document.createRange();
        range.selectNodeContents(pre);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
    }
  };

  render() {
    const { error, componentStack, copied, retryKey } = this.state;
    const variant = this.props.variant ?? "modal";

    if (!error) {
      // Wrapping in a keyed Fragment lets the retry handler remount
      // the entire subtree by bumping retryKey. Without this, React
      // would reconcile against the existing tree and a sticky error
      // state would re-fire immediately on the next render.
      return <Fragment key={retryKey}>{this.props.children}</Fragment>;
    }

    if (variant === "silent") {
      // Render nothing — the rest of the page stays mounted. The next
      // user-driven interaction (panel re-mount, scope toggle) will
      // remount the boundary's children with fresh state.
      return null;
    }

    if (variant === "card") return this.renderCard(error);
    return this.renderModal(error, componentStack, copied);
  }

  private renderCard(error: Error): ReactNode {
    // Card variant: small recovery surface positioned absolutely
    // inside a positioned parent (UnifiedEditor's <main>). Two action
    // slots — primary defaults to "Try again" (key bump), secondary
    // is whatever the caller passes (typically "Back to start").
    const primary = this.props.primaryAction;
    const primaryOnClick = primary?.onClick ?? this.defaultRetry;
    const primaryLabel = primary?.label ?? "Try again";
    const primaryIcon = primary?.icon ?? <I.Refresh size={14} />;

    const secondary = this.props.secondaryAction;
    const title = this.props.title ?? "The editor hit a snag";
    const description =
      this.props.description ??
      "Your image is still on this device — nothing was uploaded. Try the action again, or head back to start to pick a fresh image.";

    return (
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="cloak-eb-title"
        aria-describedby="cloak-eb-description"
        onKeyDown={(event) => this.handleRecoveryKey(event, primaryOnClick)}
        className="air-modal-viewport cloak-modal-root"
        style={{ background: "var(--air-scrim)" }}
      >
        <div className="cloak-dialog flex-col">
          <div className="cloak-dialog__header">
            <span className="cloak-dialog__icon">
              <I.Triangle size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="cloak-dialog__eyebrow">Recovery / local session</p>
              <h2 id="cloak-eb-title" className="cloak-dialog__title">
                {title}
              </h2>
            </div>
          </div>
          <div className="air-scroll cloak-dialog__body">
            <p id="cloak-eb-description" className="cloak-dialog__description">
              {description}
            </p>
            {error.message && (
              <div
                tabIndex={0}
                aria-label="Error details"
                className="tabular-nums mt-2 max-h-20 overflow-auto rounded-md border border-border-soft bg-page-bg px-2.5 py-1.5 text-left text-[0.8125rem] wrap-break-word text-text-muted"
              >
                {error.message}
              </div>
            )}
          </div>
          <div className="cloak-dialog__footer">
            {secondary && (
              <button
                type="button"
                onClick={secondary.onClick ?? this.defaultRetry}
                className="air-button img-control--compact justify-center"
              >
                {secondary.icon}
                {secondary.label}
              </button>
            )}
            <button
              ref={this.primaryRef}
              type="button"
              onClick={primaryOnClick}
              className="air-button air-button--primary img-control--compact justify-center"
            >
              {primaryIcon}
              {primaryLabel}
            </button>
          </div>
        </div>
      </div>
    );
  }

  private renderModal(error: Error, componentStack: string, copied: boolean): ReactNode {
    // Modal variant: fixed full-screen sheet. Default primary is "Go
    // to home"; callers can override but typically don't.
    const details = buildDetailsText(error, componentStack);
    const issueUrl = buildGithubIssueUrl(error, componentStack);
    const title = this.props.title ?? "Something broke unexpectedly";
    const primary = this.props.primaryAction;
    const primaryOnClick = primary?.onClick ?? this.defaultGoHome;
    const primaryLabel = primary?.label ?? "Go to home";
    const primaryIcon = primary?.icon ?? <I.Refresh size={14} />;

    return (
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="ci-error-title"
        aria-describedby="ci-error-description"
        onKeyDown={(event) => this.handleRecoveryKey(event, primaryOnClick)}
        className="air-modal-viewport cloak-modal-root"
        style={{ background: "var(--air-scrim)" }}
      >
        <div className="cloak-dialog flex-col">
          <div className="cloak-dialog__header">
            <span className="cloak-dialog__icon h-11 w-11">
              <I.AlertTriangle size={20} stroke={2.25} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="cloak-dialog__eyebrow">Recovery / local session</p>
              <h2 id="ci-error-title" className="cloak-dialog__title">
                {title}
              </h2>
            </div>
          </div>

          <div className="air-scroll cloak-dialog__body flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
            <p id="ci-error-description" className="cloak-dialog__description">
              Your image is still on this device — nothing was uploaded. Send the details below and
              we'll fix the bug.
            </p>
            <div className="flex shrink-0 items-center justify-between gap-2">
              <span className="t-eyebrow text-[0.8125rem] text-text-muted">Error details</span>
              <button
                type="button"
                onClick={this.handleCopy}
                aria-label="Copy error details"
                className="air-button img-control--compact"
              >
                {copied ? (
                  <>
                    <I.Check size={13} className="text-text" />
                    Copied
                  </>
                ) : (
                  <>
                    <I.Copy size={13} />
                    Copy
                  </>
                )}
              </button>
            </div>
            <pre
              id="ci-error-details"
              tabIndex={0}
              aria-label="Error details"
              className="tabular-nums m-0 rounded-md border border-border-soft bg-page-bg p-3 text-[0.8125rem] leading-[1.55] break-words whitespace-pre-wrap text-text"
            >
              {details}
            </pre>
          </div>

          <div className="cloak-dialog__footer flex-col-reverse sm:flex-row">
            <a
              href={issueUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="air-button img-control--compact justify-center"
            >
              <I.Github size={14} />
              Report on GitHub
            </a>
            <button
              ref={this.primaryRef}
              type="button"
              onClick={primaryOnClick}
              className="air-button air-button--primary img-control--compact justify-center"
            >
              {primaryIcon}
              {primaryLabel}
            </button>
          </div>
        </div>
      </div>
    );
  }
}

function buildDetailsText(error: Error | null, componentStack: string): string {
  if (!error) return "";
  const parts = [
    `Message: ${error.message || "(no message)"}`,
    error.name ? `Name:    ${error.name}` : "",
    `Where:   ${window.location.pathname}${window.location.search}`,
    `When:    ${new Date().toISOString()}`,
    `Agent:   ${navigator.userAgent}`,
    "",
    "Stack:",
    error.stack ?? "(no stack)",
  ];
  if (componentStack.trim()) {
    parts.push("", "Component stack:", componentStack.trim());
  }
  return parts.filter((line) => line !== "").join("\n");
}

function buildGithubIssueUrl(error: Error | null, componentStack: string): string {
  const summary = (error?.message ?? "Unknown error").replace(/\s+/g, " ").slice(0, 110);
  const title = `[bug] ${summary}`;
  const body = [
    "## What happened",
    "_What were you doing when this error appeared (which tool, which file format, etc.)?_",
    "",
    "## Error details",
    "```",
    buildDetailsText(error, componentStack),
    "```",
  ].join("\n");
  const params = new URLSearchParams({ title, body, labels: "bug" });
  return `${GITHUB_NEW_ISSUE_URL}?${params.toString()}`;
}
