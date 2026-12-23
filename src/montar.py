"""Junta modelo.html, estilo, código, fonte, logo e leitor de PDF em um único index.html."""
import base64, pathlib
d = pathlib.Path(__file__).parent
ler = lambda n: (d / n).read_text("utf-8")
b64 = lambda n: base64.b64encode((d / n).read_bytes()).decode()
js = lambda n: ler(n).replace("</script", "<\\/script")
app = js("app.js").replace("/*LOGO*/", "data:image/png;base64," + b64("logo.png")).replace("/*PADRAO*/", ler("padrao.json"))
h = ler("modelo.html")
for marca, texto in {
    "/*ESTILO*/": ler("estilo.css").replace("/*FONTE*/", b64("fonte.woff2")),
    "/*PDFJS*/": js("pdf.min.js"),
    "/*WORKER*/": js("pdf.worker.min.js"),
    "/*APP*/": app,
}.items():
    assert h.count(marca) == 1, marca
    h = h.replace(marca, texto)
(d.parent / "index.html").write_text(h, "utf-8")
