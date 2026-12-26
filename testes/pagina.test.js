const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { REMETENTE, cliente, preparar, aba, fichas } = require('./apoio');

const TELAS = ['envio', 'apoio', 'retirada', 'portador', 'clientes', 'ajustes'];
let ambiente;
before(async () => (ambiente = await preparar()));
after(async () => {
  await ambiente.encerrar();
  assert.deepEqual(ambiente.erros, []);
});

const cadastros = {
  rems: { pf: REMETENTE },
  clientes: [
    cliente('Ana Exemplo'),
    cliente('Bia Exemplo', { tipo: 'apoio' }),
    cliente('Caio', { tipo: 'retirada' }),
  ],
};

test('não faz pedidos a outros endereços e funciona sem internet', async () => {
  const p = await ambiente.abrir({ cadastros });
  const externos = [];
  p.context().on('request', (r) => {
    if (!/^(data|blob):/.test(r.url()) && !r.url().startsWith(ambiente.servidor.url)) externos.push(r.url());
  });
  await p.reload();
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  await p.context().setOffline(true);
  await p.reload();
  await aba(p, 'clientes');
  await fichas(p, 3);
  assert.deepEqual(externos, []);
});

test('atualização apaga só o cache antigo deste sistema', async () => {
  const p = await ambiente.abrir({
    antes: (contexto) =>
      contexto.addInitScript(() => {
        const abrir = (nome) => caches.open(nome);
        window.preparo = Promise.all(['etiquetas-v1', 'outro-projeto'].map(abrir));
        const registrar = navigator.serviceWorker.register.bind(navigator.serviceWorker);
        navigator.serviceWorker.register = (...a) => window.preparo.then(() => registrar(...a));
      }),
  });
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  assert.deepEqual(await p.evaluate(() => caches.keys().then((l) => l.sort())), [
    'etiquetas-v2',
    'outro-projeto',
  ]);
});

test('contraste, tamanho dos botões, nomes dos campos e largura em cada tela', async () => {
  const p = await ambiente.abrir({ cadastros });
  await p.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [1280, 1000, 700, 380]) {
    await p.setViewportSize({ width, height: 850 });
    for (const tela of TELAS) {
      await aba(p, tela);
      await p.mouse.move(0, 0);
      assert.deepEqual(await p.evaluate(conferirTela), [], `${tela} em ${width}px`);
    }
  }
});

// Roda dentro da página. Segue a WCAG 2.2: contraste de 4,5:1 e alvos de 24 px.
function conferirTela() {
  const falhas = [];
  const cor = (s) => s.match(/[\d.]+/g).map(Number);
  const luz = (c) => {
    const [r, g, b] = c
      .slice(0, 3)
      .map((x) => (x / 255 <= 0.03928 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const fundo = (e) => {
    for (; e; e = e.parentElement) {
      const c = cor(getComputedStyle(e).backgroundColor);
      if (c.length < 4 || c[3] === 1) return c;
    }
    return [255, 255, 255];
  };
  if (document.documentElement.scrollWidth > innerWidth) falhas.push('passa da largura');
  for (const e of document.querySelectorAll('aside *, main *')) {
    const { width, height } = e.getBoundingClientRect();
    if (e.closest('.previa') || !e.checkVisibility() || !width) continue;
    if (e.matches('button, .botao, select, input:not([type=file])') && Math.min(width, height) < 24)
      falhas.push(`pequeno: ${e.id}`);
    if (e.matches('input, select, textarea') && !e.labels.length && !e.getAttribute('aria-label'))
      falhas.push(`sem nome: ${e.id}`);
    if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) {
      const [a, b] = [luz(cor(getComputedStyle(e).color)), luz(fundo(e))];
      if ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 4.5)
        falhas.push(`contraste: ${e.textContent.trim().slice(0, 30)}`);
    }
  }
  return falhas;
}
