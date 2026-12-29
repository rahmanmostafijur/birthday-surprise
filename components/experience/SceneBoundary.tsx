'use client';

import { Component, type ReactNode } from 'react';

interface SceneBoundaryProps {
  /** Called when the 3D scene cannot be shown (e.g. a photo is missing or 3D fails to load). */
  onFail: () => void;
  children: ReactNode;
}

/** Catches failures in the 3D scene, so the loader can never hang forever. */
export class SceneBoundary extends Component<SceneBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: Error): void {
    console.error('The 3D scene failed; showing the simple version instead.', error);
    this.props.onFail();
  }

  render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}
