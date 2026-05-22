const DEFAULT_USERNAME = "preparatoriscaligero";
const DEFAULT_PASSWORD = "000000";
const TABLE_NAME = "olimpiadi_participants";

module.exports = async function handler(req, res) {
  setJsonHeaders(res);

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  try {
    const body = await readBody(req);
    const credentials = readCredentials(req, body);

    if (!isAuthorized(credentials)) {
      send(res, 401, { error: "Credenziali non corrette." });
      return;
    }

    assertSupabaseEnv();

    if (req.method === "GET") {
      const participants = await listParticipants();
      send(res, 200, { participants });
      return;
    }

    if (req.method === "POST") {
      if (body.action === "upsert") {
        const participant = await upsertParticipant(body.participant);
        send(res, 200, { participant });
        return;
      }

      if (body.action === "bulkUpsert") {
        const participants = await bulkUpsertParticipants(body.participants);
        send(res, 200, { participants });
        return;
      }

      if (body.action === "delete") {
        await deleteParticipant(body.id);
        send(res, 200, { ok: true });
        return;
      }

      if (body.action === "clear") {
        await clearParticipants();
        send(res, 200, { ok: true });
        return;
      }

      const participants = await listParticipants();
      send(res, 200, { participants });
      return;
    }

    send(res, 405, { error: "Metodo non supportato." });
  } catch (error) {
    const status = error.statusCode || 500;
    send(res, status, { error: error.message || "Errore del server." });
  }
};

function setJsonHeaders(res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
}

function send(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.end(JSON.stringify(payload));
}

async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body || "{}");

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

function readCredentials(req, body) {
  return {
    username: req.headers["x-app-username"] || body.username || "",
    password: req.headers["x-app-password"] || body.password || "",
  };
}

function isAuthorized(credentials) {
  const username = process.env.APP_USERNAME || DEFAULT_USERNAME;
  const password = process.env.APP_PASSWORD || DEFAULT_PASSWORD;
  return credentials.username === username && credentials.password === password;
}

function assertSupabaseEnv() {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const error = new Error("Database online non configurato su Vercel.");
    error.statusCode = 503;
    throw error;
  }
}

async function listParticipants() {
  const rows = await supabaseFetch(`/rest/v1/${TABLE_NAME}?select=*&order=name.asc`, {
    method: "GET",
  });

  return rows.map(fromRow);
}

async function upsertParticipant(participant) {
  const row = toRow(participant);
  const rows = await supabaseFetch(`/rest/v1/${TABLE_NAME}?on_conflict=id`, {
    method: "POST",
    headers: {
      Prefer: "resolution=merge-duplicates,return=representation",
    },
    body: JSON.stringify(row),
  });

  return fromRow(Array.isArray(rows) ? rows[0] : rows);
}

async function bulkUpsertParticipants(participants) {
  if (!Array.isArray(participants) || participants.length === 0) {
    const error = new Error("Elenco partecipanti mancante.");
    error.statusCode = 400;
    throw error;
  }

  const rows = participants.map(toRow);
  const savedRows = await supabaseFetch(`/rest/v1/${TABLE_NAME}?on_conflict=id`, {
    method: "POST",
    headers: {
      Prefer: "resolution=merge-duplicates,return=representation",
    },
    body: JSON.stringify(rows),
  });

  return Array.isArray(savedRows) ? savedRows.map(fromRow) : [];
}

async function deleteParticipant(id) {
  if (!id) {
    const error = new Error("ID partecipante mancante.");
    error.statusCode = 400;
    throw error;
  }

  await supabaseFetch(`/rest/v1/${TABLE_NAME}?id=eq.${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: {
      Prefer: "return=minimal",
    },
  });
}

async function clearParticipants() {
  await supabaseFetch(`/rest/v1/${TABLE_NAME}?id=not.is.null`, {
    method: "DELETE",
    headers: {
      Prefer: "return=minimal",
    },
  });
}

async function supabaseFetch(path, options) {
  const baseUrl = process.env.SUPABASE_URL.replace(/\/$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const error = new Error(payload?.message || payload?.error || "Errore Supabase.");
    error.statusCode = response.status;
    throw error;
  }

  return payload;
}

function toRow(participant = {}) {
  const name = String(participant.name || "").trim();
  const birthYear = Number(participant.birthYear);
  const gender = participant.gender === "M" ? "M" : "F";

  if (!participant.id || !name || !birthYear) {
    const error = new Error("Partecipante non valido.");
    error.statusCode = 400;
    throw error;
  }

  return {
    id: String(participant.id),
    name,
    birth_year: birthYear,
    gender,
    results: normalizeResults(participant.results),
    updated_at: new Date().toISOString(),
  };
}

function fromRow(row) {
  return {
    id: row.id,
    name: row.name,
    birthYear: row.birth_year,
    gender: row.gender,
    results: normalizeResults(row.results),
  };
}

function normalizeResults(results = {}) {
  const eventKeys = ["longJump", "vortex", "resistance", "speed20"];
  return eventKeys.reduce((acc, key) => {
    const values = Array.isArray(results[key]) ? results[key] : [];
    acc[key] = [values[0] || "", values[1] || "", values[2] || ""];
    return acc;
  }, {});
}
