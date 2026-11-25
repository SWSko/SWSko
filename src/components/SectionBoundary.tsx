import { Component, type ReactNode } from "react";

/** Zachytí chybu jednej sekcie, aby nezhodila celú stránku. */
export default class SectionBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: unknown) {
    console.error("Section failed", error);
  }
  override render() {
    if (this.state.failed) return this.props.fallback ?? null;
    return this.props.children;
  }
}
