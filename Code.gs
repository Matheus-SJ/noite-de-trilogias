/**
 * Google Apps Script — Backend gratuito da "Noite de Trilogias"
 * Suporta Pré-votação (escolha das 5 de 13) + Votação Final (pódio 3-2-1).
 *
 * COMO USAR / ATUALIZAR (3 minutos):
 * 1. Crie (ou abra) sua planilha no Google Sheets.
 * 2. Vá em Extensões → Apps Script.
 * 3. Substitua TODO o código por este arquivo e clique em Salvar.
 * 4. Em Implantar → Gerenciar implantações (ou Nova implantação):
 *    - Tipo: "App da Web"
 *    - Executar como: "Eu"
 *    - Quem pode acessar: "Qualquer pessoa"
 * 5. Copie a URL terminada em /exec e cole em data.js (SCRIPT_URL) ou no menu ⚙️.
 */

const SHEET_NAME = "Votos";
const PREVOTE_SHEET_NAME = "PreVotos";

const HEADERS = [
  "timestamp",
  "voter_name",
  "session_key",
  "vibe_choice",
  "time_choice",
  "rank_1",
  "rank_2",
  "rank_3",
  "avoid_choice",
  "seen_map_json",
  "comment",
];

const PREVOTE_HEADERS = [
  "timestamp",
  "voter_name",
  "pick_1",
  "pick_2",
  "pick_3",
  "pick_4",
  "pick_5",
];

function getOrCreateSheet_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
    const headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setFontWeight("bold");
    headerRange.setBackground("#B7E4E0");
  }
  return sheet;
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function readPreVotes_() {
  const sheet = getOrCreateSheet_(PREVOTE_SHEET_NAME, PREVOTE_HEADERS);
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  const list = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const picks = [row[2], row[3], row[4], row[5], row[6]]
      .filter(Boolean)
      .map(String);
    if (!row[1] || picks.length === 0) continue;
    list.push({
      timestamp: String(row[0] || ""),
      name: String(row[1] || ""),
      picks: picks,
    });
  }
  return list;
}

/**
 * GET ?session=lotr,bttf,...
 * Retorna os votos finais da sessão E todos os pré-votos registrados.
 */
