import { setNativeSpeaker } from "../native";

export type SignalPayload =
  | { type: "offer"; sdp: string }
  | { type: "answer"; sdp: string }
  | { type: "ice"; candidate: RTCIceCandidateInit };

type Send = (targetUserId: string, payload: SignalPayload) => void;

/**
 * Full-mesh media for up to about six people.
 * An SFU session can replace this class later. It would keep the same methods,
 * and the server would still relay call:signal by target user id.
 */
export class MeshSession {
  private peers = new Map<string, RTCPeerConnection>();
  private pendingIce = new Map<string, RTCIceCandidateInit[]>();
  private queued: { from: string; payload: SignalPayload }[] = [];
  private local: MediaStream | null = null;
  private facing: "user" | "environment" = "user";
  private ready = false;
  private displayTrack: MediaStreamTrack | null = null;
  private sharing = false;
  private remoteCb: (userId: string, stream: MediaStream | null) => void = () => {};
  private localCb: (stream: MediaStream | null) => void = () => {};

  constructor(
    private iceServers: RTCIceServer[],
    private send: Send,
  ) {}

  onRemote(cb: (userId: string, stream: MediaStream | null) => void) {
    this.remoteCb = cb;
  }

  onLocal(cb: (stream: MediaStream | null) => void) {
    this.localCb = cb;
  }

