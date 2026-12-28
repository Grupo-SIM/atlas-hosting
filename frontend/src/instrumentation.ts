/** Precisa ficar em `src/`, ao lado de `app/`: fora daqui o Next ignora o arquivo e nenhuma rotina automática roda. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { registerNode } = await import("./instrumentation-node");
    await registerNode();
  }
}
