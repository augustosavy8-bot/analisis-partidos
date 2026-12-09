/**
 * Página intermedia del QR de respaldo.
 *
 * Abrir el link del QR (/n?q=…) ya no suma el punto: muchos lectores de QR y navegadores
 * cargan el link solos apenas reconocen el código (para mostrar una vista previa), y esa
 * carga gastaba el QR de un solo uso sin sumar nada; cuando el cliente lo tocaba, veía
 * "este código ya se usó". Ahora el link devuelve esta página, que desde el navegador que
 * la muestra manda el QR por POST: recién ahí se consume. Si el navegador la está
 * pre-cargando (prerender), espera a que se muestre de verdad.
 */

export const LARGO_MAX_QR = 400;
const CARACTERES_TOKEN = /^[A-Za-z0-9._-]+$/;

/** ¿Puede ser un token de QR (cualquiera de los dos formatos)? Sólo chequea forma, no firma. */
export function tokenQRPlausible(q: string): boolean {
  return q.length > 0 && q.length <= LARGO_MAX_QR && CARACTERES_TOKEN.test(q);
}

/** El HTML de la página intermedia. El token sólo tiene [A-Za-z0-9._-], así que va tal cual. */
export function paginaQR(q: string): string {
  if (!tokenQRPlausible(q)) throw new Error("token de QR inválido");
  return `<!doctype html>
<html lang="es-AR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#f7f8f6">
<title>Sumando tu punto · Point</title>
<style>
html,body{margin:0;height:100%}
body{display:flex;align-items:center;justify-content:center;background:#f7f8f6;color:#111311;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;text-align:center}
main{padding:24px}
.rueda{width:40px;height:40px;margin:0 auto 18px;border-radius:50%;border:4px solid #dfe3dc;border-top-color:#36d477;animation:girar .8s linear infinite}
@keyframes girar{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.rueda{animation:none}}
h1{font-size:19px;margin:0}
p{color:#656a65;font-size:15px;margin:10px 0 0}
button{margin-top:18px;border:0;border-radius:999px;background:#111311;color:#fff;font:600 15px/1 inherit;padding:14px 24px}
[hidden]{display:none!important}
</style>
</head>
<body>
<main>
<div class="rueda" aria-hidden="true"></div>
<h1>Sumando tu punto…</h1>
<form id="f" method="post" action="/n">
<input type="hidden" name="q" value="${q}">
<p id="e" hidden>No pudimos conectarnos. Revisá tu conexión y probá de nuevo.</p>
<button id="b" type="submit" hidden>Sumar mi punto</button>
<noscript><button type="submit">Sumar mi punto</button></noscript>
</form>
</main>
<script>
(function () {
  var q = ${JSON.stringify(q)};
  var f = document.getElementById("f"), b = document.getElementById("b"), e = document.getElementById("e");
  var enviando = false;
  function sumar() {
    if (enviando) return;
    enviando = true;
    e.hidden = true;
    b.hidden = true;
    fetch("/n", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "X-Point-QR": "1" },
      body: "q=" + encodeURIComponent(q)
    })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || typeof d.ir !== "string" || d.ir.charAt(0) !== "/") throw new Error("respuesta");
        location.replace(d.ir);
      })
      .catch(function () {
        enviando = false;
        e.hidden = false;
        b.hidden = false;
      });
  }
  f.addEventListener("submit", function (ev) { ev.preventDefault(); sumar(); });
  if (document.prerendering) document.addEventListener("prerenderingchange", sumar, { once: true });
  else sumar();
})();
</script>
</body>
</html>`;
}
