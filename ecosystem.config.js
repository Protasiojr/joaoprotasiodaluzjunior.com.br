module.exports = {
  apps: [{
    name: "zoom-infinito",
    script: "./server.cjs",
    cwd: __dirname,
    instances: 1,
    exec_mode: "fork",
    autorestart: true,
    watch: false,
    env_production: {
      NODE_ENV: "production",
      HOST: process.env.HOST || "127.0.0.1",
      PORT: process.env.PORT || 3000
    }
  }]
};
