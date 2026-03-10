module.exports = {
  apps: [
    {
      name: "vagas",
      script: "dist/index.cjs",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "1G",
      env: {
        NODE_ENV: "production",
        PORT: 3000,
        APP_BASE_URL: "https://vagas.grupoopus.com",
        DATABASE_URL: "postgresql://postgres:Opus%402026!Vagas@localhost:5432/govagas",
        SESSION_SECRET: "a81591ac4562f281fa7fa6fab9112f878db5b967bac97370814b44ca06df9052",
      },
    },
  ],
};
