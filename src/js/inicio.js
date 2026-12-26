// Início do sistema. Precisa ser o último arquivo.

$('marca').src = LOGO;
estadoCopia();
juntarApoio();
trocarAba('envio');
iniciarRede();
if (location.protocol == 'https:' || location.hostname == 'localhost' || location.hostname == '127.0.0.1')
  navigator.serviceWorker?.register('sw.js').catch(() => {});
