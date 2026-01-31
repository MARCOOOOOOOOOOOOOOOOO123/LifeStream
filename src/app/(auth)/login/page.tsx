'use client';

import { signIn } from 'next-auth/react';
import { useState } from 'react';
import { Zap, Mail, Shield, Sparkles, ArrowRight, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function LoginPage() {
  const [isLoading, setIsLoading] = useState(false);

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    try {
      await signIn('google', { callbackUrl: '/dashboard' });
    } catch (error) {
      console.error('Login error:', error);
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen">
      {/* Left side - Branding */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 bg-gradient-to-br from-indigo-600 to-purple-700 text-white">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/20 backdrop-blur">
              <Zap className="h-6 w-6" />
            </div>
            <span className="text-2xl font-bold">LifeStream</span>
          </div>
        </div>

        <div className="space-y-8">
          <div>
            <h1 className="text-4xl font-bold leading-tight">
              Ton cerveau externe
              <br />
              <span className="text-indigo-200">intelligent</span>
            </h1>
            <p className="mt-4 text-lg text-indigo-100">
              L'assistant IA qui centralise ta vie numérique et anticipe tes besoins.
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <div className="rounded-lg bg-white/20 p-2">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-semibold">Détection automatique</h3>
                <p className="text-sm text-indigo-200">
                  Connecte Gmail et on détecte tes abonnements
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="rounded-lg bg-white/20 p-2">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-semibold">Alertes proactives</h3>
                <p className="text-sm text-indigo-200">
                  Sois prévenu avant chaque prélèvement
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="rounded-lg bg-white/20 p-2">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-semibold">Intelligence IA</h3>
                <p className="text-sm text-indigo-200">
                  Analyse tes patterns et suggère des actions
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-sm text-indigo-200">
          © 2026 LifeStream. Tous droits réservés.
        </p>
      </div>

      {/* Right side - Login form */}
      <div className="flex w-full lg:w-1/2 items-center justify-center p-8">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="mb-8 flex items-center justify-center gap-3 lg:hidden">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 shadow-lg">
              <Zap className="h-6 w-6 text-white" />
            </div>
            <span className="text-2xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
              LifeStream
            </span>
          </div>

          <Card className="border-0 shadow-xl">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl">Bienvenue !</CardTitle>
              <CardDescription>
                Connecte-toi pour accéder à ton espace personnel
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button
                onClick={handleGoogleLogin}
                disabled={isLoading}
                className="w-full h-12 text-base"
                variant="outline"
              >
                {isLoading ? (
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                ) : (
                  <svg className="mr-2 h-5 w-5" viewBox="0 0 24 24">
                    <path
                      fill="currentColor"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="currentColor"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                )}
                {isLoading ? 'Connexion...' : 'Continuer avec Google'}
              </Button>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-2 text-slate-500 dark:bg-slate-950">
                    Sécurisé et gratuit
                  </span>
                </div>
              </div>

              <p className="text-center text-xs text-slate-500">
                En te connectant, tu acceptes nos{' '}
                <Link href="/terms" className="text-indigo-600 hover:underline">
                  Conditions d'utilisation
                </Link>{' '}
                et notre{' '}
                <Link href="/privacy" className="text-indigo-600 hover:underline">
                  Politique de confidentialité
                </Link>
              </p>
            </CardContent>
          </Card>

          <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
            Pas encore de compte ?{' '}
            <button
              onClick={handleGoogleLogin}
              className="font-medium text-indigo-600 hover:underline"
            >
              Inscris-toi gratuitement
              <ArrowRight className="ml-1 inline h-4 w-4" />
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
