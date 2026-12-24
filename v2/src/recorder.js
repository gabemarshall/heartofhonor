// Records the game to a video file: picture scaled up 4x with hard pixels, plus sound.

const TYPES = ['video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];

export class Recorder {
  constructor(game, sfx) {
    this.game = game;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1280;
    this.canvas.height = 720;
    const c = this.canvas.getContext('2d');
    c.imageSmoothingEnabled = false;
    this.copy = () => c.drawImage(game.canvas, 0, 0, 1280, 720);
    this.copy();
    game.events.on('postrender', this.copy);

    const stream = this.canvas.captureStream(60);
    const { sound } = game;
    if (sound.context) {
      this.tap = sound.context.createMediaStreamDestination();
      this.sources = [sound.masterVolumeNode, sfx.bus].filter(Boolean);
      this.sources.forEach((n) => n.connect(this.tap));
      stream.addTrack(this.tap.stream.getAudioTracks()[0]);
    }
    const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    this.media = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 12_000_000 });
    this.parts = [];
    this.media.ondataavailable = (e) => e.data.size && this.parts.push(e.data);
    this.media.start(1000);
    document.title = '● Recording: Heart of Honor';
  }

  /** Ends the recording; `save` downloads it. */
  stop(save = true) {
    this.media.onstop = () => {
      const type = this.media.mimeType.split(';')[0];
      this.blob = new Blob(this.parts, { type });
      if (!save) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(this.blob);
      link.download = `heart-of-honor.${type.endsWith('mp4') ? 'mp4' : 'webm'}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    };
    this.media.stop();
    this.game.events.off('postrender', this.copy);
    this.sources?.forEach((n) => n.disconnect(this.tap));
    document.title = 'Heart of Honor';
  }
}
