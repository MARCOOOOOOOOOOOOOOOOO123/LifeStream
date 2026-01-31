/**
 * LIFESTREAM - Gmail OAuth Callback
 * GET /api/connections/gmail/callback - Callback OAuth après autorisation Gmail
 */

import { NextRequest, NextResponse } from 'next/server';
import { google } from 'googleapis';
import { prisma } from '@/lib/db/prisma';
import { getGmailProfile } from '@/lib/api/gmail';
import { ConnectionType, ConnectionStatus } from '@prisma/client';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const code = searchParams.get('code');
    const state = searchParams.get('state'); // userId
    const error = searchParams.get('error');
    
    // Gérer les erreurs OAuth
    if (error) {
      console.error('Erreur OAuth Gmail:', error);
      return NextResponse.redirect(
        new URL('/connections?error=oauth_denied', request.url)
      );
    }
    
    if (!code || !state) {
      return NextResponse.redirect(
        new URL('/connections?error=missing_params', request.url)
      );
    }
    
    const userId = state;
    
    // Vérifier que l'utilisateur existe
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return NextResponse.redirect(
        new URL('/connections?error=user_not_found', request.url)
      );
    }
    
    // Échanger le code contre des tokens
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      `${process.env.NEXTAUTH_URL}/api/connections/gmail/callback`
    );
    
    // CORRECTION: getToken au lieu de getTokens
    const { tokens } = await oauth2Client.getToken(code);
    
    if (!tokens.access_token) {
      return NextResponse.redirect(
        new URL('/connections?error=no_access_token', request.url)
      );
    }
    
    // Récupérer le profil Gmail
    const profile = await getGmailProfile(tokens.access_token);
    
    // Calculer la date d'expiration
    const expiresAt = tokens.expiry_date 
      ? new Date(tokens.expiry_date)
      : new Date(Date.now() + 3600 * 1000); // 1 heure par défaut
    
    // Créer ou mettre à jour la connexion
    const connection = await prisma.connection.upsert({
      where: {
        userId_type: {
          userId,
          type: ConnectionType.GMAIL,
        }
      },
      update: {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token || undefined,
        expiresAt,
        status: ConnectionStatus.ACTIVE,
        accountEmail: profile.email,
        lastSyncError: null,
        metadata: {
          messagesTotal: profile.messagesTotal,
          connectedAt: new Date().toISOString(),
        },
      },
      create: {
        userId,
        type: ConnectionType.GMAIL,
        status: ConnectionStatus.ACTIVE,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token || null,
        expiresAt,
        accountEmail: profile.email,
        metadata: {
          messagesTotal: profile.messagesTotal,
          connectedAt: new Date().toISOString(),
        },
      },
    });
    
    console.log('✅ Connexion Gmail créée:', connection.id);
    
    // Rediriger vers la page des connexions avec succès
    return NextResponse.redirect(
      new URL(`/connections?success=gmail_connected&id=${connection.id}`, request.url)
    );
    
  } catch (error) {
    console.error('Erreur callback Gmail:', error);
    return NextResponse.redirect(
      new URL('/connections?error=callback_failed', request.url)
    );
  }
}