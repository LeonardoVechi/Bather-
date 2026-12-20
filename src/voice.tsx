import React, { useState, useRef, useEffect } from "react";
import { Mic, MicOff, Phone, PhoneOff, Volume2 } from "lucide-react";
import type { Options, Peer } from "./game";
import { locationAt } from "./map";
import type { Room } from "livekit-client";
import { VideoPanel } from "./video";

export type Participant = {
  presenting: boolean;
  camera: boolean;
  name: string;
  uid: string;
  ready: boolean;
  muted: boolean;
};
type Joined = {
  event: "joined";
  id: string;
  uid: string;
  members: Participant[];
  url?: string;
  token?: string;
};
type Invite = {
  event: "incoming" | "outgoing";
  name: string;
  group?: Participant[];
};
export type VoiceMessage =
  | { event: "presentation"; id: string; granted: boolean }
  | Joined
  | Invite
  | { event: "members"; id: string; members: Participant[] }
  | {
      event: "signal";
      id: string;
      from: string;
      signal: RTCSessionDescriptionInit;
    }
  | { event: "end" | "cancel" | "error"; reason: string };
type Level = {
  source: MediaStreamAudioSourceNode;
  meter: AnalyserNode;
  volume: GainNode;
  element?: HTMLAudioElement;
};

