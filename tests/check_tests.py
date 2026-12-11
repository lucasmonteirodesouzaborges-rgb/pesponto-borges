import sys, os, pyembroidery as pe
for f in sorted(os.listdir(sys.argv[1])):
    if not f.endswith('.DST'):
        continue
    try:
        p = pe.read(os.path.join(sys.argv[1], f))
        cnt = {}
        for x, y, c in p.stitches:
            k = pe.get_common_name_dictionary().get(c & pe.COMMAND_MASK, str(c))
            cnt[k] = cnt.get(k, 0) + 1
        b = p.bounds()
        print('%s: %s | X %.1f a %.1f mm, Y %.1f a %.1f mm' % (f, cnt, b[0]/10, b[2]/10, -b[3]/10, -b[1]/10))
    except Exception as e:
        print(f, 'ERRO', e)
