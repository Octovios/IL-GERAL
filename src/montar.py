"""Junta modelo.html, a logo e o leitor de PDF em um único arquivo que funciona sem internet."""
import base64, pathlib
d = pathlib.Path(__file__).parent
js = lambda n: (d / n).read_text("utf-8").replace("</script", "<\\/script")
h = (d / "modelo.html").read_text("utf-8")
h = h.replace("/*PDFJS*/", js("pdf.min.js")).replace("/*WORKER*/", js("pdf.worker.min.js"))
h = h.replace("/*LOGO*/", "data:image/png;base64," + base64.b64encode((d / "logo.png").read_bytes()).decode())
h = h.replace("/*PADRAO*/", (d / "padrao.json").read_text("utf-8"))
(d.parent / "index.html").write_text(h, "utf-8")
