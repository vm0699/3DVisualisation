import { useRef, useState } from 'react';

const SIDES = [
  { id: 'front', label: 'Front' },
  { id: 'right', label: 'Right' },
  { id: 'back', label: 'Back' },
  { id: 'left', label: 'Left' },
];

function SideSlot({ side, photo, onUpload, onDeletePhoto }) {
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);

  const pick = (files) => {
    const file = files?.[0];
    if (file && file.type.startsWith('image/')) onUpload(file, side.id);
  };

  return (
    <div
      className={`side-slot ${photo ? 'filled' : ''} ${dragOver ? 'dragover' : ''}`}
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        pick(e.dataTransfer.files);
      }}
      title={photo ? 'Click to replace photo' : 'Click or drop a photo'}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          pick(e.target.files);
          e.target.value = '';
        }}
      />
      {photo ? (
        <>
          <img src={photo.url} alt={side.label} />
          <button
            className="slot-remove"
            title="Remove photo"
            onClick={(e) => {
              e.stopPropagation();
              onDeletePhoto(photo.id);
            }}
          >
            ×
          </button>
        </>
      ) : (
        <div className="slot-hint">＋</div>
      )}
      <div className="slot-label">{side.label}</div>
    </div>
  );
}

export default function UploadPanel({
  project,
  engines,
  generating,
  onUpload,
  onDeletePhoto,
  onGenerate,
}) {
  const [engineId, setEngineId] = useState('demo');
  const photosBySide = Object.fromEntries(project.photos.map((p) => [p.side, p]));
  const engine = engines.find((e) => e.id === engineId);
  const canGenerate = project.photos.length > 0 && !generating;

  return (
    <div className="upload-panel">
      <div className="upload-slots">
        {SIDES.map((side) => (
          <SideSlot
            key={side.id}
            side={side}
            photo={photosBySide[side.id]}
            onUpload={onUpload}
            onDeletePhoto={onDeletePhoto}
          />
        ))}
      </div>
      <div className="generate-box">
        <label className="engine-label">
          3D engine
          <select value={engineId} onChange={(e) => setEngineId(e.target.value)}>
            {engines.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
                {e.available ? '' : ' — needs setup'}
              </option>
            ))}
          </select>
        </label>
        {engine && <div className="engine-note">{engine.note}</div>}
        <button
          className="generate-btn"
          disabled={!canGenerate}
          onClick={() => onGenerate(engineId)}
        >
          {generating ? 'Generating…' : project.model ? 'Regenerate 3D' : 'Generate 3D'}
        </button>
      </div>
    </div>
  );
}
