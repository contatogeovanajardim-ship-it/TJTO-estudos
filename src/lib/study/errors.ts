/** Erro de regra de negócio, com mensagem pronta para mostrar ao usuário. */
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export function userMessage(e: unknown, fallback = "Não foi possível concluir a operação."): string {
  if (e instanceof DomainError) return e.message;
  console.error(e);
  return fallback;
}
