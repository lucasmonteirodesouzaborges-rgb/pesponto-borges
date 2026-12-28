// Consulta ao Casillas (Máquinas: Formulário Técnico, Mestre Jou, 3ª ed. brasileira). Textos escritos para o app; do livro vêm só dados, fórmulas e o número das páginas.
// L: [id, capítulo, título, páginas, palavras de busca, parágrafos, tabela {h,l}, rotas ligadas]
(function (raiz) {
const L = [
['angulos', 'Corte', 'Ângulos da ferramenta de aço rápido', '318 a 329', 'afiar bits folga saída cunha ataque esmeril lateral posição', ['Folga é o que tira a ferramenta de encostar na peça. Saída é a inclinação de cima, por onde corre o cavaco.', 'Quanto mais mole o material, maior a saída. Quanto mais duro, menor.', 'Cunha é o que sobra entre as duas: 90° menos a folga e menos a saída.', 'A aresta do lado precisa da mesma folga e da mesma saída, porque é ela que corta no torneamento.'], { h: ['Material', 'Folga', 'Saída'], l: [['Alumínio, cobre, plástico', '8° a 10°', '28° a 32°'], ['Aço macio e médio', '6°', '26° a 29°'], ['Aço duro, inox, ferro fundido, bronze mole', '6°', '16° a 19°'], ['Ferro fundido duro, bronze duro', '5°', '0° a 8°']] }, ['calc/ferramenta', 'tab/angulos', 'guia/afiar']],
['angulos-md', 'Corte', 'Ângulos da ferramenta de metal duro', '330 e 331', 'vídea widia pastilha soldada folga saída', ['A vídea usa menos saída que o aço rápido, porque a ponta é mais quebradiça.', 'Pastilha intercambiável já vem com o ângulo pronto. A tabela vale para vídea soldada que você afia.'], { h: ['Material', 'Folga', 'Saída'], l: [['Aço macio', '6°', '19° a 22°'], ['Aço médio', '5°', '14° a 18°'], ['Aço duro', '5°', '5° a 11°'], ['Inox', '5°', '12°'], ['Ferro fundido', '4° a 5°', '9° a 10°'], ['Bronze', '6°', '15°'], ['Latão', '6°', '14°'], ['Alumínio', '6°', '10° a 14°'], ['Cobre', '6°', '26°']] }, ['calc/ferramenta', 'tab/angulosmd', 'tab/metal-duro']],
['vc-livro', 'Corte', 'Velocidade de corte pelo Casillas', '582 e 583', 'metros por minuto aço rápido desbaste acabamento furar fresar roscar', ['Valores em metros por minuto, com aço rápido. No torno e na fresa: desbaste / acabamento.', 'O app usa valores parecidos, um pouco mais conservadores em alguns materiais. Se a máquina for firme e tiver fluido, pode subir até os do livro.'], { h: ['Material', 'Tornear', 'Furar', 'Fresar', 'Roscar'], l: [['Aço macio', '28 / 40', '24', '20 / 30', '16'], ['Aço médio', '22 / 30', '20', '18 / 24', '12'], ['Aço 60 a 85 kg/mm²', '18 / 24', '16', '16 / 22', '9'], ['Aço 85 a 110 kg/mm²', '16 / 18', '14', '14 / 16', '7'], ['Inox', '8 / 14', '6', '6 / 10', '5'], ['Ferro fundido macio', '22 / 26', '20', '18 / 24', '12'], ['Ferro fundido duro', '16 / 20', '14', '14 / 20', '9'], ['Bronze comum', '42 / 56', '38', '34 / 46', '26'], ['Bronze fosforoso', '18 / 30', '16', '14 / 20', '10'], ['Alumínio, latão mole', '140 / 170', '125', '114 / 160', '-'], ['Latão duro', '90 / 120', '80', '70 / 98', '-'], ['Cobre', '36 / 46', '32', '28 / 40', '-'], ['Plástico', '30 / 50', '26', '24 / 30', '16']] }, ['calc/rpm', 'tab/vc']],
['avanco-livro', 'Corte', 'Avanço no torno pelo Casillas', '585 e 586', 'milímetro por volta desbaste alisamento sangrar centésimos', ['O avanço é sempre em milímetros por volta da peça.', 'O livro prefere avanço moderado com passe mais fundo: o cavaco fino gasta menos a ferramenta e vibra menos.', 'As faixas de desbaste do livro são para torno grande. Em torno pequeno, fique em 0,2 a 0,3 mm.'], { h: ['Trabalho', 'Avanço por volta'], l: [['Desbaste pesado (forjado, fundido)', '1 a 1,5 mm'], ['Desbaste comum', '0,6 a 0,8 mm'], ['Passe único, vai para a retífica', '0,4 a 0,6 mm'], ['Desbaste fino, peça pequena', '0,25 a 0,4 mm'], ['Alisamento', '0,05 a 0,2 mm'], ['Bedame', '0,02 a 0,1 mm']] }, ['calc/rpm', 'tab/avanco']],
['altura', 'Corte', 'Altura da ferramenta e luneta', '585', 'centro da peça comprida fina luneta contraponta', ['Em aço, o livro coloca a ponta ligeiramente acima do centro, cerca de 1% do diâmetro da peça. Nos outros materiais, exatamente no centro.', 'Bedame, rosca e cone: sempre no centro exato.', 'Em peça fina o erro pesa mais. A mudança do ângulo é o arco-seno de (2 × desvio ÷ diâmetro): em Ø 20, 1 mm acima tira 5,7° da folga, quase os 6° inteiros.', 'Use luneta quando o comprimento passar de 12 vezes o diâmetro.'], null, ['guia/altura-ferramenta', 'guia/vibracao']],
['brocas', 'Corte', 'Ângulo de afiação da broca', '363 a 367', 'afiar broca ponta 118 graus furar inox alumínio latão', ['A broca comum é de 118°. Mudar o ângulo ajuda muito em material duro ou mole demais.', 'Os dois lados precisam ter o mesmo comprimento e o mesmo ângulo. Se não, o furo sai maior que a broca.', 'Em furo fundo, afine o miolo da broca para diminuir a força.'], { h: ['Material', 'Ângulo da ponta', 'Folga'], l: [['Aço macio e ferro fundido', '118°', '12° a 15°'], ['Aço forjado ou tratado', '125°', '12°'], ['Aço manganês, muito duro', '150°', '10°'], ['Ferro fundido mole', '90°', '12°'], ['Bronze e latão (quebre o canto da aresta)', '118°', '12°'], ['Cobre e alumínio', '100°', '12°'], ['Fibra, borracha, madeira dura', '60°', '12°']] }, ['calc/rpm']],
['broca-defeito', 'Corte', 'Defeitos na furação: causa e solução', '368 e 369', 'broca problema quebrando broca quebrando quebra torta furo maior queimando gasta rasgado chiando', ['Comece com dois ou três furos em avanço e rotação menores. A broca esquenta aos poucos e dura mais.'], { h: ['O que acontece', 'Causa provável', 'O que fazer'], l: [['Broca quebra', 'Pouca folga, peça mal fixada ou canal obstruído', 'Reafiar, firmar a peça e limpar o cavaco'], ['Cantos queimados', 'Rotação alta ou material duro', 'Baixar a rotação e usar fluido'], ['Fio lascado', 'Avanço ou folga demais', 'Diminuir o avanço e reafiar'], ['Haste cônica gira ou quebra', 'Cone sujo, gasto ou avanço demais', 'Limpar o cone e conferir a bucha'], ['Furo maior que a broca', 'Lados com comprimento ou ângulo diferente', 'Reafiar igual dos dois lados'], ['Furo áspero', 'Broca sem corte ou falta de fluido', 'Reafiar e lubrificar'], ['Racha no meio da ponta', 'Pouca folga no miolo ou avanço demais', 'Reafiar e diminuir o avanço']] }, ['calc/rpm']],
['avanco-broca', 'Corte', 'Avanço da broca', '608', 'furar milímetro por volta furadeira', ['Valores aproximados, lidos no gráfico do livro, em milímetros por volta. Para máquina e fixação firmes.', 'Na mão ou em máquina leve, use metade.'], { h: ['Broca', 'Aço macio', 'Aço 70 kg/mm²', 'Latão e alumínio'], l: [['5 mm', '0,07', '0,05', '0,1'], ['10 mm', '0,14', '0,11', '0,19'], ['20 mm', '0,25', '0,19', '0,35'], ['30 mm', '0,34', '0,27', '0,48'], ['50 mm', '0,45', '0,37', '0,67']] }, ['calc/rpm']],
['fluido-livro', 'Corte', 'Seleção do fluido de corte', '610 a 612', 'qual óleo usar lubrificante refrigeração óleo solúvel querosene inox alumínio rosca macho', ['Os produtos do livro foram trocados aqui pelos equivalentes de hoje.', 'Não use a receita antiga com alvaiade para inox: contém chumbo e é tóxica.', 'Magnésio nunca com água: pega fogo.'], { h: ['Material', 'Tornear, furar, fresar', 'Rosca e macho'], l: [['Aço macio', 'óleo solúvel 5%', 'óleo de corte com enxofre'], ['Aço liga', 'óleo solúvel 8%', 'óleo de corte com enxofre'], ['Inox', 'óleo solúvel 8%', 'óleo ou pasta para inox'], ['Ferro fundido', 'a seco', 'óleo de corte'], ['Alumínio', 'querosene com 10% de óleo', 'querosene com 10% de óleo'], ['Bronze e latão', 'a seco ou óleo solúvel 5%', 'óleo de corte'], ['Cobre', 'óleo solúvel; na broca, querosene com óleo', 'querosene com óleo'], ['Plástico', 'a seco', 'a seco']] }, ['guia/fluido']],
['rebolo', 'Corte', 'Rebolo e esmeril: rotação e escolha', '384 a 392', 'esmeril afiar vidrado grão velocidade máxima dressar', ['Para afiar na mão, 22 a 25 metros por segundo. Rotação = velocidade × 60000 ÷ (3,1416 × diâmetro).', 'Nunca passe da rotação escrita no rebolo. Antes de montar, bata de leve: som limpo indica rebolo íntegro; som abafado, trinca: descarte.', 'Material duro pede rebolo mole. Material mole pede rebolo duro.', 'Rebolo vidrado: está duro demais para o serviço ou rápido demais. Se gasta depressa, é o contrário.'], { h: ['Diâmetro', 'Rotação para 25 m/s'], l: [['100 mm', '4775 rpm'], ['150 mm', '3180 rpm'], ['200 mm', '2390 rpm'], ['250 mm', '1910 rpm'], ['300 mm', '1590 rpm'], ['350 mm', '1365 rpm'], ['400 mm', '1195 rpm']] }, ['guia/afiar']],
['centesimo', 'Corte', 'Avanço fino de 0,01 mm com o carro superior', '619', 'tirar 1 um centésimo precisão torneamento acabamento medida justa inclinar espera colar', ['Quando o anel graduado do carro transversal é grosso demais, incline o carro superior e avance por ele. Cada risco passa a tirar 0,01 mm no diâmetro.', 'Conta: seno do ângulo = 0,005 ÷ valor de um risco do carro superior. O ângulo é medido a partir do eixo da peça.', 'Trave o carro longitudinal e tire a folga do fuso sempre no mesmo sentido.'], { h: ['Um risco do carro superior', 'Inclinar'], l: [['0,02 mm', "14° 29'"], ['0,025 mm', "11° 32'"], ['0,04 mm', "7° 11'"], ['0,05 mm', "5° 44'"], ['0,1 mm', "2° 52'"]] }, ['calc/ajuste']],
['roscar', 'Rosca', 'Método para abrir rosca com o carro inclinado', '284 e 285', 'roscar passadas carro superior 29 graus passes pastilha relógio', ['Incline o carro superior metade do ângulo da rosca, menos 1°: 29° para rosca de 60°, 27° para rosca de 55°. A ferramenta corta mais de um lado só e o cavaco sai melhor.', 'Avance pelo carro superior. O carro transversal serve só para recuar e voltar no mesmo zero.', 'O livro indica somar 2° à metade do ângulo. A prática atual é ficar 1° abaixo, para o outro lado do filete não sair em degrau.', 'A tabela é do livro para latão, cobre e alumínio. Em aço, dê mais passadas.'], { h: ['Fios por polegada', 'Passadas'], l: [['8', '18'], ['10', '14'], ['11', '13'], ['12', '11'], ['13', '10'], ['16', '9'], ['20', '8']] }, ['calc/rosca', 'guia/abrir-rosca', 'guia/relogio-rosca']],
['rosca-quadrada', 'Rosca', 'Ferramenta para rosca quadrada', '286 a 288', 'fuso desbaste acabamento folga hélice largura', ['No parafuso, a ferramenta tem meio passo de largura. Na porca, um pouco mais, para sobrar folga.', 'Em passo grande, desbaste com ferramenta mais estreita e acabe cada lado depois.', 'As folgas dos lados seguem a inclinação do filete. A página de roscas calcula os dois lados.'], null, ['calc/rosca/quad', 'tab/quadrada']],
['rosca-plana', 'Rosca', 'Rosca plana, em espiral (placa universal)', '298', 'espiral face placa castanhas caracol', ['É a rosca da coroa da placa de três castanhas. O avanço é do carro transversal, engatado no automático.', 'Primeiro descubra o avanço transversal por volta do seu torno: marque o carro, dê um número certo de voltas, meça e divida.', 'Não desengate no meio. Volte com a placa em reverso.', 'Coroa e castanha têm espiral no mesmo caminho, uma feita de fora para dentro e outra de dentro para fora.'], null, []],
['macho-afiar', 'Rosca', 'Afiar macho de roscar', '299', 'macho cego afiação canal ângulo ataque', ['Afie pelo canal, na frente do dente, com rebolo de perfil que entre até o fundo sem degrau.', 'Na ponta cônica, afie por trás para criar a entrada. Todos os dentes iguais, ou o furo sai grande.'], { h: ['Material', 'Ângulo de ataque'], l: [['Aço macio', '15°'], ['Ferro fundido', '6°'], ['Bronze', '6°']] }, ['calc/rosca']],
['parafuso-carga', 'Rosca', 'Resistência do parafuso à tração', '449', 'quanto aguenta força carga resistência polegada whitworth segurança quilos força', ['Carga de segurança aproximada, em quilos, para rosca Whitworth. É para carga parada, puxando no comprimento do parafuso.', 'Para içar pessoa, ponte, olhal ou carga que bate, não use esta tabela: siga a norma do equipamento.'], { h: ['Parafuso', 'Aço 28 kg/mm²', 'Aço 40 kg/mm²', 'Aço 65 kg/mm²'], l: [['1/4"', '48', '73', '109'], ['5/16"', '83', '124', '186'], ['3/8"', '122', '183', '276'], ['1/2"', '218', '326', '490'], ['5/8"', '367', '551', '821'], ['3/4"', '537', '820', '1230'], ['7/8"', '760', '1139', '1710'], ['1"', '997', '1496', '2245'], ['1 1/4"', '1609', '2414', '3615'], ['1 1/2"', '2338', '3507', '5225'], ['2"', '4160', '6240', '9355']] }, ['tab/bsw']],
['sem-fim', 'Engrenagem', 'Parafuso sem-fim e coroa', '184 a 189', 'rosca sem fim redutor coroa roda módulo entradas', ['Passo do sem-fim = 3,1416 × módulo. Com mais de uma entrada, multiplique pelo número de entradas para regular o torno.', 'Sem-fim: externo = primitivo + 2 × módulo. Altura do filete = 2,167 × módulo.', 'Coroa: primitivo = dentes × módulo. Diâmetro na garganta = (dentes + 2) × módulo.', 'Distância entre centros = (primitivo da coroa + primitivo do sem-fim) ÷ 2.', 'Inclinação do filete: tangente = módulo × entradas ÷ primitivo do sem-fim. É o ângulo para girar a mesa ao fresar a coroa.', 'Redução = dentes da coroa ÷ entradas do sem-fim. Coroa de 40 com uma entrada: 40 voltas para uma.'], { h: ['Módulo', 'Passo', 'Altura', 'Ponta 29°', 'Ponta 40°'], l: [1, 1.5, 2, 2.5, 3, 4, 5, 6].map(m => [m, Math.PI * m, 2.167 * m, m * (Math.PI / 2 - 2 * 1.167 * Math.tan(14.5 * Math.PI / 180)), m * (Math.PI / 2 - 2 * 1.167 * Math.tan(20 * Math.PI / 180))].map((x, i) => x.toLocaleString('pt-BR', { maximumFractionDigits: i ? 3 : 1 }))) }, ['calc/coroa', 'calc/semfim', 'guia/redutor']],
['helicoidal', 'Engrenagem', 'Engrenagem helicoidal', '190 a 197', 'inclinada hélice passo mesa ângulo dentes fresa', ['Primitivo = módulo × dentes ÷ cosseno do ângulo. O externo soma 2 módulos.', 'A fresa não é a do número de dentes real. Divida os dentes pelo cosseno do ângulo três vezes.', 'Eixos paralelos: uma direita e uma esquerda, com o mesmo ângulo. Perto de 10° para giro lento, 30° para médio e 45° para rápido.', 'O avanço da mesa precisa estar ligado ao divisor por engrenagens, conforme o passo da hélice.'], null, ['calc/pinhao', 'calc/engrenagem']],
['cremalheira', 'Engrenagem', 'Cremalheira', '199', 'dente reto régua passo mesa trilho', ['Passo entre dentes = 3,1416 × módulo. É quanto a mesa anda a cada dente.', 'Altura total = 2,167 × módulo no livro (2,25 na norma atual).', 'Use a fresa módulo de número 8, a mais reta, ou uma ferramenta com 40° entre os lados.'], { h: ['Módulo', 'Andar por dente', 'Altura (2,25)'], l: [1, 1.5, 2, 2.5, 3, 4, 5, 6].map(m => [m, Math.PI * m, 2.25 * m].map((x, i) => x.toLocaleString('pt-BR', { maximumFractionDigits: i === 1 ? 3 : 2 }))) }, ['calc/engrenagem', 'tab/fresamod']],
['interna', 'Engrenagem', 'Engrenagem interna', '199', 'coroa dentes por dentro planetária', ['Primitivo = módulo × dentes, igual à externa.', 'O furo onde os dentes começam = módulo × (dentes − 2).', 'O fundo dos dentes = módulo × (dentes + 2,5) na norma atual.', 'Exemplo: módulo 2 com 60 dentes. Furo de 116 mm e fundo de 125 mm.'], null, ['calc/engrenagem']],
['conica', 'Engrenagem', 'Engrenagem cônica a 90°', '200 a 222', 'coroa pinhão chanfrada bisel ângulo cone', ['Ângulo primitivo da coroa: tangente = dentes da coroa ÷ dentes do pinhão. O do pinhão é o que falta para 90°.', 'Externo = primitivo + 2 × módulo × cosseno do ângulo primitivo.', 'Para tornear: some ao ângulo primitivo o ângulo da cabeça, cuja tangente = 2 × seno do ângulo primitivo ÷ dentes.', 'Para escolher a fresa: dentes ÷ cosseno do ângulo primitivo.', 'Exemplo, módulo 3, coroa 40 e pinhão 20: coroa a 63° 26\' com externo 122,68 mm; pinhão a 26° 34\' com externo 65,37 mm. Ângulo da cabeça: 2° 34\' nos dois.'], null, ['calc/engrenagem']],
['corrente', 'Engrenagem', 'Engrenagem de corrente (pinhão de bicicleta, moto, máquina)', '198', 'roda dentada cadeia rolo passo corrente pinhão', ['Primitivo = passo ÷ seno de (180° ÷ dentes).', 'Fundo = primitivo − diâmetro do rolo.', 'Externo pelo livro = primitivo + diâmetro do rolo. Na prática de hoje costuma ser passo × (0,6 + cotangente de 180° ÷ dentes), um pouco menor.', 'Exemplo, passo 12,7 com 17 dentes e rolo 8,5: primitivo 69,12 mm, fundo 60,62 mm e externo 75,57 mm (pelo livro seria 77,63 mm).'], { h: ['Dentes', 'Primitivo = passo ×'], l: [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 23, 25, 30, 38, 40].map(z => [String(z), (1 / Math.sin(Math.PI / z)).toLocaleString('pt-BR', { maximumFractionDigits: 4 })]) }, ['calc/corrente', 'calc/elos', 'tab/corrasa', 'tab/corriso']],
['medir-dente', 'Engrenagem', 'Medir engrenagem com paquímetro', '168', 'medida sobre dentes conferir', ['Abrace alguns dentes com o paquímetro, encostando nos lados. A medida quase não muda com a posição, por isso é confiável.', 'A página de engrenagem mostra quantos dentes abraçar e quanto deve dar, para ângulo de 20°.'], null, ['calc/engrenagem', 'guia/modulo']],
['afiar-fresa', 'Engrenagem', 'Afiar fresa', '375 a 383', 'fresadora esmeril folga incidência apoio', ['Com rebolo copo: baixe o apoio do dente em relação ao centro da fresa. Medida = graus de folga × diâmetro da fresa × 0,0088.', 'Exemplo: fresa de 80 mm com 5° de folga: 5 × 80 × 0,0088 = 3,5 mm.', 'Com rebolo reto é diferente: o apoio fica na altura do centro da fresa, e quem sai do lugar é o centro do rebolo. A diferença de altura entre os dois centros usa a mesma conta, com o diâmetro do rebolo.', 'Passe leve e a mesma quantidade em todos os dentes.'], null, ['calc/fresar']],
['woodruff', 'Montagem', 'Chaveta meia-lua (Woodruff)', '495', 'meia lua redonda fresa canal eixo cônico polegada', ['O canal é feito com fresa do mesmo diâmetro da chaveta, descendo reto no eixo.', 'A saliência da chaveta é metade da largura dela.', 'Medidas originais em polegada. Chaveta métrica segue a DIN 6888, com outras medidas.'], null, ['calc/woodruff', 'tab/woodruff']],
['chaveta-cunha', 'Montagem', 'Chaveta com inclinação (cunha)', '496', 'cunha 1:100 aperto conicidade rasgo', ['Tem inclinação de 1 mm a cada 100 mm. Trava também no sentido do comprimento.', 'A altura da tabela é medida na parte mais alta. O rasgo do cubo acompanha a inclinação.', 'Para máquina que exige rotação sem batimento, prefira a chaveta paralela: a cunha empurra o cubo para o lado.'], { h: ['Eixo', 'Largura', 'Altura', 'Profundidade no eixo'], l: [['10 a 12', '4', '4', '2,5'], ['12 a 17', '5', '5', '3'], ['17 a 22', '6', '6', '3,5'], ['22 a 30', '8', '7', '4'], ['30 a 38', '10', '8', '4,5'], ['38 a 44', '12', '8', '4,5'], ['44 a 50', '14', '9', '5'], ['50 a 58', '16', '10', '5'], ['58 a 68', '18', '11', '6'], ['68 a 78', '20', '12', '6']] }, ['calc/chaveta', 'tab/chaveta']],
['estriado', 'Montagem', 'Eixo estriado (chavetas múltiplas)', '497', 'estrias entalhado cardan 6 chavetas', ['Proporções para 6 estrias, a partir do diâmetro externo.', 'Exemplo, externo de 40 mm em ajuste fixo: estria de 10 mm, altura de 2 mm e fundo de 36 mm.', 'Para copiar peça, meça a original: a norma atual (ISO 14) tem medidas próprias.'], { h: ['Medida', 'Fixo', 'Desliza'], l: [['Largura da estria', '0,25 × externo', '0,25 × externo'], ['Altura', '0,05 × externo', '0,075 × externo'], ['Diâmetro do núcleo', '0,9 × externo', '0,85 × externo']] }, ['calc/divisor']],
['correia-v', 'Montagem', 'Canal de polia para correia em V', '629', 'polia trapezoidal rasgo perfil a b c ângulo 34 38', ['O ângulo do canal muda com o tamanho da polia: polia pequena usa 34°, grande usa 38° a 40°.', 'A correia não pode encostar no fundo. Ela trabalha apertando os lados.', 'Medidas do livro, em milímetros. Para correia nova, confira o catálogo do fabricante.'], { h: ['Perfil', 'Largura em cima', 'Altura da correia', 'Profundidade do canal', 'Entre canais'], l: [['Z (10)', '10', '6', '12', '13'], ['A (13)', '13', '8', '14', '16'], ['B (17)', '17', '11', '17', '20'], ['C (22)', '22', '14', '24', '27'], ['D (32)', '32', '19', '30', '37']] }, ['calc/polias']],
['correia-comp', 'Montagem', 'Comprimento da correia', '502', 'tamanho correia distância entre centros polias aberta cruzada', ['Correia aberta: 1,5708 × (D + d) + 2 × distância + (D − d)² ÷ (4 × distância).', 'Correia cruzada: troque (D − d) por (D + d) na última parte.', 'Exemplo: polias de 200 e 100 mm a 500 mm de distância: 471 + 1000 + 5 = 1476 mm.'], null, ['calc/polias']],
['flange', 'Montagem', 'Furos coordenados em círculo', '121 e 609', 'furos em círculo coordenados chapa dividir circunferência furação compasso coordenada furos iguais', ['Distância entre furos vizinhos = diâmetro do círculo × seno de (180° ÷ número de furos).', 'Abra o compasso nessa medida e marque em volta. Se a última marca não bater na primeira, o erro foi dividido errado.', 'Na fresadora com leitor digital, use a tabela X e Y da calculadora.'], null, ['calc/flange']],
['mola', 'Material', 'Mola helicoidal: carga e deflexão', '438 e 439', 'força cede espiral arame carga curso passo enrolar', ['Força máxima = 3,1416 × arame³ × 40 ÷ (16 × raio médio). O livro usa de 30 a 40 kg/mm²; 40 é o máximo, para aço de mola bom.', 'Deflexão = 64 × espiras úteis × força × raio³ ÷ (8000 × arame⁴).', 'O raio médio vai do centro da mola até o centro do arame.', 'Exemplo: arame 3 mm e raio médio 10 mm: aguenta de 16 a 21 kg. Com 21 kg, cada espira deflete cerca de 2,1 mm.', 'Dobrar o diâmetro do arame deixa a mola 16 vezes mais dura. Dobrar o número de espiras deixa a metade.', 'Ao enrolar no torno, use mandril menor que o furo desejado, porque a mola abre ao soltar.'], null, []],
['dilatacao', 'Material', 'Dilatação e interferência a quente', '445', 'esquentar encolher montar rolamento luva temperatura aquecer', ['Aumento = diâmetro × coeficiente × graus que subiu.', 'Exemplo: furo de 100 mm em aço, aquecido 100 °C a mais: abre 100 × 0,000012 × 100 = 0,12 mm.', 'Medir a peça ainda quente faz parecer maior do que vai ficar.'], { h: ['Metal', 'Coeficiente', 'Cresce em 100 mm a cada 100 °C'], l: [['Aço', '0,000012', '0,12 mm'], ['Ferro fundido', '0,000011', '0,11 mm'], ['Alumínio', '0,000024', '0,24 mm'], ['Bronze', '0,000018', '0,18 mm'], ['Latão', '0,000019', '0,19 mm'], ['Cobre', '0,000017', '0,17 mm']] }, ['guia/dilatacao', 'calc/rolamento']],
['metais', 'Material', 'Densidade e ponto de fusão dos metais', '446', 'peso densidade derreter temperatura fusão', ['Peso específico em kg por decímetro cúbico, o mesmo que gramas por centímetro cúbico. Temperatura em graus Celsius.'], { h: ['Metal', 'Peso', 'Ponto de fusão'], l: [['Alumínio', '2,69', '658 °C'], ['Chumbo', '11,34', '327 °C'], ['Cobre', '8,93', '1083 °C'], ['Estanho', '7,28', '232 °C'], ['Ferro', '7,86', '1530 °C'], ['Magnésio', '1,74', '650 °C'], ['Níquel', '8,85', '1452 °C'], ['Zinco', '7,14', '419 °C'], ['Tungstênio', '19,1', '3357 °C']] }, ['calc/peso', 'tab/pesobarra']],
['cementacao', 'Material', 'Cementação de aço de baixo carbono', '453 a 457', 'temperar endurecer superfície 1020 8620 carvão forno', ['Serve para aço de pouco carbono, como 1020 e 8620. A camada superficial absorve carbono e endurece; o núcleo continua tenaz.', 'Peça dentro de caixa fechada, com 20 a 30 mm de carburante em volta, perto de 900 °C. O tempo só conta quando a peça chega na temperatura.', 'Para aço comum, o resfriamento é em água a partir de uns 800 °C. Aço liga, normalmente em óleo. Confira a ficha do aço.', 'Ponha uma vareta do mesmo aço junto. Quebre-a no fim para ver a profundidade da camada.', 'Onde não pode endurecer, como rosca e chaveta, deixe sobremetal e torneie depois de cementar e antes de temperar.'], { h: ['Temperatura', 'Camada em 8 h, só com carvão'], l: [['800 °C', '0,5 mm'], ['900 °C', '1,2 mm'], ['985 °C', '2,5 mm']] }, ['tab/dureza']],
['aco-ferramenta', 'Material', 'Carbono no aço de ferramenta', '432', 'punção estampo talhadeira macho temperar aço carbono', ['Mais carbono dá mais dureza e menos resistência a pancada.'], { h: ['Uso', 'Carbono'], l: [['Forja, talhadeira, martelo', '0,60 a 0,65%'], ['Punção, chave, castanha de placa', '0,75 a 0,85%'], ['Matriz, estampo, ponta de torno', '0,85 a 0,95%'], ['Macho, cossinete, recartilha', '1,00 a 1,10%'], ['Broca, fresa, ferramenta de torno', '1,15 a 1,25%']] }, []],
['eixo-flexao', 'Material', 'Resistência de eixo redondo à flexão', '452', 'dobrar entortar vergar diâmetro carga módulo resistência', ['A medida que define é o módulo de resistência: W ≈ diâmetro³ ÷ 10.', 'Tensão = força × distância ÷ W. Compare com o que o aço aguenta, com folga.', 'Exemplo: eixo de 30 mm preso numa ponta, com 50 kg a 200 mm: W = 2700 mm³; 50 × 200 ÷ 2700 = 3,7 kg/mm².', 'Aumentar o diâmetro em 26% dobra a resistência.', 'Para máquina que levanta carga ou pessoa, o cálculo precisa de responsável técnico.'], null, ['calc/peso']]
];
// índice por assunto: assunto|páginas|onde o app já responde
const N = `Aço carbono para cementação|434|livro/cementacao
Aço carbono para máquinas|431|
Aço carbono para ferramentas|432|livro/aco-ferramenta
Aço cromo-níquel|433 e 434|
Aço inoxidável|435|
Aço liga para ferramentas|437|
Aço para molas|438|livro/mola
Aço rápido|437|
Aços: equivalência entre marcas|627 e 628|
Afiação de brocas|363 a 371|livro/brocas
Afiação de ferramentas de torno|318 a 355|calc/ferramenta
Afiação de fresas|375 a 383|livro/afiar-fresa
Afiação de machos|299|livro/macho-afiar
Ajustes e tolerâncias ISA (hoje ISO)|515 a 545|calc/ajuste
Alargador cônico|317|
Alavanca|146|
Anéis de pistão|505 a 508|
Ângulos da ferramenta de vídea|331|livro/angulos-md
Arcos, cordas e flechas|117 a 120|
Áreas de figuras planas|130 a 135|
Automóveis: folgas de conserto|621 a 625|
Avanço das brocas|608|livro/avanco-broca
Avanço no torno|586|livro/avanco-livro
Bitolas de arame e chapa|65 e 66|
Brocas: defeitos e causas|368 e 369|livro/broca-defeito
Cabos de aço|512|
Calibres e blocos padrão|546 a 559|
Cementação|453 a 457|livro/cementacao
Centro de gravidade|142 a 144|
Chavetas comuns|496|calc/chaveta
Chaveta Woodruff (meia-lua)|495|calc/woodruff
Chaves para porcas|504|
Cisalhamento e punção|400|
Cones: Morse, métrico, Brown e Sharpe|301 a 316|calc/carro
Contração de peças fundidas|447|
Conversão de polegada em milímetro|50 e 51|tab/polegadas
Conversão inglês e métrico, geral|49 a 69|tab/polegadas
Correia trapezoidal (em V)|629 e 630|livro/correia-v
Correia: relação e comprimento|502|livro/correia-comp
Correntes|510 e 511|tab/corrasa
Cremalheira|199|livro/cremalheira
Cunha|145|
Dilatação dos metais|445|livro/dilatacao
Divisão da circunferência em partes iguais|121|calc/flange
Divisor: divisão simples e diferencial|223 a 242|calc/divisor
Divisor de mesa (prato divisor)|243 a 250|calc/divisor
Dureza: Rockwell, Brinell, Vickers, Shore|416 a 426|tab/dureza
Eixos de transmissão: potência|503|
Eixos estriados|497|livro/estriado
Engrenagem cônica|200 a 222|livro/conica
Engrenagem de corrente|198|livro/corrente
Engrenagem helicoidal|190 a 197|livro/helicoidal
Engrenagem interna|199|livro/interna
Engrenagem reta, módulo e diametral pitch|148 a 155|calc/engrenagem
Engrenagem: medição e resistência|161 a 182|livro/medir-dente
Engrenagem: sem-fim e coroa|184 a 189|calc/coroa
Excêntricos e cames na fresadora|631 a 634|
Fatores de segurança|427 a 429|
Fresa módulo: qual número usar|170|tab/fresamod
Fresagem helicoidal|251 a 255|calc/pinhao
Fresas: medidas normais|357 a 362|
Fresas: velocidade e potência|587|calc/fresar
Furos em círculo: coordenadas|609|calc/flange
Furo de centro protegido|494|calc/centro
Geometria|130 a 141|
Limas|396 a 399|
Lubrificantes de corte|610 a 612|livro/fluido-livro
Mandris de mandrilar e lâminas|372 a 374|
Manômetros|75|
Metal patente (antifricção)|444|
Micrômetro: leitura|560 a 562|
Molas|438 e 439|livro/mola
Momento de inércia e resistência|450 a 452|livro/eixo-flexao
Paquímetro: leitura em mm e polegada|561 a 563|
Parafusos, porcas e arruelas: medidas|269|
Parafusos: carga que aguentam|449|livro/parafuso-carga
Perfis e cantoneiras|482 a 491|
Peso de barras, tubos, chapas e arames|460 a 481|calc/peso
Peso específico e fusão dos metais|446|livro/metais
Pino, rebite e rebitagem|498 a 501|
Polias e roldanas|145 e 147|calc/polias
Pressões e colunas de líquido|72 a 74|
Raízes, quadrados, cubos e circunferência|18 a 46|
Rebolos de esmeril|384 a 392|livro/rebolo
Refrigeração das ferramentas|607|livro/fluido-livro
Régua de seno|127 e 128|
Reservatório cilíndrico com pressão|448|
Resistência dos materiais|402 a 408|
Retificação|601|
Rolamentos|542, 543 e 626|calc/rolamento
Rosca ACME|281|calc/rosca/acme
Rosca americana (Sellers)|270|calc/rosca/unc
Rosca Briggs (NPT)|274|calc/rosca/npt
Rosca de bicicleta e moto|276|
Rosca dente de serra|280|calc/rosca/ser
Rosca em espiral, plana|298|livro/rosca-plana
Rosca métrica|264 e 265|calc/rosca/met
Rosca no torno: método|284 a 288|livro/roscar
Rosca para vela e lâmpada|272|
Rosca quadrada|280|calc/rosca/quad
Rosca quadrada: ferramenta|286 a 288|livro/rosca-quadrada
Rosca redonda|281|calc/rosca/red
Rosca SAE (UNF)|277|calc/rosca/unf
Rosca trapezoidal|281|calc/rosca/tr
Rosca Whitworth|266 a 268|calc/rosca/bsw
Rosca Whitworth gás|275|calc/rosca/bsp
Rosca: defeitos, medição e fórmulas|260 a 263|guia/identificar-rosca
Rosca: engrenagens para o torno|289 a 297|
Seno, cosseno e tangente|81 a 115|
Serras|393 a 395|
Temperatura: Celsius e Fahrenheit|70 e 71|
Tempo de fabricação|614 a 618|
Torneamento de precisão|619|livro/centesimo
Torneamento: cálculos e cuidados|584 e 585|livro/altura
Triângulo retângulo|122 a 126|
Vapor d'água|76 e 77|
Velocidade de corte|580 a 583|livro/vc-livro
Verificação de máquinas|569 a 577|
Volume dos sólidos|136 a 141|calc/peso`.split('\n').map(l => l.split('|')).map(([t, pg, ir]) => ({ t, pg, ir }));
const O = { t: L.map(([id, g, t, pg, tags, p, tb, ir]) => ({ id, g, t, pg, tags, p, tb, ir })), n: N, g: ['Corte', 'Rosca', 'Engrenagem', 'Montagem', 'Material'] };
raiz.Livro = O; if (typeof module !== 'undefined') module.exports = O;
})(typeof window !== 'undefined' ? window : globalThis);
