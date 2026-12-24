/**
 * Google Apps Script — Backend gratuito da "Noite de Trilogias"
 *
 * COMO USAR (3 minutos):
 * 1. Crie uma planilha nova no Google Sheets (ex: "Votação Noite de Trilogias").
 * 2. Vá em Extensões → Apps Script.
 * 3. Apague o código que vier lá e cole TODO este arquivo.
 * 4. Clique em Salvar (ícone de disquete).
 * 5. Clique em Implantar → Nova implantação → Tipo: "App da Web".
 *    - Executar como: "Eu"
 *    - Quem pode acessar: "Qualquer pessoa"
 * 6. Autorize as permissões e copie a URL gerada (termina em /exec).
 * 7. Cole essa URL em data.js na opção SCRIPT_URL (ou no menu ⚙️ do site).
 */

const SHEET_NAME = "Votos";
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

function getOrCreateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    const headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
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

/**
 * GET ?session=lotr,bttf,godfather,darkknight,starwars
 * Retorna todos os votos salvos daquela sessão para exibir o placar ao vivo.
 */
function doGet(e) {
  try {
    const sessionKey = (e && e.parameter && e.parameter.session) || "";
    const sheet = getOrCreateSheet_();
    const values = sheet.getDataRange().getValues();
    if (values.length <= 1) {
      return jsonResponse_({ ok: true, votes: [] });
    }

    const headerRow = values[0];
    const votes = [];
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
          ranks: [obj.rank_1, obj.rank_2, obj.rank_3].filter(Boolean).map(String),
          avoid: String(obj.avoid_choice || ""),
          seenMap: seenMap,
          comment: String(obj.comment || ""),
        });
      }
    }

    return jsonResponse_({ ok: true, votes: votes });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

/**
 * POST (enviado como text/plain para evitar bloqueio de CORS)
 * Salva um voto novo ou atualiza caso a mesma pessoa vote de novo na mesma sessão.
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const raw = (e && e.postData && e.postData.contents) || "{}";
    const data = JSON.parse(raw);

    if (data.action === "reset" && data.sessionKey) {
      const sheet = getOrCreateSheet_();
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
      return jsonResponse_({ ok: false, error: "Nome e 1ª escolha são obrigatórios." });
    }

    const sheet = getOrCreateSheet_();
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

    // Se a mesma pessoa já votou nesta sessão, atualiza a linha dela (evita voto duplicado)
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
