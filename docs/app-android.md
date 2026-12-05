# App Android

Há dois projetos de app Android no repositório. O que vale é o **React Native (Expo)**, em `mobile/`.

## mobile/ — React Native (Expo), com banco local e sincronismo

- Pasta `mobile/` (não pode se chamar `app/`: o Next.js trataria como as rotas do site).
- Pacote `br.com.anotaaiagro.app` (o mesmo da loja), versão em `mobile/app.json` (`android.versionCode`, sempre maior que a anterior).
- Banco local SQLite (`expo-sqlite`) com cópia dos dados da propriedade: animais, leite, vacinas, tratamentos, financeiro,
  estoque e movimentações, mais a fila de envio (`outbox`).
- **Sincronismo** (`mobile/src/sync/`): ao abrir, ao voltar a internet e ao trazer o app para frente. Primeiro envia a fila na
  ordem pelas rotas `/api/*` existentes (POST/PUT/DELETE), trocando ids temporários `local_<uuid>` pelos definitivos; só então
  baixa as listas (GET) e substitui a cópia local. Envio recusado pelo servidor (4xx) fica marcado em Mais › Sincronização,
  onde a pessoa descarta ou tenta de novo.
- **Sessão sem cookies:** o app manda `X-Anota-Client: mobile` e recebe o token no corpo do login e de `/api/auth/me`;
  depois envia `Authorization: Bearer <token>`. Admin manda a propriedade aberta em `X-Active-Farm` (ver `src/lib/auth.ts`).
- **Voz:** em Anotar leite, o botão "Falar o número" usa o reconhecimento do Android (`expo-speech-recognition`); sem internet
  funciona se o celular tiver o pacote de português (Android 13+ oferece baixar pelo próprio app). O parser é cópia de `src/lib/voiceNumber.ts` do site.
- **Módulos:** os mesmos do menu do site (Painel, Propriedades, Animais, Recria e engorda, Produção de leite, Tratamentos, Vacinação,
  Reprodução, Financeiro, Estoque, Relatórios, Usuários, Ofertas, Ajuda, Meu cadastro e as três telas do administrador). Todos leem do
  banco local e gravam na fila; os relatórios são recalculados no aparelho (`mobile/src/lib/reports.ts`). Precisam de internet só:
  trocar/criar propriedade (não-admin), buscar fornecedor, abrir WhatsApp, trocar senha e o botão "Adicionar" fornecedor.
- Login só com e-mail/telefone e senha. Conta e login com Google continuam pelo site.
- Como compilar: `mobile/scripts/README.md`. Resumo: `npx expo prebuild --platform android --clean`, `node scripts/assinatura.js`,
  `cd android && gradlew.bat assembleRelease` (teste) ou, para a loja, `scripts/chave-loja.ps1` (monta `android/keystore.properties`
  a partir da pasta da chave em Downloads) e `bundleRelease`. Primeiro `.aab` do app Expo: versionCode 4 (1.2.0), em 08/11/2026.

## Capacitor (removido em 05/12/2026)

A primeira tentativa de app (o site dentro de um WebView, com Capacitor) foi abandonada pelos problemas de offline e de layout.
A pasta `android/` da raiz, `capacitor/`, `capacitor.config.ts`, as dependências `@capacitor/*` e a detecção do
identificador `AnotaAiAgro/Android` no site foram removidos. O app Android é só o de `mobile/`.

## O que precisa na máquina

Tudo fica no disco D: (o C: encheu durante a primeira compilação, em 07/11/2026):

- JDK 21 em `D:\dev\jdk-21` (`JAVA_HOME`; também em `D:\dev\gradle\gradle.properties` por `org.gradle.java.home`).
- Cache do Gradle em `D:\dev\gradle` (`GRADLE_USER_HOME`).
- Android SDK em `D:\dev\android-sdk` (`ANDROID_HOME`; também em `mobile/android/local.properties`).
- As três variáveis estão definidas para o usuário do Windows; um terminal novo já as enxerga.
- Chave de envio da loja: `signing.keystore` da pasta `Downloads\___ - Google Play package (1)`; senhas no `signing-key-info.txt` dela.
