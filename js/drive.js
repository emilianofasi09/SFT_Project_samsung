/* =============================================================================
   GOOGLE DRIVE — upload diretto nella cartella del team
   -----------------------------------------------------------------------------
   Usa Google Identity Services per ottenere un token OAuth con scope Drive e
   carica il file con la Drive API v3 (upload multipart). Il file viene creato
   dentro la cartella indicata dal link salvato nella scheda progetto.
   ========================================================================== */

import { googleDrive } from "./firebase-config.js";

let accessToken = null;
let tokenExpiry = 0;
let gisPromise = null;

export const isConfigured = () => Boolean(googleDrive?.clientId);

export function folderIdFromUrl(url = "") {
  const raw = String(url).trim();
  const byPath = raw.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
  if (byPath) return byPath[1];
  const byQuery = raw.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (byQuery) return byQuery[1];
  return "";
}

export const isConnected = () => Boolean(accessToken) && Date.now() < tokenExpiry;

/* L'errore 400 origin_mismatch di Google non dice nulla di utile: lo traduciamo
   indicando l'origine da cui si sta aprendo la pagina, che è esattamente il
   valore da aggiungere in Google Cloud → Credenziali → client OAuth. */
function describeAuthError(raw = "") {
  const msg = String(raw || "");
  if (/origin_mismatch|origin.*not.*(allowed|authorized|valid)/i.test(msg)) {
    return `Google ha bloccato l'accesso (origin_mismatch): questa pagina gira su ${location.origin}, un indirizzo non autorizzato nel client OAuth. Aggiungilo in Google Cloud → API e servizi → Credenziali → il client "Applicazione web" → Origini JavaScript autorizzate (senza barra finale), salva, aspetta un minuto e ricarica la pagina.`;
  }
  if (/popup_closed/i.test(msg)) {
    return `Accesso Google chiuso prima di autorizzare. Se la finestra mostrava "Accesso bloccato: errore di autorizzazione", aggiungi ${location.origin} alle Origini JavaScript autorizzate del client OAuth in Google Cloud.`;
  }
  return msg || "Accesso Google non riuscito.";
}

function loadGis() {
  if (gisPromise) return gisPromise;
  gisPromise = new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) return resolve();
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Impossibile caricare Google Identity Services."));
    document.head.appendChild(script);
  });
  return gisPromise;
}

export async function connect() {
  if (!isConfigured()) {
    throw new Error("Manca il Client ID Google: vedi la sezione Setup.");
  }
  await loadGis();
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: googleDrive.clientId,
      scope: googleDrive.scope || "https://www.googleapis.com/auth/drive",
      callback: (response) => {
        if (response.error) {
          reject(new Error(describeAuthError(response.error_description || response.error)));
          return;
        }
        accessToken = response.access_token;
        tokenExpiry = Date.now() + (Number(response.expires_in || 3600) - 60) * 1000;
        resolve(accessToken);
      },
      error_callback: (err) =>
        reject(new Error(describeAuthError(err?.message || err?.type || "popup_closed")))
    });
    client.requestAccessToken({ prompt: isConnected() ? "" : "consent" });
  });
}

async function ensureToken() {
  if (isConnected()) return accessToken;
  return connect();
}

/* Cartelle visibili all'account collegato: servono al pulsante "Scegli la
   cartella da Drive", così non si deve incollare nessun link. */
export async function listFolders(query = "") {
  const token = await ensureToken();
  const clauses = ["mimeType='application/vnd.google-apps.folder'", "trashed=false"];
  const clean = String(query || "").replace(/['\\]/g, " ").trim();
  if (clean) clauses.push(`name contains '${clean}'`);

  const params = new URLSearchParams({
    q: clauses.join(" and "),
    fields: "files(id,name,webViewLink)",
    pageSize: "100",
    orderBy: "modifiedTime desc",
    supportsAllDrives: "true",
    includeItemsFromAllDrives: "true"
  });

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (res.status === 401) {
    accessToken = null;
    tokenExpiry = 0;
  }
  if (!res.ok) {
    let message = `Drive ha risposto ${res.status}.`;
    try {
      const json = await res.json();
      if (json.error?.message) message = json.error.message;
    } catch {}
    throw new Error(message);
  }
  const json = await res.json();
  return json.files || [];
}

export async function uploadFile(file, folderId, onProgress) {
  if (!folderId) throw new Error("Salva prima il link della cartella Drive.");
  const token = await ensureToken();

  const boundary = `sft${Math.random().toString(36).slice(2)}`;
  const metadata = JSON.stringify({
    name: file.name,
    parents: [folderId],
    description: `Caricato da SFT Operative Platform il ${new Date().toLocaleString("it-IT")}`
  });

  const head =
    `--${boundary}\r\n` +
    "Content-Type: application/json; charset=UTF-8\r\n\r\n" +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${file.type || "application/octet-stream"}\r\n\r\n`;
  const body = new Blob([head, file, `\r\n--${boundary}--`]);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(
      "POST",
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,size&supportsAllDrives=true"
    );
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("Content-Type", `multipart/related; boundary=${boundary}`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total);
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const json = JSON.parse(xhr.responseText);
          resolve({
            ...json,
            webViewLink: json.webViewLink || `https://drive.google.com/file/d/${json.id}/view`
          });
        } catch {
          reject(new Error("Risposta di Drive non leggibile."));
        }
        return;
      }
      if (xhr.status === 401) {
        accessToken = null;
        tokenExpiry = 0;
      }
      let message = `Drive ha risposto ${xhr.status}.`;
      try {
        const json = JSON.parse(xhr.responseText);
        if (json.error?.message) message = json.error.message;
      } catch {}
      reject(new Error(message));
    };

    xhr.onerror = () => reject(new Error("Connessione a Google Drive non riuscita."));
    xhr.send(body);
  });
}

export function disconnect() {
  if (accessToken && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(accessToken, () => {});
  }
  accessToken = null;
  tokenExpiry = 0;
}
