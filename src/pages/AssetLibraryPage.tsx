import React, { useMemo, useState } from 'react';
import { Download, Library, Trash2, Upload } from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import { AssetPreview, formatBytes } from '../components/AssetPreview';
import { triggerDownload } from '../services/mediaExport';
import type { MediaAssetCategory } from '../types/agency';

const CATS: ('all' | MediaAssetCategory)[] = [
  'all',
  'reference',
  'image',
  'video',
  'voice_recording',
  'music',
  'thumbnail',
  'final_render',
];

export const AssetLibraryPage: React.FC = () => {
  const { assets, projects, uploadAsset, deleteAsset, toast } = useAgency();
  const [cat, setCat] = useState<'all' | MediaAssetCategory>('all');
  const [projFilter, setProjFilter] = useState('all');

  const filtered = useMemo(() => {
    return assets.filter((a) => {
      const mC = cat === 'all' || a.category === cat;
      const mP = projFilter === 'all' || a.projectId === projFilter;
      return mC && mP;
    });
  }, [assets, cat, projFilter]);

  const totalBytes = assets.reduce((sum, a) => sum + a.sizeBytes, 0);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    for (const file of files) {
      const category: MediaAssetCategory = file.type.startsWith('video/')
        ? 'video'
        : file.type.startsWith('audio/')
          ? 'voice_recording'
          : 'image';
      await uploadAsset({
        file,
        name: file.name,
        mimeType: file.type,
        projectId: projFilter === 'all' ? projects[0]?.id ?? null : projFilter,
        category,
        source: 'uploaded',
      });
    }
    if (files.length > 0) toast(`Stored ${files.length} file(s) locally in IndexedDB.`, 'success');
  };

  return (
    <div className="stack gap-4 fade-in">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1>Asset Library</h1>
          <p className="page-subtitle">
            Local IndexedDB media vault ({assets.length} file(s) · {formatBytes(totalBytes)}). Private media never leaves your device without your consent.
          </p>
        </div>
        <label className="btn btn-primary" style={{ cursor: 'pointer' }}>
          <Upload size={16} /> Upload Media
          <input type="file" multiple accept="image/*,video/*,audio/*" hidden onChange={handleUpload} />
        </label>
      </div>

      <div className="tabs" style={{ marginBottom: 0 }}>
        {CATS.map((c) => (
          <button key={c} className={`tab-btn ${cat === c ? 'active' : ''}`} onClick={() => setCat(c)}>
            {c.replace('_', ' ')}
          </button>
        ))}
      </div>

      <select className="select" style={{ maxWidth: 280 }} value={projFilter} onChange={(e) => setProjFilter(e.target.value)}>
        <option value="all">All Projects</option>
        {projects.map((p) => (
          <option key={p.id} value={p.id}>{p.code} — {p.title}</option>
        ))}
      </select>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><Library size={22} /></div>
          <h3>No assets stored here yet</h3>
          <p style={{ fontSize: '0.82rem' }}>Upload footage, images, thumbnails, or record voiceovers inside the Recording Studio.</p>
        </div>
      ) : (
        <div className="grid-2">
          {filtered.map((asset) => {
            const proj = projects.find((p) => p.id === asset.projectId);
            return (
              <div key={asset.id} className="card stack gap-3">
                <AssetPreview asset={asset} style={{ width: '100%', maxHeight: 210, borderRadius: 10 }} />
                <div>
                  <strong style={{ fontSize: '0.86rem', wordBreak: 'break-all' }}>{asset.name}</strong>
                  <div className="row-wrap" style={{ marginTop: 5, gap: 6 }}>
                    <span className="badge badge-neutral">{asset.category.replace('_', ' ')}</span>
                    <span className="mono badge badge-neutral">{formatBytes(asset.sizeBytes)}</span>
                    {proj && <span className="mono badge badge-accent">{proj.code}</span>}
                  </div>
                </div>
                <div className="row gap-2">
                  <button
                    className="btn btn-secondary btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => triggerDownload(asset.name, asset.blob, asset.mimeType)}
                  >
                    <Download size={14} /> Download
                  </button>
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => {
                      if (window.confirm(`Delete "${asset.name}" from local vault?`)) deleteAsset(asset.id);
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
