// Records the game to a video file: picture scaled up 4x with hard pixels, plus sound.

const TYPES = ['video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];

/** Saves a file, as if it had been a link. */
export function download(file) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** Whether this device has a share sheet that takes files. */
export const canShare = (file) => !!navigator.canShare?.({ files: [file] });

export class Recorder {
  /** Whether this browser can do it at all. */
  static get able() { return typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream && TYPES.some((t) => MediaRecorder.isTypeSupported(t)); }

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

  /** Ends the recording. `done` is given the file, unless it is not wanted. */
  stop(done = download) {
    this.media.onstop = () => {
      const type = this.media.mimeType.split(';')[0];
      this.blob = new Blob(this.parts, { type });
      done?.(new File([this.blob], `heart-of-honor.${type.endsWith('mp4') ? 'mp4' : 'webm'}`, { type }));
    };
    this.media.stop();
    this.game.events.off('postrender', this.copy);
    this.sources?.forEach((n) => n.disconnect(this.tap));
    document.title = 'Heart of Honor';
  }
}
