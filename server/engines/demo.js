// Demo engine: no AI, no cloud. Wraps the uploaded photos onto a 3D building
// shell (front/back/left/right walls + roof) that the client renders
// procedurally. Instant, free, and works offline — the placeholder until a
// real image-to-3D engine is connected.

export const demoEngine = {
  id: 'demo',

  describe() {
    return {
      id: 'demo',
      name: 'Photo Shell (demo)',
      available: true,
      note: 'Wraps your photos onto a 3D building shell. Instant and free — no AI reconstruction.',
    };
  },

  async generate(project) {
    const bySide = {};
    for (const photo of project.photos) {
      if (photo.side !== 'other' && !bySide[photo.side]) bySide[photo.side] = photo.url;
    }
    // If no sides were assigned, use the first photo as the front.
    if (Object.keys(bySide).length === 0 && project.photos.length > 0) {
      bySide.front = project.photos[0].url;
    }
    return {
      status: 'ready',
      model: {
        type: 'photobox',
        textures: bySide,
      },
    };
  },
};
