import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@libsql/client", "libsql"],
  // Anexos do caderno de erros: até 5 MB cada (o envio inteiro aceita alguns arquivos)
  experimental: { serverActions: { bodySizeLimit: "16mb" } },
};

export default nextConfig;
