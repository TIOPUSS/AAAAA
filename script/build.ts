import { build as esbuild } from "esbuild";
import { build as viteBuild } from "vite";
import { rm, readFile } from "fs/promises";

const allowlist = [
  "@google/generative-ai",
  "axios",
  "bcrypt",
  "connect-pg-simple",
  "cors",
  "date-fns",
  "drizzle-orm",
  "drizzle-zod",
  "exceljs",
  "express",
  "express-rate-limit",
  "express-session",
  "jsonwebtoken",
  "memorystore",
  "multer",
  "nanoid",
  "nodemailer",
  "openai",
  "passport",
  "passport-local",
  "pdfkit",
  "pg",
  "stripe",
  "uuid",
  "ws",
  "xlsx",
  "zod",
  "zod-validation-error",
];

const nativeModules = [
  "bcrypt",
  "mssql",
  "tedious",
  "lightningcss",
  "@replit/vite-plugin-runtime-error-modal",
  "@replit/vite-plugin-cartographer",
  "@replit/vite-plugin-dev-banner",
];

async function buildAll() {
  await rm("dist", { recursive: true, force: true });

  console.log("building client...");
  await viteBuild();

  console.log("building server...");
  const pkg = JSON.parse(await readFile("package.json", "utf-8"));
  const allDeps = [
    ...Object.keys(pkg.dependencies || {}),
    ...Object.keys(pkg.devDependencies || {}),
  ];
  const externals = [
    ...allDeps.filter((dep) => !allowlist.includes(dep)),
    ...nativeModules,
  ];

  const banner = `
var __import_meta_url = typeof document === 'undefined' ? require('url').pathToFileURL(__filename).href : undefined;
var __import_meta_dirname = typeof __dirname !== 'undefined' ? __dirname : require('path').dirname(require('url').fileURLToPath(__import_meta_url));
`;

  const devOnlyPlugin = {
    name: 'exclude-dev-modules',
    setup(build: any) {
      build.onResolve({ filter: /\.\/vite$/ }, () => ({
        path: 'server/vite.ts',
        namespace: 'dev-only',
      }));
      build.onLoad({ filter: /.*/, namespace: 'dev-only' }, () => ({
        contents: 'module.exports = {};',
        loader: 'js',
      }));
    },
  };

  await esbuild({
    entryPoints: ["server/index.ts"],
    platform: "node",
    bundle: true,
    format: "cjs",
    outfile: "dist/index.cjs",
    banner: { js: banner },
    plugins: [devOnlyPlugin],
    define: {
      "import.meta.url": "__import_meta_url",
      "import.meta.dirname": "__import_meta_dirname",
      "process.env.NODE_ENV": '"production"',
    },
    minify: true,
    external: [...new Set(externals)],
    logLevel: "info",
  });
}

buildAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
