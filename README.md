# LIGA ESTRELA — Anime Foot Manager

Jogo de gerenciamento de futebol no estilo **Elifoot / Brasfoot**, com clubes e jogadores fictícios no estilo **anime**, partidas ao vivo em **campo PlayStation 2.5D**, regras reais do futebol, arbitragem ativa, sistema de evolução por desempenho e suporte completo para **Android (PWA + Capacitor APK)**.

## Principais Recursos
- **24 clubes fictícios** divididos entre **Série A (Liga Estrela)** e **Série B (Liga Ascensão)**, com acesso e rebaixamento.
- **~500 personagens anime únicos** (35+ Craques Icônicos, atletas dos 24 clubes, 40 agentes livres, 12 árbitros com personalidades próprias e 24 técnicos rivais).
- **Campo PlayStation 2.5D em tempo levemente acelerado (`1x`, `1.5x`, `2x`, `3x`)** com Câmera Ação (Zoom para celular) e Visão TV.
- **Regras reais do futebol:** impedimento com bandeirinhas, lei da vantagem, faltas com barreira, pênaltis, cartões, acréscimos e substituições autorizadas pelo árbitro (5 trocas em 3 janelas + intervalo livre).
- **Sistema de Evolução por Desempenho:** critérios técnicos sobem ou caem automaticamente após cada partida com relatório pós-jogo.
- **Economia semi-realista em Craques (`Cr$`):** bilheteria, folha salarial, patrocinadores, estádio, CT, depto. médico, categoria de base e mercado de transferências.

## Gerar APK de Teste pelo GitHub Actions
1. Acesse a aba **Actions** neste repositório.
2. Abra a execução mais recente de **Build Android Test APK** (ou clique em **Run workflow**).
3. Em **Artifacts**, baixe **`liga-estrela-debug-apk`** e instale o `app-debug.apk` no seu Android!

## Rodar localmente
```bash
npm install
npm run dev
```

## Sincronizar com Android (Capacitor)
```bash
npm run build
npx cap sync android
```
