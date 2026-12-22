// Run PM2 deployment from a machine with SSH access to the server.
const ecosystem = require("./ecosystem.config.js");
const { DEPLOY_USER, DEPLOY_HOST, DEPLOY_PATH } = process.env;
if (!DEPLOY_USER || !DEPLOY_HOST || !DEPLOY_PATH) {
  throw new Error("Defina DEPLOY_USER, DEPLOY_HOST e DEPLOY_PATH antes do deploy.");
}
module.exports = {
  ...ecosystem,
  deploy: {
    production: {
      user: DEPLOY_USER,
      host: DEPLOY_HOST,
      path: DEPLOY_PATH,
      repo: "https://github.com/Protasiojr/joaoprotasiodaluzjunior.com.br.git",
      ref: process.env.DEPLOY_REF || "origin/main",
      "post-deploy": "npm ci --include=dev && npm run build && pm2 startOrRestart ecosystem.config.js --env production && pm2 save"
    }
  }
};
