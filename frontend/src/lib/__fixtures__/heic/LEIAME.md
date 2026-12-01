Imagens de teste do envio de HEIC (`storj-image.test.ts`, `site-builder/image-format.test.ts`).

Geradas para os testes: um PNG 400×300 com o canto de cima à esquerda vermelho e o resto azul, convertido para
HEIC pelo `sips` do macOS (o mesmo codificador HEVC do iPhone).

- `marcador.heic` — normal.
- `marcador-girado-90.heic` — o mesmo com o box `irot` = 90° (anti-horário), como o iPhone grava a foto em pé:
  quem abre vê 300×400 com o vermelho embaixo à esquerda (conferido no Quick Look do macOS).
- `marcador-transparente.heic` — metade de baixo transparente (imagem + canal alfa auxiliar).
- `marcador-cortado.heic` — os primeiros 500 bytes de `marcador.heic`: o cabeçalho (`meta`, até o byte 434) inteiro e os dados da imagem pela metade, como num envio interrompido.
