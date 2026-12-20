import React, { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { office } from "./art";

export function Brand() {
  return (
    <div className="logo">
      <svg
        aria-hidden="true"
        viewBox="0 0 32 32"
        width="34"
        fill="currentColor"
      >
        <path
          fillRule="evenodd"
          d="M3 2h19v3h4v4h2v5h-4v4h4v8h-4v4H3zM11 8v5h9V8zm0 11v5h10v-5z"
        />
      </svg>
      <span>Bather</span>
    </div>
  );
}

function OfficePreview() {
  const [src] = useState(() => office().toDataURL());
  return <img className="office-preview" src={src} alt="" />;
}
export type Member = {
  name: string;
  email: string;
  admin: boolean;
  localAdmin: boolean;
  role: string;
  general: boolean;
  department: string;
  tone: string;
  look: string;
};
export async function api(route: string, body?: object) {
  const r = await fetch(
    "/api/" + route,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const result = await r.json();
  if (!r.ok) throw Error(result.error);
  return result;
}
export function Access({
  children,
}: {
  children: (member: Member | null) => React.ReactNode;
}) {
  const [account, setAccount] = useState<Member | null>(null),
    [ready, setReady] = useState(false),
    [setup, setSetup] = useState(false),
    [recover, setRecover] = useState(false),
    [join, setJoin] = useState(false),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false);
  const offline = location.protocol === "file:";
  useEffect(() => {
    if (offline) return;
    let active = true;
    async function refresh() {
      try {
        const info = await api("me");
        if (active) {
          setAccount(info.user || null);
          setSetup(info.setup);
          setReady(true);
        }
      } catch {
        if (active) {
          // Keep the active office mounted while the socket retries an outage.
          setReady(false);
          setErr(
            "Servidor indisponível. Verifique a conexão e recarregue a página.",
          );
        }
      }
    }
    refresh();
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  if (offline || account) return children(account);
  const register = setup || join;
  return (
    <main className="access">
      <article>
        <OfficePreview />
        <div className="access-brand">
          <Brand />
          <span>MedSafe</span>
        </div>
        <h1>
          {!ready
            ? "Conectando…"
            : setup
              ? "Primeiro acesso"
              : recover
                ? "Recuperar acesso"
                : join
                  ? "Ativar convite"
                  : "Entrar no escritório"}
        </h1>
        {ready && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setErr("");
              try {
                await api(
                  recover ? "recover" : register ? "register" : "login",
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
                location.reload();
              } catch (x) {
                setErr((x as Error).message);
                setBusy(false);
              }
            }}
          >
            {recover && (
              <label>
                Use o código fornecido pelo administrador
                <input name="code" required autoComplete="off" />
              </label>
            )}
            {register && (
              <>
                <p>
                  {setup
                    ? "Crie o administrador com o código exibido no terminal do Bather."
                    : "Use o e-mail e o código do convite recebido."}
                </p>
                <label>
                  {setup ? "Código de administrador" : "Código de convite"}
                  <input name="code" required autoComplete="off" />
                </label>
                <label>
                  Nome no escritório
                  <input name="name" required maxLength={16} />
                </label>
              </>
            )}
            <label>
              E-mail
              <input
                name="email"
                type="email"
                autoComplete="username"
                required
              />
            </label>
            <label>
              {recover ? "Nova senha" : "Senha"}
              <input
                name="password"
                type="password"
                placeholder={register ? "Mínimo de 12 caracteres" : ""}
                minLength={12}
                maxLength={128}
                autoComplete={
                  recover || register ? "new-password" : "current-password"
                }
                required
              />
            </label>
            <button className="save" disabled={busy}>
              {busy
                ? "Aguarde…"
                : recover
                  ? "Salvar nova senha"
                  : register
                    ? "Criar conta"
                    : "Entrar"}{" "}
              <ArrowRight />
            </button>
            {!setup && !join && (
              <button
                type="button"
                className="switch"
                onClick={() => {
                  setErr("");
                  setRecover(!recover);
                }}
              >
                {recover ? "Voltar ao login" : "Esqueci minha senha"}
              </button>
            )}
            {!setup && !recover && (
              <button
                type="button"
                className="switch"
                onClick={() => {
                  setErr("");
                  setJoin(!join);
                }}
              >
                {join ? "Já tenho conta" : "Tenho um convite"}
              </button>
            )}
          </form>
        )}
        {err && <p role="alert">{err}</p>}
      </article>
    </main>
  );
}
export function Invite() {
  const [code, setCode] = useState(""),
    [error, setError] = useState("");
  return (
    <form
      className="manage"
      onSubmit={async (e) => {
        e.preventDefault();
        setCode("");
        setError("");
        try {
          setCode(
            (
              await api(
                "invite",
                Object.fromEntries(new FormData(e.currentTarget)),
              )
            ).code,
          );
        } catch (x) {
          setError((x as Error).message);
        }
      }}
    >
      <p>
        Convite individual por 24 horas. Gerar outro para o mesmo e-mail
        invalida o anterior.
      </p>
      <label>
        E-mail do colaborador
        <input
          name="email"
          type="email"
          required
          onChange={() => setCode("")}
        />
      </label>
      <label>
        Departamento
        <input
          name="department"
          defaultValue="Geral"
          maxLength={40}
          onChange={() => setCode("")}
        />
      </label>
      <p>
        <label>
          <input type="checkbox" name="guest" onChange={() => setCode("")} />{" "}
          Visitante sem acesso ao chat geral
        </label>
      </p>
      <button className="save">Gerar convite</button>
      {code && (
        <>
          <p>
            Compartilhe o código em particular. Para outro computador, envie
            também o endereço HTTPS mostrado em Acesso em rede.
          </p>
          <input
            readOnly
            value={code}
            aria-label="Código gerado"
            onFocus={(e) => e.target.select()}
          />
          <button
            type="button"
            onClick={async (e) => {
              const b = e.currentTarget;
              try {
                await navigator.clipboard.writeText(code);
                b.textContent = "Copiado!";
              } catch {
                setError("Selecione e copie o código acima.");
              }
            }}
          >
            Copiar código
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export function Network() {
  const [data, setData] = useState<{
    address?: string;
    url?: string;
    fingerprint?: string;
    certificate?: string;
  }>({});
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function update(action = "") {
    setError("");
    setBusy(true);
    try {
      setData(await api("network" + action, action ? {} : undefined));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void update();
  }, []);
  return (
    <>
      <p>
        {data.url
          ? "Compartilhamento ativo"
          : data.address
            ? "Wi-Fi · " + data.address
            : "Nenhum Wi-Fi com IPv4 privado detectado."}
      </p>
      {data.url ? (
        <>
          <label>
            Endereço para os colegas
            <input
              readOnly
              value={data.url}
              onFocus={(e) => e.target.select()}
            />
          </label>
          <button
            className="save"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(data.url!);
              } catch {
                setError("Selecione e copie o endereço acima.");
              }
            }}
          >
            Copiar endereço
          </button>
          <p>
            Envie o endereço e o convite por canal privado. Antes do login,
            confira a impressão SHA-256 do certificado com o colega.
          </p>
          <code
            style={{
              display: "block",
              overflowWrap: "anywhere",
              marginBottom: 16,
            }}
          >
            {data.fingerprint}
          </code>
          <a
            style={{ color: "var(--mint)" }}
            download="Bather.crt"
            href={"data:application/x-x509-ca-cert;base64," + data.certificate}
          >
            Baixar certificado público
          </a>
          <button
            disabled={busy}
            className="row"
            onClick={() => update("/stop")}
          >
            Desligar e desconectar colegas
          </button>
        </>
      ) : (
        <>
          <p>
            Ative somente em uma rede confiável. Computadores da mesma sub-rede
            poderão abrir a tela de login. O servidor deve permanecer ligado.
          </p>
          <button
            className="save"
            disabled={busy || !data.address}
            onClick={() => update("/start")}
          >
            Ativar acesso pelo Wi-Fi
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
