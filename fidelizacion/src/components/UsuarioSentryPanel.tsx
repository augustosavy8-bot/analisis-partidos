import { requerirUsuario } from "@/lib/panel";
import { UsuarioSentry } from "./UsuarioSentry";

/** El usuario del panel para Sentry en páginas que ya pidieron la sesión (requerirUsuario está cacheado por pedido). */
export async function UsuarioSentryPanel() {
  const { userId } = await requerirUsuario();
  return <UsuarioSentry id={userId} />;
}
