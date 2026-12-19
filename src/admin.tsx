import { useState, useEffect } from "react";
import { api, type Member } from "./access";
type User = Pick<
  Member,
  "email" | "name" | "role" | "department" | "general"
> & { enabled: boolean; online: boolean; last_login: string | null };
type Log = { actor: string; target: string; action: string; stamp: string };
type FileInfo = { date: number; size: number; file: string };
type Session = {
  started: string;
  expires: string;
  active: boolean;
  sid: string;
};
const date = (time: string | number) => new Date(time).toLocaleString("pt-BR");
function useRequest() {
  const [message, note] = useState(""),
    [busy, set] = useState(false);
  async function run(task: () => Promise<void>) {
    set(true);
    note("");
    try {
      await task();
    } catch (e) {
      note((e as Error).message);
    } finally {
      set(false);
    }
  }
  return {
    run,
    busy,
    note,
    feedback: message && <div role="status">{message}</div>,
  };
}
export function Team({
  member,
  invite,
}: {
  member: Member;
  invite: () => void;
}) {
  const [users, list] = useState<User[]>([]),
    [events, logs] = useState<Log[]>([]),
    [days, period] = useState(0);
  const [email, pick] = useState(""),
    [query, search] = useState(""),
    [code, show] = useState("");
  const { run, busy, note, feedback } = useRequest();
  async function refresh() {
    const data = await api("team", { op: "list" });
    list(data.users);
    logs(data.events);
    period(data.days);
  }
  useEffect(() => {
    void run(refresh);
  }, []);
  const current = users.find((u) => u.email === email);
  const editable = current && current.email !== member.email;
  const filtered = users.filter((u) =>
    [u.name, u.email, u.department, u.role]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  function action(op: string, changes = {}) {
    const prompt: Record<string, string> = {
      edit: "Salvar as permissões e encerrar as sessões",
      disable: "Desativar a conta",
      enable: "Reativar a conta",
      reset: "Encerrar as sessões e gerar um código de recuperação",
      disconnect: "Desconectar todos os dispositivos",
    };
    if (!confirm(prompt[op] + " de " + email + "?")) return;
    void run(async () => {
      show("");
      const result = await api("team", { op, email, ...changes });
      await refresh();
      show(result.code || "");
      note("Alteração concluída.");
    });
  }
  return (
    <section className="manage">
      <div className="actions">
        <button onClick={() => run(refresh)} disabled={busy}>
          Atualizar
        </button>
        {member.admin && <button onClick={invite}>Convidar colaborador</button>}
        <small>
          {users.filter((u) => u.online).length} online · {users.length} contas
        </small>
      </div>
      {feedback}
      <div className="team-grid">
        <div>
          <input
            type="search"
            placeholder="Buscar nome, e-mail ou equipe"
            aria-label="Pesquisar contas"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <div className="directory">
            {filtered.map((u) => (
              <button
                key={u.email}
                disabled={busy}
                aria-pressed={email === u.email}
                onClick={() => {
                  show("");
                  note("");
                  pick(u.email);
                }}
              >
                <strong>{u.name}</strong>
                <small>{u.email}</small>
                <small>
                  {!u.enabled
                    ? "Desativado"
                    : u.online
                      ? "🟢 Online"
                      : "Offline"}{" "}
                  · {u.department} · {u.role}
                </small>
              </button>
            ))}
            {!filtered.length && !busy && "Nenhuma conta encontrada."}
          </div>
        </div>
        <div>
          {current ? (
            <>
              <h3>{current.name}</h3>
              <small>{current.email}</small>
              <p>
                Último login ·{" "}
                {current.last_login ? date(current.last_login) : "Sem registro"}
              </p>
              {editable && member.admin && (
                <form
                  key={JSON.stringify(current)}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    action("edit", {
                      role: f.get("role"),
                      department: f.get("department"),
                      general: f.has("general"),
                    });
                  }}
                >
                  <label>
                    Departamento
                    <input
                      required
                      name="department"
                      maxLength={40}
                      defaultValue={current.department}
                      list="departments"
                    />
                  </label>
                  <datalist id="departments">
                    {Array.from(new Set(users.map((u) => u.department))).map(
                      (n) => (
                        <option key={n}>{n}</option>
                      ),
                    )}
                  </datalist>
                  <label>
                    Perfil
                    <select name="role" defaultValue={current.role}>
                      {[
                        "Administrador",
                        "Gestor",
                        "Colaborador",
                        "Visitante",
                      ].map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      name="general"
                      defaultChecked={current.general}
                    />{" "}
                    Chat geral para gestores e colaboradores
                  </label>
                  <p>
                    Administradores sempre têm acesso ao chat geral. Visitantes
                    não têm acesso.
                  </p>
                  <button className="save" disabled={busy}>
                    Salvar permissões
                  </button>
                </form>
              )}
              {editable && (
                <div className="actions">
                  {current.enabled &&
                    (member.admin ||
                      ["Colaborador", "Visitante"].includes(current.role)) && (
                      <button
                        disabled={busy}
                        onClick={() => action("disconnect")}
                      >
                        Desconectar
                      </button>
                    )}
                  {member.admin && (
                    <>
                      <button
                        disabled={busy}
                        onClick={() =>
                          action(current.enabled ? "disable" : "enable")
                        }
                      >
                        {current.enabled ? "Desativar" : "Reativar"}
                      </button>
                      {current.enabled && (
                        <button disabled={busy} onClick={() => action("reset")}>
                          Recuperar senha
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
              {code && (
                <label>
                  Entregue em privado após confirmar a identidade. Válido por 15
                  minutos.
                  <input
                    readOnly
                    onFocus={(e) => e.target.select()}
                    value={code}
                  />
                </label>
              )}
            </>
          ) : (
            <p>
              Selecione uma conta para consultar o último acesso e as ações
              disponíveis.
            </p>
          )}
        </div>
      </div>
      {member.admin && (
        <details>
          <summary>Histórico e retenção</summary>
          <label>
            Mensagens gerais e privadas
            <select
              value={days}
              onChange={(e) => {
                const n = +e.target.value;
                if (
                  confirm(
                    n
                      ? "Excluir agora as mensagens anteriores a " +
                          n +
                          " dias e aplicar esse prazo continuamente? As cópias de segurança existentes serão preservadas."
                      : "Desativar a exclusão automática?",
                  )
                )
                  run(async () => {
                    await api("team", { op: "retention", days: n });
                    await refresh();
                  });
              }}
            >
              {[0, 30, 90, 365].map((n) => (
                <option key={n} value={n}>
                  {n ? n + " dias" : "Sem exclusão automática"}
                </option>
              ))}
            </select>
          </label>
          <h3>Últimos 100 eventos</h3>
          {events.map((l, i) => (
            <p key={i}>
              {date(l.stamp)} · {l.actor} · {l.action} · {l.target}
            </p>
          ))}
        </details>
      )}
    </section>
  );
}
export function Security() {
  const [sessions, set] = useState<Session[]>([]);
  const { run, busy, feedback } = useRequest();
  const load = async (sid?: string) =>
    set((await api("sessions", { sid })).sessions);
  useEffect(() => {
    void run(() => load());
  }, []);
  return (
    <section className="manage">
      {feedback}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          run(async () => {
            await api("password", Object.fromEntries(f));
            location.reload();
          });
        }}
      >
        <label>
          Senha atual
          <input
            type="password"
            autoComplete="current-password"
            required
            name="current"
          />
        </label>
        <label>
          Nova senha · mínimo de 12 caracteres
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={128}
            name="password"
          />
        </label>
        <button className="save" disabled={busy}>
          Alterar senha e sair de todos os dispositivos
        </button>
      </form>
      <h3>Sessões ativas</h3>
      {sessions.map((s) => (
        <div key={s.sid}>
          <p>
            {date(s.started)} · expira em {date(s.expires)}
          </p>
          {s.active ? (
            <small>Esta sessão</small>
          ) : (
            <button disabled={busy} onClick={() => run(() => load(s.sid))}>
              Encerrar sessão
            </button>
          )}
        </div>
      ))}
    </section>
  );
}
export function Backups() {
  const [files, set] = useState<FileInfo[]>([]);
  const { run, busy, feedback, note } = useRequest();
  function act(op: string, file?: string) {
    run(async () => {
      const result = await api("backup", { op, file });
      if (result.history) set(result.history);
      if (op === "verify") note("Integridade e formato verificados.");
      if (op === "export" && file) {
        const link = document.createElement("a");
        const content = Uint8Array.from(atob(result.bytes), (v) =>
          v.charCodeAt(0),
        );
        link.href = URL.createObjectURL(new Blob([content]));
        link.download = file;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      }
    });
  }
  useEffect(() => act("list"), []);
  return (
    <section className="manage">
      <p>
        Uma cópia diária enquanto o servidor estiver ligado. Guarde a chave
        backup.key separadamente das cópias exportadas. Para recuperar, consulte
        FASE1.md.
      </p>
      <button className="save" disabled={busy} onClick={() => act("create")}>
        Criar backup agora
      </button>
      {feedback}
      {files.map((f) => (
        <div key={f.file}>
          <p>
            {date(f.date)} · {f.file.includes("-auto-") ? "Diário" : "Manual"} ·{" "}
            {Math.ceil(f.size / 1024)} KB
          </p>
          <div className="actions">
            <button disabled={busy} onClick={() => act("verify", f.file)}>
              Verificar
            </button>
            <button disabled={busy} onClick={() => act("export", f.file)}>
              Exportar
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}
