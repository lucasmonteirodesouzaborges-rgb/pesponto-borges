import sys, json, pyembroidery as pe
p = pe.read(sys.argv[1])
exp = json.load(open(sys.argv[2]))
st = [(x, -y) for x, y, c in p.stitches if (c & pe.COMMAND_MASK) == pe.STITCH]
# pyembroidery usa Y para baixo; o arquivo guarda Y para cima
got = [[int(round(x)), int(round(y))] for x, y in st]
# remove pontos repetidos que o leitor cria nos saltos
if len(got) != len(exp):
    print('DIFERENTE: %d pontos lidos, %d esperados' % (len(got), len(exp)))
else:
    bad = sum(1 for a, b in zip(got, exp) if abs(a[0]-b[0]) > 1 or abs(a[1]-b[1]) > 1)
    trims = sum(1 for _, _, c in p.stitches if (c & pe.COMMAND_MASK) == pe.TRIM)
    print('IGUAL' if bad == 0 else 'DIFERENTE', '%d pontos, %d cortes reconhecidos' % (len(got), trims))
