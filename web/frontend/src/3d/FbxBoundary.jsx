import { Component } from "react";

/**
 * Catches FBXLoader / useLoader failures so a missing or HTML-404 model
 * cannot take down the whole React tree (white screen on Vercel).
 */
export default class FbxBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { err: false };
  }

  static getDerivedStateFromError() {
    return { err: true };
  }

  componentDidCatch(err) {
    console.warn("[3d] model load failed — using fallback", err?.message || err);
    this.props.onError?.(err);
  }

  render() {
    if (this.state.err) return this.props.fallback ?? null;
    return this.props.children;
  }
}
