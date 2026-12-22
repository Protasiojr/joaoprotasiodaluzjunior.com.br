# Zoom Infinito com PM2

## Pacote pronto

Copie a pasta `zoom-infinito` para o servidor. O pacote já contém o build em `dist` e usa apenas módulos internos do Node.js.

```bash
cd /caminho/zoom-infinito
pm2 start ecosystem.config.js --env production
pm2 save
pm2 status
curl -I http://127.0.0.1:3000/
```

O processo escuta em `127.0.0.1:3000`. Configure seu Nginx ou Apache como proxy reverso para essa porta e habilite HTTPS no domínio. Para outra porta, defina `PORT` ao iniciar. Para acesso direto pela rede, defina `HOST=0.0.0.0` e configure o firewall conforme necessário.

```bash
PORT=3001 pm2 start ecosystem.config.js --env production
```

Para iniciar após reinicialização do servidor, execute `pm2 startup` e siga o comando exibido pelo PM2. Depois execute `pm2 save`.

Após atualizar os arquivos de `dist`, reinicie com `pm2 restart zoom-infinito`. Consulte os logs com `pm2 logs zoom-infinito`.

## Deploy via Git e SSH

Na máquina que inicia o deploy, configure as variáveis abaixo. O servidor precisa de Node.js, npm, Git e PM2, além de acesso ao repositório.

```bash
export DEPLOY_USER=ubuntu
export DEPLOY_HOST=seu-servidor
export DEPLOY_PATH=/var/www/zoom-infinito
# Enquanto o PR estiver aberto, selecione a branch da versão.
export DEPLOY_REF=origin/feature/zoom-infinito
pm2 deploy ecosystem.deploy.config.js production setup
pm2 deploy ecosystem.deploy.config.js production
```

O hook de deploy instala as dependências, gera o build e reinicia o processo. Depois do merge, use `DEPLOY_REF=origin/main`. O arquivo de deploy fica no repositório de desenvolvimento.

## Gerar um novo pacote

No repositório, execute `npm ci` e `npm run package:pm2`. Os arquivos serão gravados em `release/zoom-infinito`.
