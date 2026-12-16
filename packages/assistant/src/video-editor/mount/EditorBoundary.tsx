import { Component, type ReactNode } from 'react';

export const EDITOR_FAILED_TEST_ID = 'video-editor-failed';

type EditorBoundaryProps = Readonly<{ onError?: (error: unknown) => void; children: ReactNode }>;

export class EditorBoundary extends Component<EditorBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: Error): void {
    try {
      this.props.onError?.(error);
    } catch {
      return;
    }
  }

  render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" data-testid={EDITOR_FAILED_TEST_ID}>
        The editor stopped working. Reload the page to open it again.
      </div>
    );
  }
}
