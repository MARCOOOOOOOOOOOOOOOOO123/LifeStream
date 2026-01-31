/**
 * LIFESTREAM - Gmail API Service
 * Gère toutes les interactions avec l'API Gmail
 */

import { google, gmail_v1 } from 'googleapis';

// Types pour les emails
export interface GmailMessage {
  id: string;
  threadId: string;
  from: string;
  fromName: string | null;
  to: string | null;
  subject: string;
  snippet: string;
  body: string | null;
  date: Date;
  labels: string[];
}

export interface GmailSyncResult {
  messages: GmailMessage[];
  nextPageToken: string | null;
  totalMessages: number;
}

/**
 * Crée un client Gmail authentifié
 */
export function createGmailClient(accessToken: string): gmail_v1.Gmail {
  const auth = new google.auth.OAuth2();
  auth.setCredentials({ access_token: accessToken });
  
  return google.gmail({ version: 'v1', auth });
}

/**
 * Récupère le profil de l'utilisateur Gmail
 */
export async function getGmailProfile(accessToken: string): Promise<{ email: string; messagesTotal: number }> {
  const gmail = createGmailClient(accessToken);
  
  const profile = await gmail.users.getProfile({ userId: 'me' });
  
  return {
    email: profile.data.emailAddress || '',
    messagesTotal: profile.data.messagesTotal || 0,
  };
}

/**
 * Extrait l'adresse email et le nom depuis un header "From"
 * Ex: "John Doe <john@example.com>" -> { email: "john@example.com", name: "John Doe" }
 */
