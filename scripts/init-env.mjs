// Cria o arquivo .env com uma chave de sessão aleatória, se ainda não existir.
import fs from "node:fs";
import crypto from "node:crypto";

if (fs.existsSync(".env")) {
  console.log(".env já existe; mantido.");
} else {
  const example = fs.readFileSync(".env.example", "utf8");
  const secret = crypto.randomBytes(32).toString("base64url");
  fs.writeFileSync(".env", example.replace(/^AUTH_SECRET=.*$/m, `AUTH_SECRET=${secret}`));
  console.log(".env criado com uma chave de sessão nova.");
}
