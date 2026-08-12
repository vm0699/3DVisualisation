import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import Sidebar from './components/Sidebar.jsx';
import UploadPanel from './components/UploadPanel.jsx';
import Viewer from './components/Viewer.jsx';

export default function App() {
  const [projects, setProjects] = useState([]);
  const [engines, setEngines] = useState([]);
  const [currentId, setCurrentId] = useState(null);
  const [banner, setBanner] = useState(null); // { kind: 'info'|'error', text }
  const [generating, setGenerating] = useState(false);

  const current = projects.find((p) => p.id === currentId) || null;

  const refresh = useCallback(async () => {
    const list = await api.listProjects();
    setProjects(list);
    return list;
  }, []);

  useEffect(() => {
    refresh().then((list) => {
      if (list.length > 0) setCurrentId((id) => id ?? list[0].id);
    });
    api.listEngines().then(setEngines);
  }, [refresh]);

  const showBanner = (kind, text) => {
    setBanner({ kind, text });
    if (kind !== 'error') setTimeout(() => setBanner(null), 6000);
  };

  const handleCreate = async (name) => {
    const project = await api.createProject(name);
    await refresh();
    setCurrentId(project.id);
  };

  const handleDelete = async (id) => {
    await api.deleteProject(id);
    const list = await refresh();
    if (currentId === id) setCurrentId(list[0]?.id ?? null);
  };

  const handleUpload = async (file, side) => {
    try {
      await api.uploadPhoto(current.id, file, side);
      await refresh();
    } catch (err) {
      showBanner('error', `Upload failed: ${err.message}`);
    }
  };

  const handleDeletePhoto = async (photoId) => {
    await api.deletePhoto(current.id, photoId);
    await refresh();
  };

  const handleGenerate = async (engineId) => {
    setBanner(null);
    setGenerating(true);
    try {
      const result = await api.generate(current.id, engineId);
      if (result.status === 'unconfigured') {
        showBanner('error', result.message);
      } else if (result.status === 'ready') {
        showBanner('info', '3D model ready — drag to orbit, scroll to zoom.');
      }
      await refresh();
    } catch (err) {
      showBanner('error', `Generation failed: ${err.message}`);
      await refresh();
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="app">
      <Sidebar
        projects={projects}
        currentId={currentId}
        onSelect={setCurrentId}
        onCreate={handleCreate}
        onDelete={handleDelete}
      />
      <main className="main">
        {banner && (
          <div className={`banner banner-${banner.kind}`}>
            <span>{banner.text}</span>
            <button className="banner-close" onClick={() => setBanner(null)}>
              ×
            </button>
          </div>
        )}
        {current ? (
          <>
            <UploadPanel
              project={current}
              engines={engines}
              generating={generating}
              onUpload={handleUpload}
              onDeletePhoto={handleDeletePhoto}
              onGenerate={handleGenerate}
            />
            <div className="viewer-area">
              {current.model ? (
                <Viewer key={current.id + current.status} model={current.model} />
              ) : (
                <div className="viewer-empty">
                  <div className="viewer-empty-inner">
                    <h2>No 3D model yet</h2>
                    <p>
                      Upload photos of the building sides above, then press{' '}
                      <strong>Generate 3D</strong>.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="viewer-empty">
            <div className="viewer-empty-inner">
              <h1>SAVRO 3D Building Visualiser</h1>
              <p>Create a project on the left, upload building photos, and spin it in 3D.</p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
