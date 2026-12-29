# Casa 3D — Simulação Arquitetônica Interativa (~111 m²)

Simulação 3D interativa construída em HTML5 + Three.js a partir da planta baixa humanizada da residência unifamiliar (~111 m², lote 12m × 25m), com telhado tradicional de telhas de barro, ciclo solar dia/noite alinhado ao Norte da planta e navegação em primeira pessoa.

## Recursos
- **Telhado colonial de telhas de barro** em L (6 águas, cumeeiras, espigões, forro de madeira, caibros e calhas), com botão para mostrar/ocultar (`R`).
- **Ciclo Dia/Noite & Posições Solares** alinhado ao Norte do terreno (à esquerda da casa, paralelo à rua / `-90°`, Hemisfério Sul), com slider `00h–24h`, animação automática, bússola solar e iluminação noturna interna/externa automática.
- **Navegação por teclado e toque**:
  - **Vista Externa (Órbita)**: arraste para girar, pinça/scroll para zoom, `WASD`/setas para deslocar.
  - **Caminhar Dentro (1ª Pessoa)**: `WASD` / `↑↓` para andar, `←→` / `QE` ou arrastar mouse/dedo para olhar, `Shift` para correr, `F` para portas, `V` para alternar modo.
  - **Atalhos por ambiente**: Fachada, Sala, Cozinha, Garagem, Corredor, Escritório, Quarto, Banheiro Social, Suíte e Jardim.

## Rodar localmente
```bash
node server.mjs
```
Acesse `http://localhost:8080`.

## Publicar no GitHub Pages
O projeto é 100% estático (com Three.js auto-hospedado em `vendor/three/`). Basta enviar para o GitHub e ativar **Settings → Pages → Source: Deploy from a branch (`main` / `/ (root)`)**.
