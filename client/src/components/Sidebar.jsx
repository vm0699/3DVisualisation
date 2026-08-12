import { useState } from 'react';

export default function Sidebar({ projects, currentId, onSelect, onCreate, onDelete }) {
  const [name, setName] = useState('');

  const submit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate(name.trim());
    setName('');
  };

  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand-mark">◆</span> SAVRO&nbsp;3D
      </div>
      <form className="new-project" onSubmit={submit}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New building name…"
        />
        <button type="submit" title="Create project">
          +
        </button>
      </form>
      <div className="project-list">
        {projects.map((p) => (
          <div
            key={p.id}
            className={`project-item ${p.id === currentId ? 'active' : ''}`}
            onClick={() => onSelect(p.id)}
          >
            <div className="project-item-body">
              <div className="project-name">{p.name}</div>
              <div className="project-meta">
                {p.photos.length} photo{p.photos.length === 1 ? '' : 's'} ·{' '}
                <span className={`status status-${p.status}`}>{p.status}</span>
              </div>
            </div>
            <button
              className="project-delete"
              title="Delete project"
              onClick={(e) => {
                e.stopPropagation();
                if (confirm(`Delete "${p.name}"?`)) onDelete(p.id);
              }}
            >
              🗑
            </button>
          </div>
        ))}
        {projects.length === 0 && <div className="project-empty">No projects yet</div>}
      </div>
      <div className="sidebar-foot">
        v0.2 · demo engine active
        <br />
        local GPU engine: see local-triposr/README.md
        <br />
        cloud AI engines: add API key in server/.env
      </div>
    </aside>
  );
}