function doGet(e) {
  try {
    const sessionKey = (e && e.parameter && e.parameter.session) || "";
    const sheet = getOrCreateSheet_(SHEET_NAME, HEADERS);
    const values = sheet.getDataRange().getValues();
    const votes = [];

    if (values.length > 1) {
      const headerRow = values[0];
      for (let i = 1; i < values.length; i++) {
        const row = values[i];
        const obj = {};
        for (let j = 0; j < headerRow.length; j++) {
          obj[headerRow[j]] = row[j];
        }
        if (!sessionKey || String(obj.session_key) === sessionKey) {
          let seenMap = {};
          try {
            seenMap = obj.seen_map_json ? JSON.parse(obj.seen_map_json) : {};
          } catch (err) {
            seenMap = {};
          }
          votes.push({
            timestamp: String(obj.timestamp || ""),
            name: String(obj.voter_name || ""),
            sessionKey: String(obj.session_key || ""),
            vibe: String(obj.vibe_choice || ""),
            time: String(obj.time_choice || ""),
            ranks: [obj.rank_1, obj.rank_2, obj.rank_3]
              .filter(Boolean)
              .map(String),
            avoid: String(obj.avoid_choice || ""),
            seenMap: seenMap,
            comment: String(obj.comment || ""),
          });
        }
      }
    }

    const preVotes = readPreVotes_();
    return jsonResponse_({ ok: true, votes: votes, preVotes: preVotes });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

/**
 * POST (text/plain para evitar bloqueio de CORS)
 * - action="prevote": salva/atualiza as 5 escolhas de pré-votação
 * - action="reset_prevotes": limpa a aba PreVotos
 * - action="reset": limpa os votos da sessionKey atual
 * - padrão: salva/atualiza o voto final na aba Votos
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const raw = (e && e.postData && e.postData.contents) || "{}";
    const data = JSON.parse(raw);

    if (data.action === "prevote") {
      const name = String(data.name || "").trim().slice(0, 60);
      const picks = Array.isArray(data.picks)
        ? data.picks.map(String).slice(0, 5)
        : [];
      if (!name || picks.length !== 5) {
        return jsonResponse_({
          ok: false,
          error: "Informe seu nome e escolha exatamente 5 trilogias.",
        });
      }
      const pSheet = getOrCreateSheet_(PREVOTE_SHEET_NAME, PREVOTE_HEADERS);
      const rows = pSheet.getDataRange().getValues();
      const rowData = [
        new Date().toISOString(),
        name,
        picks[0],
        picks[1],
        picks[2],
        picks[3],
        picks[4],
      ];
      let updated = false;
      const norm = name.toLowerCase();
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][1]).trim().toLowerCase() === norm) {
          pSheet.getRange(i + 1, 1, 1, PREVOTE_HEADERS.length).setValues([rowData]);
          updated = true;
          break;
        }
      }
      if (!updated) pSheet.appendRow(rowData);
      return jsonResponse_({ ok: true, updated: updated });
    }

    if (data.action === "delete_my_vote") {
      const name = String(data.name || "").trim().toLowerCase();
      if (!name) {
        return jsonResponse_({ ok: false, error: "Informe o nome do voto." });
      }
      const sessionKey = String(data.sessionKey || "").trim();
      const deleteAllSessions = Boolean(data.deleteAllSessions);

      let deletedVotes = 0;
      const vSheet = getOrCreateSheet_(SHEET_NAME, HEADERS);
      const vRows = vSheet.getDataRange().getValues();
      for (let i = vRows.length - 1; i >= 1; i--) {
        const rowName = String(vRows[i][1]).trim().toLowerCase();
        const rowSess = String(vRows[i][2]).trim();
        if (rowName === name && (deleteAllSessions || !sessionKey || rowSess === sessionKey)) {
          vSheet.deleteRow(i + 1);
          deletedVotes++;
        }
      }

      let deletedPreVotes = 0;
      const pSheet = getOrCreateSheet_(PREVOTE_SHEET_NAME, PREVOTE_HEADERS);
      const pRows = pSheet.getDataRange().getValues();
      for (let i = pRows.length - 1; i >= 1; i--) {
        if (String(pRows[i][1]).trim().toLowerCase() === name) {
          pSheet.deleteRow(i + 1);
          deletedPreVotes++;
        }
      }

      return jsonResponse_({
        ok: true,
        deletedVotes: deletedVotes,
        deletedPreVotes: deletedPreVotes,
      });
    }

    if (data.action === "reset_prevotes") {
      const pSheet = getOrCreateSheet_(PREVOTE_SHEET_NAME, PREVOTE_HEADERS);
      const last = pSheet.getLastRow();
      if (last > 1) pSheet.deleteRows(2, last - 1);
      return jsonResponse_({ ok: true, cleared: true });
    }

    if (data.action === "reset" && data.sessionKey) {
      const sheet = getOrCreateSheet_(SHEET_NAME, HEADERS);
      const rows = sheet.getDataRange().getValues();
      for (let i = rows.length - 1; i >= 1; i--) {
        if (String(rows[i][2]) === String(data.sessionKey)) {
          sheet.deleteRow(i + 1);
        }
      }
      return jsonResponse_({ ok: true, cleared: true });
    }

    const name = String(data.name || "").trim().slice(0, 60);
    const sessionKey = String(data.sessionKey || "").trim();
    const ranks = Array.isArray(data.ranks) ? data.ranks.map(String) : [];

    if (!name || !ranks[0]) {
      return jsonResponse_({
        ok: false,
        error: "Nome e 1ª escolha são obrigatórios.",
      });
    }

    const sheet = getOrCreateSheet_(SHEET_NAME, HEADERS);
    const rows = sheet.getDataRange().getValues();

    const rowData = [
      new Date().toISOString(),
      name,
      sessionKey,
      String(data.vibe || ""),
      String(data.time || ""),
      ranks[0] || "",
      ranks[1] || "",
      ranks[2] || "",
      String(data.avoid || ""),
      JSON.stringify(data.seenMap || {}),
      String(data.comment || "").slice(0, 240),
    ];

    let updated = false;
    const normalizedName = name.toLowerCase();
    for (let i = 1; i < rows.length; i++) {
      if (
        String(rows[i][1]).trim().toLowerCase() === normalizedName &&
        String(rows[i][2]) === sessionKey
      ) {
        sheet.getRange(i + 1, 1, 1, HEADERS.length).setValues([rowData]);
        updated = true;
        break;
      }
    }

    if (!updated) {
      sheet.appendRow(rowData);
    }

    return jsonResponse_({ ok: true, updated: updated });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  } finally {
    try {
      lock.releaseLock();
    } catch (e2) {}
  }
}
