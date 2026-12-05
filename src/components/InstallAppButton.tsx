'use client';

import { useEffect, useState } from 'react';
import { useT } from '@/lib/i18n'
import { PLAY_STORE_URL } from '@/lib/appLinks'

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

// O Chrome só oferece "Instalar" escondido no menu ⋮; no iPhone não há botão nenhum.
// Este botão deixa a instalação à vista e explica o caminho quando o navegador não instala sozinho.
export function InstallAppButton({ className = '' }: { className?: string }) {
  const t = useT();
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [state, setState] = useState<'oculto' | 'pronto' | 'ios' | 'ajuda' | 'play'>('oculto');
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone;
    // Dentro do app Android (identificador definido em capacitor.config.ts) o app já está instalado: não oferece de novo
    if (standalone || navigator.userAgent.includes('AnotaAiAgro/Android')) return;
    // No Android, o app da Play Store (banco no celular, funciona sem internet) é melhor que instalar o site
    const android = /android/i.test(navigator.userAgent);
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const onPrompt = (e: Event) => { e.preventDefault(); if (android) { setState('play'); return; } setPrompt(e as InstallPrompt); setState('pronto'); };
    const onInstalled = () => { setPrompt(null); setState('oculto'); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    // Sem o aviso do navegador (iPhone, ou app já instalado neste aparelho), mostra o passo a passo
    const timer = setTimeout(() => setState((s) => (s === 'oculto' ? (android ? 'play' : ios ? 'ios' : 'ajuda') : s)), 1500);
    return () => { clearTimeout(timer); window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);

  if (state === 'oculto') return null;
  if (state === 'play') return (
    <div className={className}>
      <a href={PLAY_STORE_URL} target="_blank" rel="noopener" className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-green-700 px-4 text-sm font-semibold text-green-800 hover:bg-green-50 focus-visible:outline-2 focus-visible:outline-green-700">
        <svg aria-hidden="true" className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z" /></svg>
        {t('Baixar o app no Google Play')}
      </a>
    </div>
  );

  async function handleClick() {
    if (prompt) {
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      if (outcome === 'accepted') setState('oculto');
      setPrompt(null);
      return;
    }
    setShowHelp((v) => !v);
  }

  return (
    <div className={className}>
      <button type="button" onClick={handleClick} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-green-700 px-4 text-sm font-semibold text-green-800 hover:bg-green-50 focus-visible:outline-2 focus-visible:outline-green-700">
        <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14" /></svg>
        {t('Instalar o app no celular')}
      </button>
      {showHelp && (
        <p className="mt-2 rounded-xl bg-green-50 p-3 text-left text-sm text-green-900">
          {state === 'ios'
            ? <>{t('No Safari, toque em')} <strong>{t('Compartilhar')}</strong> {t('(o quadrado com a seta para cima) e depois em')} <strong>{t('Adicionar à Tela de Início')}</strong>.</>
            : <>{t('No Chrome, toque nos')} <strong>{t('três pontinhos ⋮')}</strong> {t('no canto de cima e escolha')} <strong>{t('Instalar app')}</strong> {t('ou')} <strong>{t('Adicionar à tela inicial')}</strong>. {t('Se aparecer')} <strong>{t('Abrir no app')}</strong>{t(', ele já está instalado: procure o ícone do Anota Aí Agro na tela do celular.')}</>}
        </p>
      )}
    </div>
  );
}
