/**
 * LIFESTREAM - Gmail Connection
 * POST /api/connections/gmail - Initie la connexion OAuth Gmail
 */

import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { google } from 'googleapis';

// IMPORTANT: Utiliser gmail.readonly pour pouvoir lire le contenu des emails
const SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
];

export async function POST() {
  try {
    const session = await auth();
    
    // Debug log
    console.log('Session Gmail route:', JSON.stringify(session, null, 2));
    
    if (!session?.user?.id) {
      return NextResponse.json({ 
        error: 'Non authentifié',
        debug: { 
          hasSession: !!session,
          hasUser: !!session?.user,
          userId: session?.user?.id 
        }
      }, { status: 401 });
    }
    
    // Créer le client OAuth2
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      `${process.env.NEXTAUTH_URL}/api/connections/gmail/callback`
    );
    
    // Générer l'URL d'autorisation
    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: SCOPES,
      prompt: 'consent', // Force le consentement pour obtenir un refresh_token
      state: session.user.id, // On passe l'userId dans le state
    });
    
    console.log('Gmail Auth URL générée:', authUrl);
    
    return NextResponse.json({ authUrl });
    
  } catch (error) {
    console.error('Erreur POST /api/connections/gmail:', error);
    return NextResponse.json(
      { error: 'Erreur lors de la génération de l\'URL d\'autorisation' },
      { status: 500 }
    );
  }
}