  async open(kind: "voice" | "video") {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
      video: kind === "video" ? { facingMode: this.facing } : false,
    });
    this.local = stream;
    this.ready = true;
    this.localCb(stream);
    const waiting = this.queued.splice(0);
    for (const item of waiting) await this.handleSignal(item.from, item.payload);
    return stream;
  }

  async offer(peerId: string) {
    if (this.peers.get(peerId)?.localDescription) return;
    const pc = this.ensure(peerId);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    this.send(peerId, { type: "offer", sdp: offer.sdp ?? "" });
  }

  async handleSignal(from: string, payload: SignalPayload) {
    if (!this.ready) {
      this.queued.push({ from, payload });
      return;
    }
    const pc = this.ensure(from);
    if (payload.type === "offer") {
      await pc.setRemoteDescription({ type: "offer", sdp: payload.sdp });
      await this.flushIce(from, pc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.send(from, { type: "answer", sdp: answer.sdp ?? "" });
      return;
    }
    if (payload.type === "answer") {
      if (pc.signalingState === "have-local-offer") {
        await pc.setRemoteDescription({ type: "answer", sdp: payload.sdp });
        await this.flushIce(from, pc);
      }
      return;
    }
    if (!payload.candidate) return;
    if (!pc.remoteDescription) {
      const list = this.pendingIce.get(from) ?? [];
      list.push(payload.candidate);
      this.pendingIce.set(from, list);
      return;
    }
    try {
      await pc.addIceCandidate(payload.candidate);
    } catch {
      /* A late candidate after hang-up is harmless. */
    }
  }

  setMuted(muted: boolean) {
    this.local?.getAudioTracks().forEach((track) => {
      track.enabled = !muted;
    });
  }

  async setCamera(on: boolean) {
    const current = this.local?.getVideoTracks()[0];
    if (!on) {
      if (current) current.enabled = false;
      return;
    }
    if (current) {
      current.enabled = true;
      return;
    }
    await this.attachVideo(this.facing);
  }

  async switchCamera() {
    this.facing = this.facing === "user" ? "environment" : "user";
    await this.attachVideo(this.facing, true);
  }

  async setSpeaker(on: boolean) {
    if (await setNativeSpeaker(on)) return;
    const media = HTMLMediaElement.prototype as HTMLMediaElement & {
      setSinkId?: (id: string) => Promise<void>;
    };
    if (!media.setSinkId) return;
    const devices = await navigator.mediaDevices.enumerateDevices();
    const outputs = devices.filter((device) => device.kind === "audiooutput");
    const speaker = outputs.find((device) => /speaker/i.test(device.label));
    const sink = on ? speaker?.deviceId || "default" : "default";
    const elements = document.querySelectorAll<HTMLMediaElement & { setSinkId?: (id: string) => Promise<void> }>(
      "audio.remote",
    );
    await Promise.all([...elements].map((element) => element.setSinkId?.(sink)));
  }

  async shareDisplay() {
    const { prepareScreenShare } = await import("../native");
    await prepareScreenShare();
    if (!navigator.mediaDevices?.getDisplayMedia) throw new Error("This device cannot share the screen.");
    const display = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    const track = display.getVideoTracks()[0];
    if (!track) throw new Error("This device cannot share the screen.");
    this.displayTrack?.stop();
    this.displayTrack = track;
    this.sharing = true;
    await this.swapVideo(track, true);
    track.onended = () => {
      void this.restoreCamera();
    };
  }

  async restoreCamera() {
    if (!this.sharing && !this.displayTrack) return;
    this.sharing = false;
    const display = this.displayTrack;
    this.displayTrack = null;
    display?.stop();
    await this.attachVideo(this.facing, true);
    const { stopScreenShare } = await import("../native");
    await stopScreenShare();
  }

  hangup() {
    this.displayTrack?.stop();
    this.displayTrack = null;
    this.sharing = false;
    for (const pc of this.peers.values()) pc.close();
    this.peers.clear();
    this.pendingIce.clear();
    this.queued = [];
    this.local?.getTracks().forEach((track) => track.stop());
    this.local = null;
    this.ready = false;
    this.localCb(null);
  }

  private async swapVideo(track: MediaStreamTrack, stopPrevious: boolean) {
    if (!this.local) this.local = new MediaStream();
    const previous = this.local.getVideoTracks();
    for (const pc of this.peers.values()) {
      const sender = pc.getSenders().find((item) => item.track?.kind === "video");
      if (sender) await sender.replaceTrack(track);
      else pc.addTrack(track, this.local);
    }
    for (const old of previous) {
      this.local.removeTrack(old);
      if (stopPrevious) old.stop();
    }
    this.local.addTrack(track);
    this.localCb(new MediaStream(this.local.getTracks()));
  }

  private async attachVideo(facing: "user" | "environment", replace = false) {
    const extra = await navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { exact: facing } }, audio: false })
      .catch(() => navigator.mediaDevices.getUserMedia({ video: { facingMode: facing }, audio: false }));
    const track = extra.getVideoTracks()[0];
    if (!this.local) this.local = new MediaStream();
    const previous = this.local.getVideoTracks();
    for (const pc of this.peers.values()) {
      const sender = pc.getSenders().find((item) => item.track?.kind === "video");
      if (sender && replace) await sender.replaceTrack(track);
      else pc.addTrack(track, this.local);
    }
    for (const old of previous) {
      this.local.removeTrack(old);
      old.stop();
    }
    this.local.addTrack(track);
    this.localCb(new MediaStream(this.local.getTracks()));
  }

  private ensure(peerId: string) {
    const existing = this.peers.get(peerId);
    if (existing) return existing;
    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    this.peers.set(peerId, pc);
    for (const track of this.local?.getTracks() ?? []) pc.addTrack(track, this.local as MediaStream);
    pc.onicecandidate = (event) => {
      if (event.candidate) this.send(peerId, { type: "ice", candidate: event.candidate.toJSON() });
    };
    pc.ontrack = (event) => {
      const stream = event.streams[0] ?? new MediaStream([event.track]);
      this.remoteCb(peerId, stream);
    };
    return pc;
  }

  private async flushIce(peerId: string, pc: RTCPeerConnection) {
    const queued = this.pendingIce.get(peerId) ?? [];
    this.pendingIce.delete(peerId);
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(candidate);
      } catch {
        /* ignore */
      }
    }
  }
}

export function startRing() {
  const context = new AudioContext();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.frequency.value = 440;
  gain.gain.value = 0.0001;
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  let high = false;
  const timer = window.setInterval(() => {
    high = !high;
    const now = context.currentTime;
    oscillator.frequency.setValueAtTime(high ? 494 : 392, now);
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(high ? 0.045 : 0.0001, now);
  }, 700);
  return () => {
    window.clearInterval(timer);
    oscillator.stop();
    void context.close();
  };
}
