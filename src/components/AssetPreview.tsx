import React, { useEffect, useState } from 'react';
import { FileAudio, FileImage, FileVideo } from 'lucide-react';
import type { MediaAsset } from '../types/agency';

export const AssetPreview: React.FC<{
  asset: MediaAsset;
  className?: string;
  style?: React.CSSProperties;
  controls?: boolean;
}> = ({ asset, className, style, controls = true }) => {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(asset.blob);
    setUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [asset.blob]);

  if (!url) return null;

  if (asset.mimeType.startsWith('image/')) {
    return <img src={url} alt={asset.name} className={className} style={{ objectFit: 'cover', ...style }} />;
  }
  if (asset.mimeType.startsWith('video/')) {
    return <video src={url} controls={controls} playsInline className={className} style={{ background: '#000', ...style }} />;
  }
  if (asset.mimeType.startsWith('audio/')) {
    return <audio src={url} controls={controls} className={className} style={{ width: '100%', ...style }} />;
  }

  const Icon = asset.category === 'video' ? FileVideo : asset.category === 'voice_recording' ? FileAudio : FileImage;
  return (
    <div className="row gap-2" style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', ...style }}>
      <Icon size={16} />
      <span>{asset.name}</span>
    </div>
  );
};

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
