export const schema = `
ALTER TABLE invites ADD COLUMN IF NOT EXISTS department text NOT NULL DEFAULT 'Geral';
ALTER TABLE invites ADD COLUMN IF NOT EXISTS guest boolean NOT NULL DEFAULT false;
ALTER TABLE members ADD COLUMN IF NOT EXISTS department text NOT NULL DEFAULT 'Geral';
ALTER TABLE members ADD COLUMN IF NOT EXISTS position_name text NOT NULL DEFAULT 'Colaborador';
ALTER TABLE members ADD COLUMN IF NOT EXISTS general boolean NOT NULL DEFAULT true;
ALTER TABLE members ADD COLUMN IF NOT EXISTS enabled boolean NOT NULL DEFAULT true;
ALTER TABLE members ADD COLUMN IF NOT EXISTS last_login timestamptz;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS sid uuid DEFAULT gen_random_uuid();
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS started timestamptz DEFAULT now();
CREATE TABLE IF NOT EXISTS resets(email text PRIMARY KEY REFERENCES members(email),code text NOT NULL,expires timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS audit(actor text NOT NULL,action text NOT NULL,target text NOT NULL,stamp timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS policy(singleton boolean PRIMARY KEY CHECK(singleton),days integer NOT NULL DEFAULT 0);
INSERT INTO policy(singleton) VALUES(true) ON CONFLICT DO NOTHING;`;
export const fields =
  "m.email,name,tone,look,admin,department,CASE WHEN admin THEN 'Administrador' ELSE position_name END AS role,general,chatid,s.sid";
export const sessionSQL =
  "SELECT " +
  fields +
  " FROM members m JOIN sessions s USING(email) WHERE s.key=$1 AND expires>now() AND enabled";
export const audit = (tx, actor, action, target = actor) =>
  tx.query("INSERT INTO audit(actor,action,target) VALUES($1,$2,$3)", [
    actor,
    action,
    target,
  ]);
export async function prune(db) {
  await db.query(
    "DELETE FROM messages USING policy WHERE days>0 AND sent<now()-days*interval '1 day'",
  );
}
export async function team({
  db,
  key,
  data,
  email,
  fail,
  token,
  hash,
  office,
}) {
  const { op } = data;
  const result = await db.transaction(async (tx) => {
    const rows = async (sql, args = []) => (await tx.query(sql, args)).rows;
    const [actor] = await rows(sessionSQL, [key]);
    if (!actor || (!actor.admin && actor.role !== "Gestor"))
      fail("Acesso restrito.", 403);
    if (op === "list") {
      const users = await rows(
        "SELECT email,name,department,CASE WHEN admin THEN 'Administrador' ELSE position_name END AS role,general,enabled,last_login FROM members WHERE $1 OR department=$2 ORDER BY name",
        [actor.admin, actor.department],
      );
      return {
        users: users.map((u) => ({
          ...u,
          online: office?.online(u.email) ?? false,
        })),
        events: actor.admin
          ? await rows("SELECT * FROM audit ORDER BY stamp DESC LIMIT 100")
          : [],
        days: (await rows("SELECT days FROM policy"))[0].days,
      };
    }
    if (op === "retention" && actor.admin) {
      if (![0, 30, 90, 365].includes(data.days)) fail("Prazo inválido.");
      await tx.query("UPDATE policy SET days=$1", [data.days]);
      await prune(tx);
      await audit(tx, actor.email, "Retenção de mensagens", String(data.days));
      return { ok: true };
    }
    const [target] = await rows(
      "SELECT admin,enabled,department,position_name FROM members WHERE email=$1",
      [email],
    );
    if (!target || email === actor.email) fail("Escolha outra conta.", 403);
    if (
      !actor.admin &&
      !(
        op === "disconnect" &&
        !target.admin &&
        target.department === actor.department &&
        ["Colaborador", "Visitante"].includes(target.position_name)
      )
    )
      fail("Sem permissão para esta conta.", 403);
    let code;
    if (op === "edit") {
      const { role, department, general } = data;
      if (
        !["Administrador", "Gestor", "Colaborador", "Visitante"].includes(
          role,
        ) ||
        typeof department !== "string" ||
        !department.trim() ||
        department.length > 40 ||
        typeof general !== "boolean"
      )
        fail("Confira os dados da equipe.");
      await tx.query(
        "UPDATE members SET admin=$2,position_name=$3,department=$4,general=$5 WHERE email=$1",
        [
          email,
          role === "Administrador",
          role === "Administrador" ? "Colaborador" : role,
          department.trim(),
          role === "Administrador" || (role !== "Visitante" && general),
        ],
      );
    } else if (op === "disable" || op === "enable") {
      await tx.query("UPDATE members SET enabled=$2 WHERE email=$1", [
        email,
        op === "enable",
      ]);
    } else if (op === "reset" && target.enabled) {
      code = token();
    } else if (op !== "disconnect") fail("Ação inválida.");
    await tx.query("DELETE FROM resets WHERE email=$1", [email]);
    if (code)
      await tx.query(
        "INSERT INTO resets VALUES($1,$2,now()+interval '15 minutes')",
        [email, hash(code)],
      );
    await tx.query("DELETE FROM sessions WHERE email=$1", [email]);
    await audit(
      tx,
      actor.email,
      {
        edit: "Perfil e permissões · " + data.role,
        disable: "Conta desativada",
        enable: "Conta reativada",
        reset: "Código de recuperação",
        disconnect: "Sessões encerradas",
      }[op],
      email,
    );
    return { ok: true, code };
  });
  if (result.ok && op !== "retention") office?.revoke(email);
  return result;
}