function parseEmailAddress(from: string): { email: string; name: string | null } {
  const match = from.match(/^(?:(.+?)\s*)?<?([^\s<>]+@[^\s<>]+)>?$/);
  
  if (match) {
    return {
      name: match[1]?.replace(/["']/g, '').trim() || null,
      email: match[2].toLowerCase(),
    };
  }
  
  return { email: from.toLowerCase(), name: null };
}

/**
 * Décode le contenu base64url d'un message Gmail
 */
function decodeBase64Url(data: string): string {
  try {
    const base64 = data.replace(/-/g, '+').replace(/_/g, '/');
    return Buffer.from(base64, 'base64').toString('utf-8');
  } catch {
    return '';
  }
}

/**
 * Extrait le corps du message depuis la structure Gmail
 */
function extractBody(payload: gmail_v1.Schema$MessagePart): string | null {
  // Si le body est directement dans le payload
  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  
  // Si c'est multipart, chercher la partie text/plain ou text/html
  if (payload.parts) {
    // Priorité au text/plain
    const textPart = payload.parts.find(p => p.mimeType === 'text/plain');
    if (textPart?.body?.data) {
      return decodeBase64Url(textPart.body.data);
    }
    
    // Sinon text/html
    const htmlPart = payload.parts.find(p => p.mimeType === 'text/html');
    if (htmlPart?.body?.data) {
      return decodeBase64Url(htmlPart.body.data);
    }
    
    // Récursivement chercher dans les sous-parties
    for (const part of payload.parts) {
      if (part.parts) {
        const nestedBody = extractBody(part);
        if (nestedBody) return nestedBody;
      }
    }
  }
  
  return null;
}

/**
 * Récupère les détails d'un message Gmail
 */
export async function getMessageDetails(
  gmail: gmail_v1.Gmail,
  messageId: string
): Promise<GmailMessage | null> {
  try {
    const response = await gmail.users.messages.get({
      userId: 'me',
      id: messageId,
      format: 'full',
    });
    
    const message = response.data;
    if (!message.payload?.headers) return null;
    
    const headers = message.payload.headers;
    const getHeader = (name: string) => 
      headers.find(h => h.name?.toLowerCase() === name.toLowerCase())?.value || '';
    
    const fromHeader = getHeader('From');
    const { email: fromEmail, name: fromName } = parseEmailAddress(fromHeader);
    
    const dateHeader = getHeader('Date');
    const date = dateHeader ? new Date(dateHeader) : new Date();
    
    return {
      id: message.id || '',
      threadId: message.threadId || '',
      from: fromEmail,
      fromName,
      to: getHeader('To') || null,
      subject: getHeader('Subject'),
      snippet: message.snippet || '',
      body: extractBody(message.payload),
      date,
      labels: message.labelIds || [],
    };
  } catch (error) {
    console.error(`Erreur lors de la récupération du message ${messageId}:`, error);
    return null;
  }
}

/**
 * Liste les messages Gmail (sans filtre de recherche pour éviter l'erreur de scope)
 */
export async function listMessages(
  accessToken: string,
  options: {
    maxResults?: number;
    pageToken?: string;
    labelIds?: string[];
  } = {}
): Promise<GmailSyncResult> {
  const gmail = createGmailClient(accessToken);
  
  const { maxResults = 100, pageToken, labelIds } = options;
  
  // On récupère les emails de la boîte de réception (pas de paramètre q)
  const response = await gmail.users.messages.list({
    userId: 'me',
    maxResults,
    pageToken,
    labelIds: labelIds || ['INBOX'], // Par défaut, la boîte de réception
  });
  
  const messageIds = response.data.messages || [];
  const messages: GmailMessage[] = [];
  
  // Récupérer les détails de chaque message (limité pour éviter trop d'appels)
  const messagesToFetch = messageIds.slice(0, Math.min(maxResults, 50));
  
  for (const msg of messagesToFetch) {
    if (msg.id) {
      const details = await getMessageDetails(gmail, msg.id);
      if (details) {
        messages.push(details);
      }
    }
  }
  
  return {
    messages,
    nextPageToken: response.data.nextPageToken || null,
    totalMessages: response.data.resultSizeEstimate || messages.length,
  };
}

/**
 * Récupère les messages récents (sans filtre de date pour éviter l'erreur de scope)
 */
export async function getNewMessages(
  accessToken: string,
  since: Date,
  maxResults: number = 50
): Promise<GmailMessage[]> {
  // On récupère simplement les derniers messages et on filtre après
  const result = await listMessages(accessToken, {
    maxResults,
    labelIds: ['INBOX'],
  });
  
  // Filtrer côté client les messages après la date donnée
  const filteredMessages = result.messages.filter(msg => msg.date >= since);
  
  return filteredMessages;
}

/**
 * Recherche des emails d'un expéditeur spécifique (filtrage côté client)
 */
export async function searchByFrom(
  accessToken: string,
  fromEmail: string,
  maxResults: number = 10
): Promise<GmailMessage[]> {
  const result = await listMessages(accessToken, {
    maxResults: 100, // On récupère plus pour avoir des chances de trouver
  });
  
  // Filtrer côté client
  return result.messages
    .filter(msg => msg.from.toLowerCase().includes(fromEmail.toLowerCase()))
    .slice(0, maxResults);
}

/**
 * Liste des expéditeurs connus d'abonnements
 */
export const KNOWN_SUBSCRIPTION_SENDERS = [
  // Streaming
  'netflix.com',
  'spotify.com',
  'disneyplus.com',
  'primevideo.com',
  'apple.com',
  'hbomax.com',
  'crunchyroll.com',
  'deezer.com',
  'youtube.com',
  
  // Software
  'adobe.com',
  'microsoft.com',
  'dropbox.com',
  'notion.so',
  'figma.com',
  'github.com',
  'slack.com',
  'zoom.us',
  'canva.com',
  
  // Cloud
  'google.com',
  'icloud.com',
  'onedrive.com',
  
  // Telecom FR
  'orange.fr',
  'sfr.fr',
  'free.fr',
  'bouyguestelecom.fr',
  'sosh.fr',
  'red-by-sfr.fr',
  
  // Energie FR
  'edf.fr',
  'engie.fr',
  'totalenergies.fr',
  
  // Transport FR
  'oui.sncf',
  'blablacar.fr',
  'navigo.fr',
  
  // Assurances FR
  'maif.fr',
  'macif.fr',
  'matmut.fr',
  'axa.fr',
  'allianz.fr',
  
  // Banques FR
  'boursorama.com',
  'fortuneo.fr',
  'ing.fr',
  'hellobank.fr',
  'revolut.com',
  'n26.com',
  
  // Gaming
  'playstation.com',
  'xbox.com',
  'nintendo.com',
  'steampowered.com',
  
  // Shopping
  'amazon.fr',
  'amazon.com',
  'fnac.com',
  'cdiscount.com',
  
  // Food
  'ubereats.com',
  'deliveroo.fr',
  'justeat.fr',
];

/**
 * Vérifie si un email provient d'un expéditeur d'abonnement connu
 */
export function isKnownSubscriptionSender(email: string): boolean {
  const domain = email.split('@')[1]?.toLowerCase();
  if (!domain) return false;
  
  return KNOWN_SUBSCRIPTION_SENDERS.some(sender => 
    domain === sender || domain.endsWith(`.${sender}`)
  );
}

/**
 * Rafraîchit un access token expiré
 */
export async function refreshAccessToken(refreshToken: string): Promise<{
  accessToken: string;
  expiresAt: Date;
} | null> {
  try {
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET
    );
    
    oauth2Client.setCredentials({ refresh_token: refreshToken });
    
    const { credentials } = await oauth2Client.refreshAccessToken();
    
    if (!credentials.access_token) return null;
    
    return {
      accessToken: credentials.access_token,
      expiresAt: new Date(credentials.expiry_date || Date.now() + 3600000),
    };
  } catch (error) {
    console.error('Erreur lors du refresh du token:', error);
    return null;
  }
}