export class AudioCall {
  screens = new Map<string, MediaStreamTrack>();
  display?: MediaStreamTrack;
  private pendingDisplay?: MediaStreamTrack;
  private claimTimer?: number;
  volumes = new Map<string, number>();
  resumeMuted = false;
  screenSound?: MediaStreamTrack;
  private pendingSound?: MediaStreamTrack;
  private soundChannel(pc: RTCPeerConnection) {
    return pc
      .getTransceivers()
      .filter((t) => t.receiver.track.kind === "audio")[1];
  }
  screenQuality = 0;
  screenConstraints(): MediaTrackConstraints {
    return {
      height: this.screenQuality
        ? { ideal: this.screenQuality, max: this.screenQuality }
        : undefined,
      frameRate: { ideal: 15, max: 30 },
    };
  }
  async share(sound = false) {
    if (this.closed || this.pendingDisplay || this.display) return;
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: this.screenConstraints(),
      audio: sound,
    });
    const track = stream.getVideoTracks()[0];
    if (
      this.closed ||
      this.pendingDisplay ||
      this.display ||
      track.readyState === "ended"
    ) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    this.pendingSound = stream.getAudioTracks()[0];
    if (sound && !this.pendingSound)
      this.options.message?.("O navegador não forneceu áudio da tela.");
    this.pendingDisplay = track;
    track.onended = () => {
      if (track === this.display || track === this.pendingDisplay)
        this.stopShare();
    };
    this.claimTimer = window.setTimeout(() => this.stopShare(), 8000);
    this.send("present", { value: true });
  }
  async granted(allowed: boolean) {
    const track = this.pendingDisplay;
    if (!track || this.closed || !this.group) return;
    clearTimeout(this.claimTimer);
    if (!allowed) {
      this.stopShare();
      this.options.message?.("Outra pessoa já está apresentando.");
      return;
    }
    this.pendingDisplay = undefined;
    this.display = track;
    this.screenSound = this.pendingSound;
    this.pendingSound = undefined;
    this.screens.set(this.group.uid, track);
    this.changed();
    try {
      if (this.live) {
        const { Track } = await import("livekit-client");
        if (this.display === track)
          await this.live.localParticipant.publishTrack(track, {
            source: Track.Source.ScreenShare,
          });
        if (this.screenSound && this.display === track)
          await this.live.localParticipant.publishTrack(this.screenSound, {
            source: Track.Source.ScreenShareAudio,
          });
      } else {
        await Promise.all(
          [...this.links.values()].map((pc) =>
            Promise.all([
              this.screenChannel(pc)?.sender.replaceTrack(track),
              this.soundChannel(pc)?.sender.replaceTrack(
                this.screenSound ?? null,
              ),
            ]),
          ),
        );
      }
    } catch {
      if (this.display === track) {
        this.stopShare();
        this.options.message?.("Não foi possível transmitir a tela.");
      }
    }
  }
  private screenChannel(pc: RTCPeerConnection) {
    return pc
      .getTransceivers()
      .filter((t) => t.receiver.track.kind === "video")[1];
  }
  stopShare() {
    clearTimeout(this.claimTimer);
    this.pendingSound?.stop();
    this.pendingSound = undefined;
    const sound = this.screenSound;
    this.screenSound = undefined;
    sound?.stop();
    if (sound && !this.closed) {
      if (this.live)
        void this.live.localParticipant.unpublishTrack(sound).catch(() => {});
      else
        for (const pc of this.links.values())
          void this.soundChannel(pc)
            ?.sender.replaceTrack(null)
            .catch(() => {});
    }
    this.pendingDisplay?.stop();
    this.pendingDisplay = undefined;
    const track = this.display;
    this.display = undefined;
    track?.stop();
    if (this.group) this.screens.delete(this.group.uid);
    if (track && !this.closed) {
      if (this.live)
        void this.live.localParticipant.unpublishTrack(track).catch(() => {});
      else
        for (const pc of this.links.values())
          void this.screenChannel(pc)
            ?.sender.replaceTrack(null)
            .catch(() => {});
    }
    if (!this.closed) {
      this.send("present", { value: false });
      this.changed();
    }
  }
  camera?: MediaStreamTrack;
  videos = new Map<string, MediaStreamTrack>();
  changed = () => {};
  async changeDevice(kind: "audio" | "video", deviceId?: string, off = false) {
    const g = this.group;
    if (!g || this.closed) return;
    const video = kind === "video";
    const previous = video ? this.camera : this.mic;
    const device = deviceId ? { deviceId: { exact: deviceId } } : {};
    let track: MediaStreamTrack | undefined;
    const replacements: RTCRtpSender[] = [];
    try {
      if (!off) {
        const input = await navigator.mediaDevices.getUserMedia(
          video
            ? {
                video: {
                  ...device,
                  width: { ideal: 640 },
                  height: { ideal: 360 },
                  frameRate: { ideal: 24, max: 30 },
                },
                audio: false,
              }
            : {
                audio: {
                  ...device,
                  echoCancellation: true,
                  noiseSuppression: true,
                  autoGainControl: true,
                },
                video: false,
              },
        );
        track = input.getTracks()[0];
        if (this.closed) {
          track.stop();
          return;
        }
        if (!video) track.enabled = this.mic?.enabled ?? false;
      } else previous?.stop();
      if (this.live) {
        const { Track } = await import("livekit-client");
        if (this.closed) {
          track?.stop();
          return;
        }
        const local = this.live.localParticipant;
        const source = video ? Track.Source.Camera : Track.Source.Microphone;
        const published = local.getTrackPublication(source)?.track;
        if (!track && published) await local.unpublishTrack(published);
        else if (track && published) await published.replaceTrack(track);
        else if (track) await local.publishTrack(track, { source });
      } else {
        for (const pc of this.links.values()) {
          const sender = pc
            .getTransceivers()
            .find((t) => t.receiver.track.kind === kind)?.sender;
          if (!sender || pc.connectionState === "closed") continue;
          await sender.replaceTrack(track ?? null);
          replacements.push(sender);
        }
      }
    } catch (e) {
      track?.stop();
      if (!off) {
        await Promise.allSettled(
          replacements.map((s) => s.replaceTrack(previous ?? null)),
        );
        throw e;
      }
    }
    if (this.closed) {
      track?.stop();
      return;
    }
    previous?.stop();
    if (video) {
      this.camera = track;
      if (track) {
        track.onended = () => {
          if (this.camera === track)
            this.options.message?.(
              "Câmera desconectada. O áudio continua ativo.",
            );
          if (this.camera === track)
            void this.changeDevice("video", undefined, true);
        };
        this.videos.set(g.uid, track);
      } else this.videos.delete(g.uid);
      this.send("camera", { value: !!track });
    } else if (track) {
      track.enabled = this.mic?.enabled ?? false;
      this.mic = track;
      track.onended = () => this.lostMic(track);
      this.attach(g.uid, track);
    }
    this.changed();
  }
  ctx = new AudioContext();
  group?: Joined;
  mic?: MediaStreamTrack;
  live?: Room;
  closed = false;
  links = new Map<string, RTCPeerConnection>();
  audio = new Map<string, Level>();
  connected(count: number) {
    return (
      [...this.audio.keys()].filter((k) => !k.startsWith("screen:")).length ===
        count &&
      this.ctx.state === "running" &&
      [...this.links.values()].every((pc) => pc.connectionState === "connected")
    );
  }
  constructor(
    public options: Options,
    public failure: (msg: string) => void,
  ) {
    void this.ctx.resume();
  }
  send(op: string, fields: object = {}) {
    if (!this.closed)
      this.options.emit?.({ type: "voice", op, id: this.group?.id, ...fields });
  }
  remove(uid: string) {
    const a = this.audio.get(uid);
    if (a) {
      a.source.disconnect();
      a.meter.disconnect();
      a.volume.disconnect();
      if (a.element) a.element.srcObject = null;
      this.audio.delete(uid);
    }
  }
  attach(uid: string, track: MediaStreamTrack, screen = false) {
    if (
      track.kind === "video" &&
      !this.closed &&
      this.group?.members.some((m) => m.uid === uid)
    ) {
      const tracks = screen ? this.screens : this.videos;
      tracks.set(uid, track);
      track.onended = () => {
        if (tracks.get(uid) === track) {
          tracks.delete(uid);
          this.changed();
        }
      };
      this.changed();
      return;
    }
    if (
      this.closed ||
      track.kind !== "audio" ||
      !this.group?.members.some((m) => m.uid === uid)
    )
      return;
    if (screen) uid = "screen:" + uid;
    this.remove(uid);
    const stream = new MediaStream([track]);
    const source = this.ctx.createMediaStreamSource(stream),
      meter = this.ctx.createAnalyser(),
      volume = this.ctx.createGain();
    meter.fftSize = 512;
    source.connect(meter);
    const level: Level = { source, meter, volume };
    if (uid !== this.group.uid) {
      // Chromium needs a media sink to start pulling remote WebRTC frames.
      const el = new Audio();
      el.muted = true;
      el.srcObject = stream;
      el.autoplay = true;
      level.element = el;
      volume.gain.value = 0;
      meter.connect(volume).connect(this.ctx.destination);
    }
    this.audio.set(uid, level);
  }
  lostMic(track: MediaStreamTrack) {
    if (this.closed || this.mic !== track) return;
    this.options.message?.(
      "Microfone desconectado. Selecione outro em Dispositivos.",
    );
    this.changed();
  }
  async start(group: Joined) {
    this.group = group;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: localStorage.batherMic
            ? { ideal: localStorage.batherMic }
            : undefined,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      const mic = stream.getAudioTracks()[0];
      if (this.closed) {
        mic.stop();
        return;
      }
      if (this.resumeMuted) {
        mic.enabled = false;
        this.send("mute", { value: true });
      }
      this.mic = mic;
      mic.onended = () => this.lostMic(mic);
      this.attach(group.uid, mic);
      if (group.url && group.token) {
        const { Room, RoomEvent, Track } = await import("livekit-client");
        if (this.closed) return;
        const live = (this.live = new Room());
        live.on(RoomEvent.TrackSubscribed, (track, pub, p) =>
          this.attach(
            p.identity,
            track.mediaStreamTrack,
            pub.source === Track.Source.ScreenShare ||
              pub.source === Track.Source.ScreenShareAudio,
          ),
        );
        live.on(RoomEvent.TrackUnsubscribed, (track, pub, p) => {
          if (pub.source === Track.Source.ScreenShareAudio)
            this.remove("screen:" + p.identity);
          if (this.screens.get(p.identity) === track.mediaStreamTrack) {
            this.screens.delete(p.identity);
            this.changed();
          }
          if (this.videos.get(p.identity) === track.mediaStreamTrack) {
            this.videos.delete(p.identity);
            this.changed();
          }
        });
        live.on(RoomEvent.Disconnected, () => {
          if (!this.closed) this.failure("LiveKit desconectado.");
        });
        await live.connect(group.url, group.token);
        if (this.closed) {
          await live.disconnect();
          return;
        }
        await live.localParticipant.publishTrack(mic, {
          source: Track.Source.Microphone,
        });
      }
      this.send("ready");
    } catch (e) {
      if (!this.closed)
        this.failure(
          this.mic
            ? "Falha ao conectar ao servidor de áudio."
            : (e as Error).name === "NotAllowedError"
              ? "Permita o microfone no navegador e tente de novo."
              : "Microfone indisponível. Verifique o dispositivo e o HTTPS.",
        );
    }
  }
  update(members: Participant[]) {
    const g = this.group;
    if (!g) return;
    g.members = members;
    for (const uid of new Set([
      ...this.audio.keys(),
      ...this.links.keys(),
      ...this.videos.keys(),
      ...this.screens.keys(),
    ]))
      if (!members.some((m) => m.uid === uid.replace(/^screen:/, ""))) {
        this.remove(uid);
        this.videos.delete(uid);
        this.screens.delete(uid);
        this.links.get(uid)?.close();
        this.links.delete(uid);
      }
    if (g.url || !this.mic || !members.find((m) => m.uid === g.uid)?.ready)
      return;
    for (const m of members) {
      if (!m.ready || m.uid === g.uid || this.links.has(m.uid)) continue;
      const pc = new RTCPeerConnection({ iceServers: [] });
      this.links.set(m.uid, pc);
      pc.ontrack = (e) => {
        if (this.links.get(m.uid) === pc)
          this.attach(
            m.uid,
            e.track,
            this.screenChannel(pc) === e.transceiver ||
              this.soundChannel(pc) === e.transceiver,
          );
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" && !this.closed)
          this.failure("Falha na conexão de voz. Verifique a rede local.");
      };
      pc.addTrack(this.mic);
      if (g.uid < m.uid) {
        // Reserve video without asking for camera permission.
        pc.addTransceiver(this.camera ?? "video", { direction: "sendrecv" });
        pc.addTransceiver(this.display ?? "video", { direction: "sendrecv" });
        pc.addTransceiver(this.screenSound ?? "audio", {
          direction: "sendrecv",
        });
        void this.negotiate(m.uid);
      }
    }
  }
  async negotiate(to: string, signal?: RTCSessionDescriptionInit) {
    const pc = this.links.get(to);
    if (!pc) return;
    try {
      if (signal) {
        if (
          !["answer", "offer"].includes(signal.type) ||
          !signal.sdp ||
          !/^m=audio /m.test(signal.sdp) ||
          /^m=(?!(audio|video) )/m.test(signal.sdp)
        )
          return;
        await pc.setRemoteDescription(signal);
        if (signal.type === "answer") return;
        const video = pc
          .getTransceivers()
          .find((t) => t.receiver.track.kind === "video");
        if (video) {
          video.direction = "sendrecv";
          if (this.camera) await video.sender.replaceTrack(this.camera);
        }
        const sound = this.soundChannel(pc);
        if (sound) {
          sound.direction = "sendrecv";
          if (this.screenSound)
            await sound.sender.replaceTrack(this.screenSound);
        }
        const screen = this.screenChannel(pc);
        if (screen) {
          screen.direction = "sendrecv";
          if (this.display) await screen.sender.replaceTrack(this.display);
        }
      }
      await pc.setLocalDescription();
      if (pc.iceGatheringState !== "complete")
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 2200);
          pc.onicegatheringstatechange = () => {
            if (pc.iceGatheringState === "complete") {
              clearTimeout(timer);
              resolve();
            }
          };
        });
      if (this.links.get(to) === pc)
        this.send("signal", { to, signal: pc.localDescription });
    } catch {
      if (!this.closed && this.links.has(to))
        this.failure("Falha ao negociar o áudio.");
    }
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    this.stopShare();
    this.screens.clear();
    this.mic?.stop();
    this.camera?.stop();
    this.videos.clear();
    for (const pc of this.links.values()) pc.close();
    for (const uid of this.audio.keys()) this.remove(uid);
    void this.live?.disconnect();
    void this.ctx.close();
  }
}

