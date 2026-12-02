import { useEffect, useRef } from "react";
import { Icon } from "../icons";
import { usePrefs } from "../prefs";
import { useSession } from "../session";
import { Avatar } from "./bits";

export function IncomingCall() {
  const { t } = usePrefs();
  const { live, acceptCall, declineCall } = useSession();
  if (!live || live.phase !== "incoming") return null;
  const caller = live.participants.find((person) => person.userId === live.initiatorId);
  return (
    <div className="incoming">
      <Avatar id={caller?.userId || live.id} name={caller?.displayName || "nSedo"} url={caller?.avatarUrl} size={52} />
      <div>
        <strong>{caller?.displayName}</strong>
        <p>{live.kind === "video" ? t("incomingVideo") : t("incomingVoice")}</p>
      </div>
      <button type="button" className="round danger" onClick={() => void declineCall()} aria-label={t("decline")}>
        <Icon name="end" />
      </button>
      <button type="button" className="round ok" onClick={() => void acceptCall()} aria-label={t("accept")}>
        <Icon name="phone" />
      </button>
    </div>
  );
}

export function CallStage() {
  const { t } = usePrefs();
  const { live, localStream, remoteStreams, muted, cameraOn, speakerOn, sharing, hangup, toggleMute, toggleCamera, switchCamera, toggleSpeaker, toggleShare, me } =
    useSession();
  if (!live || live.phase === "incoming") return null;
  const joined = live.participants.filter((person) => person.status === "joined");
  const names = joined.filter((person) => person.userId !== me.id).map((person) => person.displayName);
  return (
    <section className="call-stage">
      <header>
        <p>{live.phase === "outgoing" ? t("calling") : t("inCall")}</p>
        <h2>{names.join(", ") || live.participants.find((person) => person.userId !== me.id)?.displayName}</h2>
      </header>
      <div className={`call-grid count-${Math.min(joined.length, 6)}`}>
        {joined.map((person) => (
          <Tile
            key={person.userId}
            name={person.userId === me.id ? t("you") : person.displayName}
            stream={person.userId === me.id ? localStream : remoteStreams[person.userId]}
            video={
              person.userId === me.id
                ? sharing || cameraOn
                : Boolean(person.sharing || person.camera) &&
                  Boolean(remoteStreams[person.userId]?.getVideoTracks().some((track) => track.enabled))
            }
            share={person.userId === me.id ? sharing : Boolean(person.sharing)}
            self={person.userId === me.id}
            muted={person.userId === me.id ? muted : Boolean(person.muted)}
            id={person.userId}
            avatar={person.avatarUrl}
          />
        ))}
      </div>
      {Object.entries(remoteStreams).map(([id, stream]) => (
        <audio key={id} className="remote" autoPlay ref={(node) => attach(node, stream)} />
      ))}
      <div className="call-dock">
        <button type="button" onClick={toggleMute} aria-label={muted ? t("unmute") : t("mute")} className={muted ? "down" : ""}>
          <Icon name={muted ? "micOff" : "mic"} />
        </button>
        <button type="button" onClick={() => void toggleCamera()} aria-label={cameraOn ? t("cameraOff") : t("cameraOn")} className={cameraOn ? "" : "down"}>
          <Icon name={cameraOn ? "camera" : "cameraOff"} />
        </button>
        <button type="button" onClick={() => void switchCamera()} aria-label={t("switchCamera")}>
          <Icon name="switch" />
        </button>
        <button type="button" onClick={() => void toggleSpeaker()} aria-label={speakerOn ? t("speaker") : t("earpiece")} className={speakerOn ? "" : "down"}>
          <Icon name={speakerOn ? "speaker" : "speakerOff"} />
        </button>
        <button type="button" onClick={() => void toggleShare()} aria-label={sharing ? t("stopShare") : t("shareScreen")} className={sharing ? "on" : ""}>
          <Icon name="screen" />
        </button>
        <button type="button" className="end" onClick={hangup} aria-label={t("endCall")}>
          <Icon name="end" />
        </button>
      </div>
    </section>
  );
}

function Tile({
  name,
  stream,
  video,
  self,
  muted,
  id,
  avatar,
  share,
}: {
  name: string;
  stream: MediaStream | null;
  video: boolean;
  self: boolean;
  muted: boolean;
  id: string;
  avatar: string | null;
  share?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = video ? stream : null;
  }, [stream, video]);
  return (
    <article className={share ? "tile share" : "tile"}>
      {video && stream ? <video ref={ref} autoPlay playsInline muted={self} /> : <Avatar id={id} name={name} url={avatar} size={84} />}
      <span>
        {name}
        {muted ? <Icon name="micOff" size={14} /> : null}
      </span>
    </article>
  );
}

function attach(node: HTMLAudioElement | null, stream: MediaStream) {
  if (node && node.srcObject !== stream) node.srcObject = stream;
}
