'use strict';

// Instalação PWA independente do código que gera os convites.
(() => {
  const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua) || navigator.userAgentData?.platform === 'Android';
  const standalone = window.matchMedia('(display-mode: standalone)');
  const fullscreen = window.matchMedia('(display-mode: fullscreen)');
  const installedKey = 'ccb-convites-pwa-instalado-v1';
  const dismissedKey = 'ccb-convites-pwa-adiado-v1';
  const dialog = document.getElementById('instalacao-dialogo');
  let deferredPrompt = null;
  let asked = false;
  let installedNow = false;

  function read(storage, key) {
    try { return window[storage].getItem(key) === '1'; } catch { return false; }
  }
  function save(storage, key) {
    try { window[storage].setItem(key, '1'); } catch { /* armazenamento pode estar bloqueado */ }
  }
  function runningInstalled() {
    return navigator.standalone === true || standalone.matches || fullscreen.matches;
  }
  function alreadyInstalled() {
    return installedNow || runningInstalled() || read('localStorage', installedKey);
  }
  function close() {
    if (dialog.open) dialog.close();
  }
  function markInstalled() {
    installedNow = true;
    deferredPrompt = null;
    save('localStorage', installedKey);
    close();
  }
  function dismiss() {
    asked = true;
    save('sessionStorage', dismissedKey);
    close();
  }
  function offer() {
    if (!(android || ios) || asked || alreadyInstalled() ||
        read('sessionStorage', dismissedKey) || !window.isSecureContext) return;
    if (document.visibilityState !== 'visible' || typeof dialog.showModal !== 'function') return;
    asked = true;
    dialog.showModal();
  }
  function instructions() {
    document.getElementById('instalacao-titulo').textContent = 'Como adicionar à tela inicial';
    document.getElementById('instalacao-texto').textContent = ios
      ? 'No iPhone ou iPad, a instalação deve ser confirmada pelo próprio usuário no navegador.'
      : 'Se a instalação automática não estiver disponível, use o menu do navegador.';
    const steps = ios ? [
      'Abra este site no Safari, caso esteja em outro aplicativo.',
      'Toque em Compartilhar (quadrado com seta para cima).',
      'Selecione Adicionar à Tela de Início (ou Edite as Ações para localizar essa opção).',
      'Se aparecer, mantenha Abrir como App da Web ativado e toque em Adicionar.'
    ] : [
      'Abra este site no Chrome ou em outro navegador compatível.',
      'Toque no menu do navegador (três pontos).',
      'Selecione Instalar app ou Adicionar à tela inicial.',
      'Confirme a instalação no aparelho.'
    ];
    const list = document.getElementById('instalacao-passos');
    list.replaceChildren(...steps.map(step => {
      const li = document.createElement('li'); li.textContent = step; return li;
    }));
    document.getElementById('instalacao-escolhas').hidden = true;
    document.getElementById('instalacao-ja-existe').hidden = true;
    document.getElementById('instalacao-instrucoes').hidden = false;
    document.getElementById('instalacao-concluir').focus();
  }

  window.addEventListener('beforeinstallprompt', event => {
    if (!(android || ios)) return; // não altera o comportamento do desktop
    event.preventDefault();
    if (alreadyInstalled()) return;
    deferredPrompt = event;
    offer();
  });
  window.addEventListener('appinstalled', markInstalled);
  for (const media of [standalone, fullscreen]) {
    if (media.addEventListener) media.addEventListener('change', () => {
      if (runningInstalled()) markInstalled();
    });
  }
  document.getElementById('instalacao-sim').addEventListener('click', async () => {
    if (alreadyInstalled()) { close(); return; }
    if (!deferredPrompt) { instructions(); return; }
    const prompt = deferredPrompt;
    deferredPrompt = null;
    close();
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'accepted') markInstalled();
      else dismiss();
    } catch {
      if (!alreadyInstalled()) { dialog.showModal(); instructions(); }
    }
  });
  document.getElementById('instalacao-nao').addEventListener('click', dismiss);
  document.getElementById('instalacao-fechar').addEventListener('click', dismiss);
  document.getElementById('instalacao-ja-existe').addEventListener('click', markInstalled);
  document.getElementById('instalacao-concluir').addEventListener('click', markInstalled);
  dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });

  if (runningInstalled()) markInstalled();
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('./sw.js').catch(error => console.warn('PWA:', error));
  }
  // iOS não fornece o evento nativo; Android recebe instruções quando ele não chega.
  if (android || ios) {
    window.setTimeout(offer, ios ? 600 : 4500);
    document.addEventListener('visibilitychange', () => {
      if (runningInstalled()) markInstalled();
      else if (document.visibilityState === 'visible' && (ios || deferredPrompt)) offer();
    });
  }
})();