export function Voice({
  options,
  players,
  self,
}: {
  options: Options;
  players: Peer[];
  self: string;
}) {
  const call = useRef<AudioCall | null>(null);
  const interrupted = useRef("");
  const [invite, setInvite] = useState<Invite>(),
    [members, setMembers] = useState<Participant[]>([]),
    [muted, mute] = useState(false),
    [volume, setVolume] = useState(85),
    [speaking, setSpeaking] = useState<string[]>([]),
    [connected, setConnected] = useState(false);
  const me = players.find((p) => p.uid === self);
  const meeting = !!me && locationAt(me) < 3;
  const nearby =
    me && !meeting
      ? players.filter(
          (p) =>
            p.uid !== self &&
            locationAt(me) === locationAt(p) &&
            Math.hypot(p.x - me.x, p.y - me.y) <= 3 &&
            !members.some((m) => m.uid === p.uid),
        )
      : [];
  function reset() {
    call.current?.close();
    call.current = null;
    setMembers([]);
    setInvite(undefined);
    mute(false);
    setConnected(false);
    setSpeaking([]);
  }
  function prepare() {
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
      options.message?.("Use Chrome ou Edge com HTTPS ou acesso local.");
      return false;
    }
    if (!call.current) {
      const audio = new AudioCall(options, (msg) => {
        if (call.current !== audio) return;
        audio.send("leave");
        reset();
        options.message?.(msg);
      });
      call.current = audio;
    }
    return true;
  }
  useEffect(() => {
    options.resume = (id) => {
      if (interrupted.current === id && prepare() && call.current) {
        call.current.resumeMuted = true;
        mute(true);
        call.current.send("meeting", { resume: id });
        interrupted.current = "";
      }
    };
    options.voice = (m) => {
      const a = call.current;
      if (m.event === "presentation" && a?.group?.id === m.id)
        void a.granted(m.granted);
      if (m.event === "incoming" || m.event === "outgoing") setInvite(m);
      if (m.event === "incoming")
        options.notify?.("calls", m.name + " convidou você para conversar");
      if (m.event === "cancel" || m.event === "error") {
        setInvite(undefined);
        if (!a?.group) reset();
        options.message?.(m.reason);
      }
      if (m.event === "end") {
        interrupted.current =
          m.reason === "Conexão interrompida" ? (a?.group?.id ?? "") : "";
        if (a?.group) options.message?.(m.reason);
        reset();
      }
      if (m.event === "joined") {
        if (!a) {
          options.emit?.({ type: "voice", op: "leave" });
          return;
        }
        setInvite(undefined);
        setMembers(m.members);
        void a.start(m);
      }
      if (m.event === "members" && a?.group?.id === m.id) {
        const before = a.group.members;
        for (const person of m.members)
          if (!before.some((p) => p.uid === person.uid))
            options.notify?.("meetings", person.name + " entrou na chamada");
        for (const person of before)
          if (!m.members.some((p) => p.uid === person.uid))
            options.notify?.("meetings", person.name + " saiu da chamada");
        if (m.members.length > a.group.members.length) setInvite(undefined);
        a.update(m.members);
        setMembers(m.members);
      }
      if (m.event === "signal" && a?.group?.id === m.id)
        void a.negotiate(m.from, m.signal);
    };
    const leave = () => {
      call.current?.send("leave");
      reset();
    };
    window.addEventListener("pagehide", leave);
    return () => {
      delete options.resume;
      delete options.voice;
      window.removeEventListener("pagehide", leave);
      call.current?.close();
    };
  }, [options]);
  useEffect(() => {
    if (!members.length) return;
    const audio = call.current!;
    const timer = setTimeout(() => {
      if (!audio.closed && !audio.connected(members.length))
        audio.failure("Não foi possível conectar todos os microfones.");
    }, 30000);
    return () => clearTimeout(timer);
  }, [members.length]);
  useEffect(() => {
    if (!me || !members.length) return;
    const data = new Uint8Array(512);
    const updateLevels = () => {
      const a = call.current;
      if (!a) return;
      const talking: string[] = [];
      for (const [uid, level] of a.audio) {
        const participant = uid.replace(/^screen:/, "");
        const p = players.find((p) => p.uid === participant);
        const distance = p ? Math.hypot(p.x - me.x, p.y - me.y) : Infinity;
        const gain =
          p && locationAt(p) === locationAt(me)
            ? ((locationAt(me) < 3
                ? 1
                : Math.max(0, Math.min(1, (6 - distance) / 3))) *
                volume) /
              100
            : 0;
        level.volume.gain.setTargetAtTime(
          gain *
            (a.volumes.get(participant) ?? 1) *
            (uid !== participant &&
            !members.some((m) => m.uid === participant && m.presenting)
              ? 0
              : 1),
          a.ctx.currentTime,
          0.04,
        );
        level.meter.getByteTimeDomainData(data);
        if (data.some((v) => Math.abs(v - 128) > 9)) talking.push(uid);
      }
      setConnected(a.connected(members.length));
      setSpeaking((old) => (old.join() === talking.join() ? old : talking));
    };
    updateLevels();
    const timer = setInterval(updateLevels, 80);
    return () => clearInterval(timer);
  }, [players, members, self, volume]);
  useEffect(() => {
    if (!members.length) {
      options.metrics.calls = "";
      return;
    }
    const a = call.current!;
    const stats = () => {
      options.metrics.calls =
        (a.live ? "LiveKit" : "WebRTC") +
        " · " +
        members.length +
        " pessoas · " +
        a.links.size +
        (a.links.size === 1 ? " conexão" : " conexões");
    };
    stats();
    const timer = setInterval(stats, 2000);
    const shortcut = (e: KeyboardEvent) => {
      if (e.altKey && e.code === "KeyM" && !e.repeat) {
        e.preventDefault();
        document.querySelector<HTMLButtonElement>(".mute-control")?.click();
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => {
      clearInterval(timer);
      window.removeEventListener("keydown", shortcut);
    };
  }, [members.length, options]);
  if (!invite && !members.length && !nearby.length && !meeting) return null;
  return (
    <section className="voice" aria-label="Chamada por proximidade">
      {meeting && !members.length && !invite && (
        <div>
          <button
            className="accept"
            onClick={() => {
              if (prepare()) call.current?.send("meeting");
            }}
          >
            <Phone />
            Entrar no áudio da sala
          </button>
        </div>
      )}
      {members.length > 0 && (
        <>
          {call.current && (
            <VideoPanel
              call={call.current}
              members={members}
              self={self}
              speaking={speaking}
              connected={connected}
            />
          )}
          <div className="listeners">
            <b>
              {connected ? "Em conversa" : "Conectando…"} · {members.length}
            </b>
            {members.map((m) => (
              <span
                key={m.uid}
                className={
                  speaking.includes(m.uid) && !m.muted ? "talking" : ""
                }
              >
                {m.muted ? "🔇 " : ""}
                {m.uid === self ? "Você" : m.name}
              </span>
            ))}
          </div>
          <div className="audio-controls">
            <button
              className="mute-control"
              title="Alt + M"
              disabled={!call.current?.mic}
              aria-pressed={muted}
              onClick={() => {
                const a = call.current;
                if (!a?.mic) return;
                a.mic.enabled = muted;
                a.send("mute", { value: !muted });
                mute(!muted);
              }}
            >
              {muted ? <MicOff /> : <Mic />}
              {muted ? "Ativar mic" : "Silenciar"}
            </button>
            <label className="call-volume">
              <Volume2 size={16} />
              <input
                aria-label="Volume da conversa"
                type="range"
                min="0"
                max="100"
                value={volume}
                onChange={(e) => setVolume(+e.target.value)}
              />
              <output>{volume}%</output>
            </label>
            <button
              className="hang"
              onClick={() => {
                call.current?.send("leave");
                reset();
              }}
            >
              <PhoneOff />
              Sair
            </button>
          </div>
        </>
      )}
      {invite ? (
        <div>
          {invite.event === "incoming" ? (
            <>
              <span>
                {invite.name} quer conversar
                {invite.group?.length
                  ? " com " +
                    invite.group
                      .filter((p) => p.name !== invite.name)
                      .map((p) => p.name)
                      .join(", ")
                  : ""}
              </span>
              <button
                className="accept"
                onClick={() => {
                  if (prepare()) call.current?.send("accept");
                }}
              >
                Aceitar
              </button>
            </>
          ) : (
            <span>Aguardando {invite.name}…</span>
          )}
          <button
            onClick={() => options.emit?.({ type: "voice", op: "cancel" })}
          >
            {invite.event === "incoming" ? "Recusar" : "Cancelar"}
          </button>
        </div>
      ) : (
        members.length < 5 &&
        nearby.length > 0 && (
          <div className="nearby">
            {nearby.map((p) => (
              <button
                key={p.uid}
                onClick={() => {
                  if (prepare()) call.current?.send("invite", { to: p.uid });
                }}
              >
                <Phone />
                {members.length ? "Convidar" : "Conversar com"} {p.name}
              </button>
            ))}
          </div>
        )
      )}
    </section>
  );
}
