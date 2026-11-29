import {Component, useState, type ReactNode} from 'react';
import {Box} from 'lucide-react';

/** Püüab 3D-tüki laadimise ja WebGL-i käivitamise vead; vanem lülitub `onFail` peale staatilisele pildile. */
export class ViewBoundary extends Component<{onFail: () => void; children: ReactNode}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() { return {failed: true}; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** Staatiline varupilt 1600 × 1000. Kui fail puudub, jääb nähtavale raami paberiruudustik. */
export function FallbackImage({src, alt, eager = false}: {src: string; alt: string; eager?: boolean}) {
  const [missing, setMissing] = useState(false);
  if (missing) return null;
  return (
    <img
      className="view-fallback__img" src={src} alt={alt} width={1600} height={1000}
      loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false}
      onError={() => setMissing(true)}
    />
  );
}

export function Enable3DButton({onClick, className = ''}: {onClick: () => void; className?: string}) {
  return (
    <button type="button" className={`view-3d-btn ${className}`} onClick={onClick}>
      <Box size={15} aria-hidden="true" /> Lülita 3D sisse
    </button>
  );
}
