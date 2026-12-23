"""Junta modelo.html, estilo, código, fonte, logo e bibliotecas em um único index.html.

firebase.json: null (sem login) ou o objeto firebaseConfig do projeto. Ele não é segredo: quem protege os dados
são as regras de firestore.rules. Para testes: python3 montar.py saida.html '{"config":{...},"simulador":{"auth":9099,"banco":8080}}'
"""
import base64, json, pathlib, sys
d = pathlib.Path(__file__).parent
ler = lambda n: (d / n).read_text("utf-8")
b64 = lambda n: base64.b64encode((d / n).read_bytes()).decode()
js = lambda n: ler(n).replace("</script", "<\\/script")
saida = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else d.parent / "index.html"
config = json.loads(ler("firebase.json"))
nuvem = json.loads(sys.argv[2]) if len(sys.argv) > 2 else config and {"config": config}
conexao = "'none'"
if nuvem:
    conexao = "https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com"
    if nuvem.get("simulador"):
        conexao = " ".join(f"http://127.0.0.1:{p}" for p in nuvem["simulador"].values())
app = js("app.js")
for marca, texto in {"/*CODIGO_NUVEM*/": js("nuvem.js"), "/*NUVEM*/": json.dumps(nuvem), "/*PADRAO*/": ler("padrao.json"),
                     "/*LOGO*/": "data:image/png;base64," + b64("logo.png")}.items():
    assert app.count(marca) == 1, marca
    app = app.replace(marca, texto)
h = ler("modelo.html")
for marca, texto in {
    "/*CONEXAO*/": conexao,
    "/*ESTILO*/": ler("estilo.css").replace("/*FONTE*/", b64("fonte.woff2")),
    "/*PDFJS*/": js("pdf.min.js"),
    "/*WORKER*/": js("pdf.worker.min.js"),
    "/*FIREBASE*/": js("firebase.min.js") if nuvem else "",
    "/*APP*/": app,
}.items():
    assert h.count(marca) == 1, marca
    h = h.replace(marca, texto)
saida.write_text(h, "utf-8")
