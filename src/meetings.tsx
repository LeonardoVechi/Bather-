import React from "react";
import { Lock, Unlock, UserPlus, DoorOpen } from "lucide-react";
import { locationAt, rooms } from "./map";
import type { Peer } from "./game";

export type RoomInfo = {
  owner?: string;
  count: number;
  limit: number;
  locked: boolean;
};
export type MeetingEvent = {
  rooms?: RoomInfo[];
  zone?: number;
  requests?: string[];
  door?: { zone: number; reason: string; ask: boolean };
  pass?: { zone: number; from: string };
  roomMessage?: string;
};
export const modes = ["Privada", "Pública", "Por solicitação"];
export function Meeting({
  room,
  info,
  players,
  self,
  requests,
  send,
  leave,
}: {
  room: number;
  info: RoomInfo;
  players: Peer[];
  self: string;
  requests: string[];
  send: (op: string, to?: string) => void;
  leave: () => void;
}) {
  const host = info.owner === self;
  const inside = players.filter((p) => locationAt(p) === room);
  const outside = players.filter((p) => locationAt(p) !== room);
  return (
    <>
      <p>
        {rooms[room][0]} · {info.locked ? "Trancada" : modes[room]} ·{" "}
        {info.count}/{info.limit}
      </p>
      {host && (
        <button className="save" onClick={() => send("lock")}>
          {info.locked ? <Unlock /> : <Lock />}
          {info.locked ? "Destrancar sala" : "Trancar sala"}
        </button>
      )}
      {host &&
        outside
          .filter((p) => requests.includes(p.uid))
          .map((p) => (
            <div key={p.uid} className="occupant">
              {p.name} quer entrar
              <button onClick={() => send("invite", p.uid)}>Aceitar</button>
              <button onClick={() => send("deny", p.uid)}>Recusar</button>
            </div>
          ))}
      <h3>Na sala</h3>
      {inside.map((p) => (
        <div className="occupant" key={p.uid}>
          <span>
            {p.name}
            {p.uid === self ? " (você)" : ""}
            {p.uid === info.owner ? " · Organizador" : ""}
          </span>
          {host && p.uid !== self && (
            <button onClick={() => send("remove", p.uid)}>Remover</button>
          )}
        </div>
      ))}
      {host && !info.locked && outside.length > 0 && (
        <details>
          <summary>Convidar colegas</summary>
          {outside.map((p) => (
            <button
              className="row"
              key={p.uid}
              onClick={() => send("invite", p.uid)}
            >
              <UserPlus />
              {p.name}
            </button>
          ))}
        </details>
      )}
      <button className="row" onClick={leave}>
        <DoorOpen />
        Sair da sala
      </button>
    </>
  );
}
