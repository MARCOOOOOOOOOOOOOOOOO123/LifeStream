import Link from 'next/link';
import { 
  Zap, 
  Mail, 
  CreditCard, 
  Bell, 
  Users, 
  Shield, 
  ArrowRight,
  CheckCircle,
  Sparkles
} from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-indigo-50 dark:from-slate-950 dark:to-indigo-950">
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 bg-white/80 backdrop-blur-md border-b border-slate-200 dark:bg-slate-950/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-2">
              <img
    src="/livestream-logo-11609367763fitaneawra.png"
    alt="LifeStream Logo"
    className="h-12 w-30 rounded-xl object-contain"
  />
              <span className="text-xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                LifeStream
              </span>
            </div>
            <div className="flex items-center gap-4">
              <Link href="/login">
                <Button variant="ghost">Connexion</Button>
              </Link>
              <Link href="/login">
                <Button>
                  Commencer gratuitement
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-100 text-indigo-700 text-sm font-medium mb-6">
            <Sparkles className="h-4 w-4" />
            100% gratuit • Aucune carte requise
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-slate-900 dark:text-white leading-tight">
            Ton cerveau externe
            <br />
            <span className="bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
              intelligent
            </span>
          </h1>
          <p className="mt-6 text-xl text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
            L&apos;assistant IA qui centralise ta vie numérique, détecte tes abonnements et 
            te prévient avant chaque prélèvement.
          </p>
          <div className="mt-10 flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/login">
              <Button size="lg" className="w-full sm:w-auto text-lg h-14 px-8">
                <Mail className="mr-2 h-5 w-5" />
                Commencer maintenant
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 px-4 bg-white dark:bg-slate-900">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-slate-900 dark:text-white">
              Tout ce dont tu as besoin
            </h2>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800">
              <CreditCard className="h-10 w-10 text-indigo-600 mb-4" />
              <h3 className="text-xl font-semibold mb-2">Détection d&apos;abonnements</h3>
              <p className="text-slate-600 dark:text-slate-400">
                Connecte Gmail et on détecte automatiquement tous tes abonnements.
              </p>
            </div>
            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800">
              <Bell className="h-10 w-10 text-amber-600 mb-4" />
              <h3 className="text-xl font-semibold mb-2">Alertes intelligentes</h3>
              <p className="text-slate-600 dark:text-slate-400">
                Notification 3 jours avant chaque prélèvement.
              </p>
            </div>
            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800">
              <Users className="h-10 w-10 text-emerald-600 mb-4" />
              <h3 className="text-xl font-semibold mb-2">Rappels de contacts</h3>
              <p className="text-slate-600 dark:text-slate-400">
                On t&apos;aide à maintenir tes relations importantes.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-4 bg-gradient-to-r from-indigo-600 to-purple-600">
        <div className="max-w-4xl mx-auto text-center text-white">
          <h2 className="text-3xl font-bold mb-4">Prêt à commencer ?</h2>
          <Link href="/login">
            <Button size="lg" variant="secondary" className="text-lg h-14 px-8">
              Commencer gratuitement
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
          <div className="mt-8 flex flex-wrap justify-center gap-6 text-sm text-indigo-100">
            <span className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4" />
              100% gratuit
            </span>
            <span className="flex items-center gap-2">
              <Shield className="h-4 w-4" />
              Conforme RGPD
            </span>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 bg-slate-900 text-slate-400 text-center">
        <p>© 2026 LifeStream. Tous droits réservés.</p>
      </footer>
    </div>
  );
}
