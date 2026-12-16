# Por que o Windows acusa "trojan" no Vamp-Setup.exe

O aviso **nao e um virus**. O app e feito em Python e empacotado com o PyInstaller (o
Vamp.exe) dentro de um instalador do Inno Setup (o Vamp-Setup.exe). Esses dois programas
carregam um "descompactador" dentro do proprio .exe, e e exatamente esse pedaco que os
antivirus marcam por engano: o arquivo nao tem assinatura digital, entao o Windows nao
sabe quem fez e mostra o aviso mais grave que consegue.

Isso acontece com qualquer app em Python empacotado e sem certificado - nao e algo do
Vamp. A auditoria do codigo (todo o engine, a interface e os scripts de build) nao achou
nada malicioso: nao existe captura de teclado, leitura de navegador, persistencia no
Windows, carteira, nem envio de save, conta ou senha para fora. O app fala com:
o site (vampshop.base44.app), o GitHub (atualizacoes), o savegarage.dev (chaves do
GarlicSaves, so as chaves), o Xbox Live (save na nuvem, quando a pessoa usa) e o Discord.

## O que o build faz para reduzir o aviso

- `--noupx`: o UPX (compactador) e o maior gatilho de falso positivo; o Vamp nao usa.
- `--version-file scripts/vamp-version.txt`: o .exe passa a ter nome, empresa, produto e
  versao gravados dentro dele. Arquivo sem essa ficha parece malware.
- O instalador sai com icone, empresa, produto e versao proprios.

## O que resolve de vez

1. **Assinatura de codigo** (certificado OV ou EV, comprado em uma autoridade como
   Sectigo, DigiCert ou Certisign). Com o .exe assinado, o aviso do SmartScreen e a
   deteccao do Defender somem. E a unica solucao definitiva.
2. **Pedir a revisao da Microsoft** (gratis): https://www.microsoft.com/en-us/wdsi/filesubmission
   Enviar o Vamp-Setup.exe como "arquivo incorretamente detectado". Costuma levar de 1 a 3
   dias uteis e corrige a deteccao para todos os clientes do Defender.
3. Enquanto isso, o **ZIP portatil** (Vamp-windows-x64.zip) raramente e marcado: e uma
   alternativa de download para quem tiver problema com o instalador.

## O que dizer para quem comprou

"O Windows pode mostrar um aviso de seguranca porque o app ainda nao tem assinatura
digital. Clique em **Mais informacoes** e depois em **Executar assim mesmo**. E o mesmo
aviso que aparece em qualquer programa novo, nao e virus."
