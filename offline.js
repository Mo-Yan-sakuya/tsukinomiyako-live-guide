(() => {
  'use strict';
  const area = document.querySelector('[data-offline]');
  if (!area) return;
  const label = area.querySelector('[data-offline-label]');
  const retry = area.querySelector('[data-offline-retry]');
  let registration, current, timer;
  function show(text, canRetry = false) {
    if (label.textContent !== text) label.textContent = text;
    retry.hidden = !canRetry;
  }
  function render() {
    if (!current) return;
    clearTimeout(timer);
    if (current.ready) {
      show(navigator.onLine ? '已保存到本机 · 可离线看图' : '当前离线 · 正在使用已保存的图文');
    } else if (current.preparing && navigator.onLine) {
      show(`正在保存图片 ${current.imageCompleted}/${current.imageTotal}，请先保持页面打开`);
    } else {
      show(`已保存 ${current.imageCompleted}/${current.imageTotal} 张图，联网后可继续保存`, navigator.onLine);
    }
  }
  function request(prepare) {
    const worker = navigator.serviceWorker.controller || registration?.active;
    clearTimeout(timer);
    timer = setTimeout(() => show('离线准备暂未完成，可稍后继续保存', true), 15000);
    if (worker) worker.postMessage({type: prepare ? 'PREPARE_OFFLINE' : 'OFFLINE_STATUS'});
  }
  function watch(worker) {
    if (!worker) return;
    const changed = () => {
      if (worker.state === 'activated') request(true);
      if (worker.state === 'redundant' && !current?.ready) {
        clearTimeout(timer);
        show('网络暂不稳定，联网后可继续保存', true);
      }
    };
    worker.addEventListener('statechange', changed);
    changed();
  }
  async function start() {
    show('正在准备离线图文，请先保持页面打开');
    request(false);
    try {
      registration = await navigator.serviceWorker.register('./sw.js', {scope: './', updateViaCache: 'none'});
      watch(registration.installing);
      request(true);
      navigator.serviceWorker.ready.then(() => request(true)).catch(() => {});
      registration.addEventListener('updatefound', () => watch(registration.installing));
    } catch (_) { clearTimeout(timer); show('本次未能保存离线图文，可稍后重试', true); }
  }
  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    show('当前浏览器暂不支持离线保存，仍可正常联网查看');
    return;
  }
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data?.type !== 'OFFLINE_STATUS') return;
    current = event.data;
    render();
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => request(true));
  window.addEventListener('online', () => { registration?.update().catch(() => {}); request(true); });
  window.addEventListener('offline', render);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') request(!current?.ready && navigator.onLine);
  });
  retry.addEventListener('click', () => {
    if (navigator.serviceWorker.controller || registration?.active) request(true);
    else start();
  });
  start();
})();
